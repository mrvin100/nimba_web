//! The server role: this laptop holds the direction's data and serves the others.
//!
//! The installer carries PostgreSQL, a Java runtime with the Nimba API and Node
//! with the Nimba web app. On this laptop they all listen on 127.0.0.1 only; the
//! one door open to the Wi-Fi is the TLS gateway (see `secure_link`). The data
//! (database, uploaded files, imported schedules) lives in the user's local
//! application folder, never on a USB key.

use crate::secure_link::Identity;
use rand::distributions::Alphanumeric;
use rand::Rng;
use serde::{Deserialize, Serialize};
use std::fs::{self, File, OpenOptions};
use std::net::{SocketAddr, TcpStream};
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Manager, Runtime};

pub const DB_PORT: u16 = 54329;
pub const API_PORT: u16 = 18080;
pub const WEB_PORT: u16 = 13000;
pub const GATEWAY_PORT: u16 = 8443;

/// The vendor's licence public key, built into a release from the
/// NIMBA_LICENCE_PUBLIC_KEY variable. Blank in a test build: the API then
/// checks no licence.
const LICENCE_PUBLIC_KEY: &str = match option_env!("NIMBA_LICENCE_PUBLIC_KEY") {
    Some(key) => key,
    None => "",
};

/// The server's own settings, kept beside its data (and inside its backups).
#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ServerSettings {
    /// How postes see this server, e.g. « DRI ».
    pub name: String,
    pub db_password: String,
    pub identity: Identity,
}

/// Where the bundled programs are (installed with the app).
pub struct Programs {
    root: PathBuf,
}

impl Programs {
    pub fn locate<R: Runtime>(app: &AppHandle<R>) -> Result<Self, String> {
        // NIMBA_SERVER_BUNDLE points at a local bundle when developing.
        let root = match std::env::var_os("NIMBA_SERVER_BUNDLE") {
            Some(path) => PathBuf::from(path),
            None => {
                // resource_dir() returns a Windows verbatim path (`\\?\...`).
                // PostgreSQL rewrites backslashes to slashes when it locates
                // postgres next to initdb, and the combination is a path
                // Windows can no longer resolve, so initdb fails even though
                // the file is right there. dunce strips that prefix when it
                // is safe to (the path is well within MAX_PATH here).
                let resource_dir = app
                    .path()
                    .resource_dir()
                    .map_err(|error| error.to_string())?;
                dunce::simplified(&resource_dir).join("server")
            }
        };
        if !root.join("api").join("nimba-app.jar").is_file() {
            return Err("Les composants du serveur sont absents de cette installation.".into());
        }
        Ok(Self { root })
    }

    #[cfg(test)]
    pub fn at(root: PathBuf) -> Self {
        Self { root }
    }

    fn exe(name: &str) -> String {
        if cfg!(windows) {
            format!("{name}.exe")
        } else {
            name.to_owned()
        }
    }

    pub fn pg(&self, tool: &str) -> PathBuf {
        self.root.join("pgsql").join("bin").join(Self::exe(tool))
    }

    fn java(&self) -> PathBuf {
        self.root.join("jre").join("bin").join(Self::exe("java"))
    }

    fn api_jar(&self) -> PathBuf {
        self.root.join("api").join("nimba-app.jar")
    }

    fn node(&self) -> PathBuf {
        self.root.join("node").join(Self::exe("node"))
    }

    fn web_server(&self) -> PathBuf {
        self.root.join("web").join("server.js")
    }
}

/// Where this server keeps its data.
#[derive(Clone)]
pub struct DataDir {
    pub root: PathBuf,
}

impl DataDir {
    pub fn of<R: Runtime>(app: &AppHandle<R>) -> Result<Self, String> {
        let root = app
            .path()
            .app_local_data_dir()
            .map_err(|error| error.to_string())?
            .join("server");
        Ok(Self { root })
    }

    pub fn pgdata(&self) -> PathBuf {
        self.root.join("pgdata")
    }

    pub fn objects(&self) -> PathBuf {
        self.root.join("objects")
    }

    pub fn schedules(&self) -> PathBuf {
        self.root.join("schedules")
    }

    pub fn logs(&self) -> PathBuf {
        self.root.join("logs")
    }

    fn settings_file(&self) -> PathBuf {
        self.root.join("server.json")
    }

    pub fn settings(&self) -> Option<ServerSettings> {
        fs::read_to_string(self.settings_file())
            .ok()
            .and_then(|json| serde_json::from_str(&json).ok())
    }

    pub fn save_settings(&self, settings: &ServerSettings) -> Result<(), String> {
        fs::create_dir_all(&self.root).map_err(|error| error.to_string())?;
        let json = serde_json::to_string_pretty(settings).map_err(|error| error.to_string())?;
        fs::write(self.settings_file(), json).map_err(|error| error.to_string())
    }

    pub fn is_initialized(&self) -> bool {
        self.pgdata().join("PG_VERSION").is_file() && self.settings().is_some()
    }
}

/// Runs a bundled program without a console window and with its output in `log`.
pub fn command(program: &Path, log: Option<&Path>) -> Result<Command, String> {
    let mut command = Command::new(program);
    command.stdin(Stdio::null());
    if let Some(log) = log {
        let file = OpenOptions::new()
            .create(true)
            .append(true)
            .open(log)
            .map_err(|error| error.to_string())?;
        command
            .stdout(file.try_clone().map_err(|error| error.to_string())?)
            .stderr(file);
    } else {
        command.stdout(Stdio::null()).stderr(Stdio::null());
    }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        command.creation_flags(CREATE_NO_WINDOW);
    }
    Ok(command)
}

fn run(mut command: Command, what: &str) -> Result<(), String> {
    let status = command
        .status()
        .map_err(|error| format!("{what} : {error}"))?;
    if status.success() {
        Ok(())
    } else {
        Err(format!(
            "{what} a échoué ({status}). Le détail est dans le dossier des journaux."
        ))
    }
}

pub fn random_secret() -> String {
    rand::thread_rng()
        .sample_iter(&Alphanumeric)
        .take(32)
        .map(char::from)
        .collect()
}

/// Creates the database cluster and the server's settings on first start.
pub fn initialize(
    programs: &Programs,
    data: &DataDir,
    settings: &ServerSettings,
) -> Result<(), String> {
    for dir in [
        data.root.clone(),
        data.objects(),
        data.schedules(),
        data.logs(),
    ] {
        fs::create_dir_all(dir).map_err(|error| error.to_string())?;
    }
    if !data.pgdata().join("PG_VERSION").is_file() {
        let password_file = data.root.join(".initdb-password");
        fs::write(&password_file, &settings.db_password).map_err(|error| error.to_string())?;
        let mut initdb = command(
            &programs.pg("initdb"),
            Some(&data.logs().join("postgres-init.log")),
        )?;
        initdb
            .arg("-D")
            .arg(data.pgdata())
            .args([
                "-U",
                "nimba",
                "-E",
                "UTF8",
                "--locale=C",
                "--auth=scram-sha-256",
            ])
            .arg(format!("--pwfile={}", password_file.display()));
        let result = run(initdb, "La création de la base");
        let _ = fs::remove_file(&password_file);
        result?;
    }
    configure_database(data)?;
    data.save_settings(settings)?;
    start_database(programs, data)?;
    let mut createdb = command(
        &programs.pg("createdb"),
        Some(&data.logs().join("postgres-init.log")),
    )?;
    createdb
        .args([
            "-h",
            "127.0.0.1",
            "-p",
            &DB_PORT.to_string(),
            "-U",
            "nimba",
            "nimba",
        ])
        .env("PGPASSWORD", &settings.db_password);
    // Already there after a restore or a second attempt: not an error.
    let _ = run(createdb, "La création de la base Nimba");
    Ok(())
}

/// Listens on this laptop only, without a Unix socket (none on Windows, and no
/// shared system folder to write one to), with a small footprint for a laptop.
fn configure_database(data: &DataDir) -> Result<(), String> {
    const MARK: &str = "# --- Nimba desktop ---";
    let conf = data.pgdata().join("postgresql.conf");
    let current = fs::read_to_string(&conf).map_err(|error| error.to_string())?;
    if current.contains(MARK) {
        return Ok(());
    }
    let block = format!(
        "\n{MARK}\nlisten_addresses = '127.0.0.1'\nport = {DB_PORT}\nunix_socket_directories = ''\nshared_buffers = 128MB\nmax_connections = 40\n"
    );
    fs::write(&conf, current + &block).map_err(|error| error.to_string())
}

pub fn start_database(programs: &Programs, data: &DataDir) -> Result<(), String> {
    if port_open(DB_PORT) {
        return Ok(());
    }
    let mut pg_ctl = command(&programs.pg("pg_ctl"), None)?;
    pg_ctl
        .arg("-D")
        .arg(data.pgdata())
        .arg("-l")
        .arg(data.logs().join("postgres.log"))
        .args(["-w", "-t", "60", "start"]);
    run(pg_ctl, "Le démarrage de la base")
}

pub fn stop_database(programs: &Programs, data: &DataDir) {
    if let Ok(mut pg_ctl) = command(&programs.pg("pg_ctl"), None) {
        pg_ctl
            .arg("-D")
            .arg(data.pgdata())
            .args(["-m", "fast", "-w", "stop"]);
        let _ = pg_ctl.status();
    }
}

fn port_open(port: u16) -> bool {
    TcpStream::connect_timeout(
        &SocketAddr::from(([127, 0, 0, 1], port)),
        Duration::from_millis(300),
    )
    .is_ok()
}

fn wait_for(port: u16, child: &mut Child, what: &str, limit: Duration) -> Result<(), String> {
    let start = Instant::now();
    while start.elapsed() < limit {
        if port_open(port) {
            return Ok(());
        }
        if let Ok(Some(status)) = child.try_wait() {
            return Err(format!("{what} s’est arrêté au démarrage ({status}). Le détail est dans le dossier des journaux."));
        }
        std::thread::sleep(Duration::from_millis(500));
    }
    Err(format!("{what} n’a pas démarré à temps."))
}

/// The running API and web app; the database runs under pg_ctl.
pub struct Running {
    api: Child,
    web: Child,
}

/// Starts the database, the API and the web app, and waits until they answer.
pub fn start(
    programs: &Programs,
    data: &DataDir,
    settings: &ServerSettings,
) -> Result<Running, String> {
    fs::create_dir_all(data.logs()).map_err(|error| error.to_string())?;
    start_database(programs, data)?;

    let mut api = command(&programs.java(), Some(&data.logs().join("api.log")))?;
    api.current_dir(&data.root)
        .args(["-Xms128m", "-Xmx768m", "-jar"])
        .arg(programs.api_jar())
        .env("POSTGRES_HOST", "127.0.0.1")
        .env("POSTGRES_PORT", DB_PORT.to_string())
        .env("POSTGRES_DB", "nimba")
        .env("POSTGRES_USER", "nimba")
        .env("POSTGRES_PASSWORD", &settings.db_password)
        .env("SERVER_ADDRESS", "127.0.0.1")
        .env("SERVER_PORT", API_PORT.to_string())
        .env("STORAGE_BACKEND", "filesystem")
        .env("STORAGE_ROOT", data.objects())
        .env("AMORTIZATION_SCHEDULE_STORAGE_DIR", data.schedules())
        .env("MAIL_ENABLED", "false")
        .env("SESSION_COOKIE_SECURE", "false")
        .env("NIMBA_LICENCE_PUBLIC_KEY", LICENCE_PUBLIC_KEY)
        .env(
            "APP_FRONTEND_BASE_URL",
            format!("http://127.0.0.1:{WEB_PORT}"),
        );
    let mut api = api
        .spawn()
        .map_err(|error| format!("Le lancement de l’API : {error}"))?;
    if let Err(error) = wait_for(API_PORT, &mut api, "L’API Nimba", Duration::from_secs(180)) {
        let _ = api.kill();
        return Err(error);
    }

    let mut web = command(&programs.node(), Some(&data.logs().join("web.log")))?;
    web.current_dir(programs.web_server().parent().unwrap_or(&data.root))
        .arg(programs.web_server())
        .env("NODE_ENV", "production")
        .env("HOSTNAME", "127.0.0.1")
        .env("PORT", WEB_PORT.to_string())
        .env("BACKEND_ORIGIN", format!("http://127.0.0.1:{API_PORT}"));
    let mut web = match web.spawn() {
        Ok(web) => web,
        Err(error) => {
            let _ = api.kill();
            return Err(format!("Le lancement du site Nimba : {error}"));
        }
    };
    if let Err(error) = wait_for(WEB_PORT, &mut web, "Le site Nimba", Duration::from_secs(60)) {
        let _ = web.kill();
        let _ = api.kill();
        return Err(error);
    }
    Ok(Running { api, web })
}

impl Running {
    pub fn stop(mut self, programs: &Programs, data: &DataDir) {
        let _ = self.web.kill();
        let _ = self.api.kill();
        let _ = self.web.wait();
        let _ = self.api.wait();
        stop_database(programs, data);
    }
}

/// The server's processes, held while the app runs so they stop with it.
#[derive(Default)]
pub struct State {
    pub running: Mutex<Option<(Running, Programs, DataDir)>>,
    pub announcement: Mutex<Option<mdns_sd::ServiceDaemon>>,
}

impl State {
    pub fn shutdown(&self) {
        if let Some(daemon) = self.announcement.lock().unwrap().take() {
            let _ = daemon.shutdown();
        }
        if let Some((running, programs, data)) = self.running.lock().unwrap().take() {
            running.stop(&programs, &data);
        }
    }
}

/// Keeps the computer from going to sleep while the server role runs, since the
/// postes lose Nimba as soon as it sleeps. The screen may still turn off, and
/// closing the lid follows Windows' own power settings. Windows ties the request
/// to the calling thread, so a dedicated thread makes it and stays alive.
pub fn stay_awake() {
    #[cfg(windows)]
    std::thread::spawn(|| {
        use windows_sys::Win32::System::Power::{
            SetThreadExecutionState, ES_CONTINUOUS, ES_SYSTEM_REQUIRED,
        };
        // SAFETY: a plain Win32 call with flag arguments only.
        unsafe { SetThreadExecutionState(ES_CONTINUOUS | ES_SYSTEM_REQUIRED) };
        loop {
            std::thread::park();
        }
    });
}

/// The addresses of this laptop on its networks, to show on the pairing page.
pub fn local_addresses() -> Vec<String> {
    let Ok(socket) = std::net::UdpSocket::bind("0.0.0.0:0") else {
        return Vec::new();
    };
    // Connecting a UDP socket sends nothing; it only selects the outgoing interface.
    if socket.connect("192.168.0.1:9").is_err() && socket.connect("10.0.0.1:9").is_err() {
        return Vec::new();
    }
    socket
        .local_addr()
        .map(|address| vec![format!("{}:{GATEWAY_PORT}", address.ip())])
        .unwrap_or_default()
}

/// Writes a log line next to the server's own logs.
pub fn note(data: &DataDir, line: &str) {
    if fs::create_dir_all(data.logs()).is_ok() {
        if let Ok(mut file) = OpenOptions::new()
            .create(true)
            .append(true)
            .open(data.logs().join("nimba-desktop.log"))
        {
            use std::io::Write;
            let _ = writeln!(file, "{line}");
        }
    }
}

/// Makes sure a file exists so the logs folder can be opened from the app.
pub fn touch(path: &Path) {
    let _ = File::options().create(true).append(true).open(path);
}
