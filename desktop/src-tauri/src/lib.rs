//! Nimba for Windows: one installer for the whole direction.
//!
//! The same app takes one of three roles (see `config::Role`):
//! - **Serveur**: this laptop holds the data and serves the others on the shared
//!   Wi-Fi (`server`, `secure_link`, `discovery`, `backup`);
//! - **Poste**: this laptop works on a colleague's server, found by itself on the
//!   Wi-Fi and reached through an encrypted link;
//! - **Adresse**: a server at a fixed address, for when the bank hosts Nimba.
//!
//! The data never goes to a cloud: it stays on the server laptop and in its
//! encrypted backups on a USB key.

mod backup;
mod config;
mod discovery;
mod secure_link;
mod server;
mod updates;

use config::{Config, Role};
use serde::Serialize;
use std::net::SocketAddr;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::tray::TrayIconBuilder;
use tauri::{AppHandle, Manager, RunEvent, Runtime, WebviewUrl, WebviewWindowBuilder, WindowEvent};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};
use tauri_plugin_opener::OpenerExt;
use url::Url;

const MAIN_WINDOW: &str = "main";
const TUNNEL_PORT: u16 = 47800;

/// What runs in this app besides the window.
#[derive(Default)]
struct AppState {
    server: server::State,
    tunnel_started: Mutex<bool>,
    poste_address: Arc<Mutex<Option<String>>>,
}

pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec!["--background"]),
        ))
        .manage(AppState::default())
        .invoke_handler(tauri::generate_handler![
            app_state,
            choose_remote,
            create_server,
            restore_server,
            discover,
            probe,
            pair,
            backup_now,
            retry,
            change_role,
            open_logs
        ])
        .menu(build_menu)
        .on_menu_event(|app, event| on_menu(app, event.id().as_ref()))
        .on_window_event(|window, event| {
            // The server keeps serving the others when its window is closed.
            if let WindowEvent::CloseRequested { api, .. } = event {
                if matches!(config::load(window.app_handle()).role, Role::Server) {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .setup(|app| {
            let handle = app.handle().clone();
            WebviewWindowBuilder::new(
                app,
                MAIN_WINDOW,
                WebviewUrl::App("index.html?view=starting".into()),
            )
            .title("Nimba")
            .inner_size(1360.0, 860.0)
            .min_inner_size(1024.0, 700.0)
            .maximized(true)
            .visible(!std::env::args().any(|arg| arg == "--background"))
            .on_navigation(move |url| keep_inside(&handle, url))
            // Tauri captures WebView2's download events by default and drops
            // them unless a handler allows them; the dossier's generated
            // documents (TA, traités, le zip complet) are plain <a download>
            // links, so every download from our own pages is legitimate.
            // WebView2's own default destination sits inside this app's
            // isolated profile folder, not the user's visible Downloads
            // folder, so the file would "download" with no sign of it
            // anywhere the person would think to look. Redirect it there,
            // keeping the filename the backend suggested.
            .on_download(|webview, event| {
                if let tauri::webview::DownloadEvent::Requested { destination, .. } = event {
                    if let (Ok(downloads), Some(name)) =
                        (webview.path().download_dir(), destination.file_name())
                    {
                        *destination = downloads.join(name);
                    }
                }
                true
            })
            // Tauri also replaces WebView2's native drag-drop handler with its
            // own on Windows, which stops the web app's HTML5 drag-and-drop
            // (the TA upload dropzone) from ever receiving a drop event.
            .disable_drag_drop_handler()
            .build()?;
            build_tray(app.handle())?;
            start_role(app.handle().clone());
            updates::watch(app.handle().clone());
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("Nimba could not start");

    app.run(|app, event| {
        if let RunEvent::Exit = event {
            app.state::<AppState>().server.shutdown();
        }
    });
}

/// Stops the server's processes (before an update or when quitting).
pub(crate) fn stop_everything<R: Runtime>(app: &AppHandle<R>) {
    app.state::<AppState>().server.shutdown();
}

// ---- Windows and navigation ---------------------------------------------------

fn local_origin() -> &'static str {
    if cfg!(windows) {
        "http://tauri.localhost/"
    } else {
        "tauri://localhost/"
    }
}

fn is_local(url: &Url) -> bool {
    url.scheme() == "tauri" || url.host_str() == Some("tauri.localhost")
}

/// Shows one view of the bundled page (role choice, pairing, status…).
fn show_view<R: Runtime>(app: &AppHandle<R>, view: &str, message: Option<&str>) {
    let mut url = match Url::parse(&format!("{}index.html", local_origin())) {
        Ok(url) => url,
        Err(_) => return,
    };
    url.query_pairs_mut().append_pair("view", view);
    if let Some(message) = message {
        url.query_pairs_mut().append_pair("message", message);
    }
    if let Some(window) = app.get_webview_window(MAIN_WINDOW) {
        let _ = window.navigate(url);
    }
}

fn open_nimba<R: Runtime>(app: &AppHandle<R>, url: &str) {
    if let (Some(window), Ok(url)) = (app.get_webview_window(MAIN_WINDOW), Url::parse(url)) {
        let _ = window.navigate(url);
    }
}

/// The address of Nimba in this role, as the window opens it.
fn nimba_origin<R: Runtime>(app: &AppHandle<R>) -> Option<Url> {
    match config::load(app).role {
        Role::Server => Url::parse(&format!("http://127.0.0.1:{}/", server::WEB_PORT)).ok(),
        Role::Poste { .. } => Url::parse(&format!("http://127.0.0.1:{TUNNEL_PORT}/")).ok(),
        Role::Remote { url } => Url::parse(&url).ok(),
        Role::Unset => None,
    }
}

/// Keeps the window on Nimba and the bundled pages; other links open in the browser.
fn keep_inside<R: Runtime>(app: &AppHandle<R>, url: &Url) -> bool {
    if is_local(url) || matches!(url.scheme(), "about" | "data" | "blob") {
        return true;
    }
    let same = nimba_origin(app).is_some_and(|origin| origin.origin() == url.origin());
    if !same && matches!(url.scheme(), "http" | "https" | "mailto") {
        let _ = app.opener().open_url(url.as_str(), None::<&str>);
    }
    same
}

pub(crate) fn from_bundled_page<R: Runtime>(webview: &tauri::Webview<R>) -> bool {
    webview.url().map(|url| is_local(&url)).unwrap_or(false)
}

fn guard<R: Runtime>(webview: &tauri::Webview<R>) -> Result<(), String> {
    if from_bundled_page(webview) {
        Ok(())
    } else {
        Err("Non autorisé".into())
    }
}

// ---- Menu and tray --------------------------------------------------------------

fn build_menu<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<Menu<R>> {
    let nimba = Submenu::with_items(
        app,
        "Nimba",
        true,
        &[
            &MenuItem::with_id(app, "reload", "Recharger la page", true, Some("F5"))?,
            &MenuItem::with_id(
                app,
                "server-info",
                "Connexion des postes et sauvegardes…",
                true,
                None::<&str>,
            )?,
            &MenuItem::with_id(
                app,
                "change-role",
                "Changer de serveur…",
                true,
                None::<&str>,
            )?,
            &MenuItem::with_id(
                app,
                "check-update",
                "Rechercher une mise à jour",
                true,
                None::<&str>,
            )?,
            &PredefinedMenuItem::separator(app)?,
            &MenuItem::with_id(app, "quit", "Quitter", true, None::<&str>)?,
        ],
    )?;
    let edit = Submenu::with_items(
        app,
        "Édition",
        true,
        &[
            &PredefinedMenuItem::undo(app, Some("Annuler"))?,
            &PredefinedMenuItem::redo(app, Some("Rétablir"))?,
            &PredefinedMenuItem::separator(app)?,
            &PredefinedMenuItem::cut(app, Some("Couper"))?,
            &PredefinedMenuItem::copy(app, Some("Copier"))?,
            &PredefinedMenuItem::paste(app, Some("Coller"))?,
            &PredefinedMenuItem::select_all(app, Some("Tout sélectionner"))?,
        ],
    )?;
    Menu::with_items(app, &[&nimba, &edit])
}

fn build_tray<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<()> {
    let menu = Menu::with_items(
        app,
        &[
            &MenuItem::with_id(app, "show", "Ouvrir Nimba", true, None::<&str>)?,
            &MenuItem::with_id(
                app,
                "server-info",
                "Connexion des postes et sauvegardes",
                true,
                None::<&str>,
            )?,
            &PredefinedMenuItem::separator(app)?,
            &MenuItem::with_id(app, "quit", "Quitter Nimba", true, None::<&str>)?,
        ],
    )?;
    let mut tray = TrayIconBuilder::with_id("nimba")
        .menu(&menu)
        .tooltip("Nimba");
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.on_menu_event(|app, event| on_menu(app, event.id().as_ref()))
        .build(app)?;
    Ok(())
}

fn show_window<R: Runtime>(app: &AppHandle<R>) {
    if let Some(window) = app.get_webview_window(MAIN_WINDOW) {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

fn on_menu<R: Runtime>(app: &AppHandle<R>, id: &str) {
    match id {
        "show" => show_window(app),
        "reload" => {
            if let Some(window) = app.get_webview_window(MAIN_WINDOW) {
                let _ = window.eval("window.location.reload()");
            }
        }
        "server-info" => {
            show_window(app);
            let view = if matches!(config::load(app).role, Role::Server) {
                "server-info"
            } else {
                "about-connection"
            };
            show_view(app, view, None);
        }
        "change-role" => {
            show_window(app);
            show_view(app, "change-role", None);
        }
        "check-update" => {
            let app = app.clone();
            tauri::async_runtime::spawn(async move { updates::check(app, true).await });
        }
        "quit" => {
            stop_everything(app);
            app.exit(0);
        }
        _ => {}
    }
}

// ---- Roles at start-up ----------------------------------------------------------

fn start_role<R: Runtime>(app: AppHandle<R>) {
    match config::load(&app).role {
        Role::Unset => show_view(&app, "choose", None),
        Role::Remote { url } => open_nimba(&app, &url),
        Role::Server => start_server(app),
        Role::Poste {
            fingerprint,
            last_address,
            ..
        } => start_poste(app, fingerprint, last_address),
    }
}

/// Starts the database, API, web app, gateway and announcement, then opens Nimba.
fn start_server<R: Runtime>(app: AppHandle<R>) {
    show_view(&app, "starting", Some("Démarrage du serveur Nimba…"));
    std::thread::spawn(move || {
        let result = (|| -> Result<(), String> {
            let programs = server::Programs::locate(&app)?;
            let data = server::DataDir::of(&app)?;
            let settings = data
                .settings()
                .ok_or("Les réglages du serveur sont introuvables.")?;
            let running = server::start(&programs, &data, &settings)?;
            server::stay_awake();

            let identity = settings.identity.clone();
            let public = SocketAddr::from(([0, 0, 0, 0], server::GATEWAY_PORT));
            let local = SocketAddr::from(([127, 0, 0, 1], server::WEB_PORT));
            let gateway_data = data.clone();
            tauri::async_runtime::spawn(async move {
                if let Err(error) = secure_link::run_gateway(identity, public, local).await {
                    server::note(&gateway_data, &format!("passerelle : {error}"));
                }
            });
            let announcement = discovery::announce(
                &settings.name,
                &settings.identity.fingerprint(),
                server::GATEWAY_PORT,
            )
            .ok();

            let state = app.state::<AppState>();
            *state.server.announcement.lock().unwrap() = announcement;
            *state.server.running.lock().unwrap() = Some((running, programs, data));
            Ok(())
        })();
        match result {
            Ok(()) => {
                let _ = app.autolaunch().enable();
                open_nimba(&app, &format!("http://127.0.0.1:{}/", server::WEB_PORT));
                schedule_backups(app.clone());
            }
            Err(error) => show_view(&app, "error", Some(&error)),
        }
    });
}

/// Every half hour, writes the day's backup if a USB key is plugged in.
fn schedule_backups<R: Runtime>(app: AppHandle<R>) {
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_secs(60));
        if let (Ok(programs), Ok(data)) =
            (server::Programs::locate(&app), server::DataDir::of(&app))
        {
            if backup::due(&data) {
                if let Some(drive) = backup::removable_drives().into_iter().next() {
                    if let Err(error) = backup::backup(&programs, &data, &drive) {
                        server::note(&data, &format!("sauvegarde : {error}"));
                    }
                }
            }
        }
        std::thread::sleep(Duration::from_secs(29 * 60));
    });
}

/// Opens the encrypted tunnel to the paired server, then Nimba through it.
fn start_poste<R: Runtime>(app: AppHandle<R>, fingerprint: String, last_address: Option<String>) {
    show_view(
        &app,
        "starting",
        Some("Recherche du serveur Nimba sur le Wi-Fi…"),
    );
    let state = app.state::<AppState>();
    if let Some(address) = last_address {
        state.poste_address.lock().unwrap().get_or_insert(address);
    }
    let current = state.poste_address.clone();
    let mut started = state.tunnel_started.lock().unwrap();
    if !*started {
        *started = true;
        let resolver_fingerprint = fingerprint.clone();
        let resolver_current = current.clone();
        let resolver_app = app.clone();
        tauri::async_runtime::spawn(async move {
            let local = SocketAddr::from(([127, 0, 0, 1], TUNNEL_PORT));
            let resolve = move || {
                let fingerprint = resolver_fingerprint.clone();
                let current = resolver_current.clone();
                let app = resolver_app.clone();
                async move { locate_server(&app, &fingerprint, &current).await }
            };
            let _ = secure_link::run_tunnel(local, fingerprint, resolve).await;
        });
    }
    drop(started);

    let fingerprint = match config::load(&app).role {
        Role::Poste { fingerprint, .. } => fingerprint,
        _ => return,
    };
    tauri::async_runtime::spawn(async move {
        let found = locate_server(&app, &fingerprint, &current).await;
        match found {
            Some(address) if secure_link::connect(&address, &fingerprint).await.is_ok() => {
                open_nimba(&app, &format!("http://127.0.0.1:{TUNNEL_PORT}/"));
            }
            _ => show_view(
                &app,
                "offline",
                Some("Le serveur Nimba n’est pas joignable. Vérifiez que vous êtes sur le même Wi-Fi que le portable serveur et que Nimba y est ouvert."),
            ),
        }
    });
}

/// The paired server's address: the last one if it still answers, else found again by mDNS.
async fn locate_server<R: Runtime>(
    app: &AppHandle<R>,
    fingerprint: &str,
    current: &Arc<Mutex<Option<String>>>,
) -> Option<String> {
    let known = current.lock().unwrap().clone();
    if let Some(address) = known {
        let reachable = tokio::time::timeout(
            Duration::from_millis(1500),
            tokio::net::TcpStream::connect(&address),
        )
        .await;
        if matches!(reachable, Ok(Ok(_))) {
            return Some(address);
        }
    }
    let fingerprint_owned = fingerprint.to_owned();
    let addresses = tauri::async_runtime::spawn_blocking(move || {
        discovery::locate(&fingerprint_owned, Duration::from_secs(3))
    })
    .await
    .unwrap_or_default();
    let address = addresses.into_iter().next()?;
    *current.lock().unwrap() = Some(address.clone());
    let mut config = config::load(app);
    if let Role::Poste { last_address, .. } = &mut config.role {
        *last_address = Some(address.clone());
        let _ = config::save(app, &config);
    }
    Some(address)
}

// ---- Commands for the bundled page ---------------------------------------------

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ServerView {
    name: String,
    code: String,
    addresses: Vec<String>,
    backup: backup::Status,
    key_plugged: bool,
    data_folder: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct StateView {
    role: Role,
    version: String,
    server: Option<ServerView>,
}

#[tauri::command]
fn app_state<R: Runtime>(
    app: AppHandle<R>,
    webview: tauri::Webview<R>,
) -> Result<StateView, String> {
    guard(&webview)?;
    let role = config::load(&app).role;
    let server = if matches!(role, Role::Server) {
        let data = server::DataDir::of(&app)?;
        data.settings().map(|settings| ServerView {
            code: secure_link::pairing_code(&settings.identity.fingerprint()),
            name: settings.name,
            addresses: server::local_addresses(),
            backup: backup::status(&data),
            key_plugged: !backup::removable_drives().is_empty(),
            data_folder: data.root.display().to_string(),
        })
    } else {
        None
    };
    Ok(StateView {
        role,
        version: app.package_info().version.to_string(),
        server,
    })
}

#[tauri::command]
fn choose_remote<R: Runtime>(
    app: AppHandle<R>,
    webview: tauri::Webview<R>,
    url: String,
) -> Result<(), String> {
    guard(&webview)?;
    let parsed = Url::parse(url.trim()).map_err(|_| {
        "Adresse invalide : saisissez par exemple https://nimba.banque.local".to_owned()
    })?;
    if !matches!(parsed.scheme(), "http" | "https")
        || parsed.host_str().is_none()
        || !parsed.username().is_empty()
    {
        return Err(
            "L’adresse doit commencer par https:// et ne contenir ni identifiant ni mot de passe."
                .into(),
        );
    }
    let mut root = parsed;
    root.set_query(None);
    root.set_fragment(None);
    config::save(
        &app,
        &Config {
            role: Role::Remote {
                url: root.to_string(),
            },
        },
    )?;
    open_nimba(&app, root.as_str());
    Ok(())
}

#[tauri::command]
async fn create_server<R: Runtime>(
    app: AppHandle<R>,
    webview: tauri::Webview<R>,
    name: String,
    passphrase: String,
) -> Result<(), String> {
    guard(&webview)?;
    let name = name.trim().to_owned();
    if name.is_empty() {
        return Err("Donnez un nom au serveur, par exemple « DRI ».".into());
    }
    backup::set_passphrase(&passphrase)?;
    let setup = app.clone();
    tauri::async_runtime::spawn_blocking(move || -> Result<(), String> {
        let programs = server::Programs::locate(&setup)?;
        let data = server::DataDir::of(&setup)?;
        if data.is_initialized() {
            return Err("Ce portable est déjà un serveur Nimba.".into());
        }
        let settings = server::ServerSettings {
            identity: secure_link::Identity::generate(&name)?,
            name,
            db_password: server::random_secret(),
        };
        server::initialize(&programs, &data, &settings)?;
        server::stop_database(&programs, &data);
        config::save(&setup, &Config { role: Role::Server })
    })
    .await
    .map_err(|error| error.to_string())??;
    start_server(app);
    Ok(())
}

#[tauri::command]
async fn restore_server<R: Runtime>(
    app: AppHandle<R>,
    webview: tauri::Webview<R>,
    file: String,
    passphrase: String,
) -> Result<(), String> {
    guard(&webview)?;
    let setup = app.clone();
    tauri::async_runtime::spawn_blocking(move || -> Result<(), String> {
        let programs = server::Programs::locate(&setup)?;
        let data = server::DataDir::of(&setup)?;
        backup::restore(&programs, &data, &PathBuf::from(file), &passphrase)?;
        backup::set_passphrase(&passphrase)?;
        server::stop_database(&programs, &data);
        config::save(&setup, &Config { role: Role::Server })
    })
    .await
    .map_err(|error| error.to_string())??;
    start_server(app);
    Ok(())
}

#[tauri::command]
async fn discover<R: Runtime>(webview: tauri::Webview<R>) -> Result<Vec<discovery::Found>, String> {
    guard(&webview)?;
    tauri::async_runtime::spawn_blocking(|| discovery::browse(Duration::from_secs(4)))
        .await
        .map_err(|error| error.to_string())?
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Probe {
    address: String,
    fingerprint: String,
    code: String,
}

#[tauri::command]
async fn probe<R: Runtime>(webview: tauri::Webview<R>, address: String) -> Result<Probe, String> {
    guard(&webview)?;
    let address = address.trim().to_owned();
    let address = if address.contains(':') {
        address
    } else {
        format!("{address}:{}", server::GATEWAY_PORT)
    };
    let fingerprint = secure_link::observe(&address).await?;
    Ok(Probe {
        code: secure_link::pairing_code(&fingerprint),
        address,
        fingerprint,
    })
}

#[tauri::command]
async fn pair<R: Runtime>(
    app: AppHandle<R>,
    webview: tauri::Webview<R>,
    name: String,
    fingerprint: String,
    address: String,
) -> Result<(), String> {
    guard(&webview)?;
    // The link must open with this very certificate before anything is saved.
    secure_link::connect(&address, &fingerprint).await?;
    config::save(
        &app,
        &Config {
            role: Role::Poste {
                name,
                fingerprint: fingerprint.clone(),
                last_address: Some(address.clone()),
            },
        },
    )?;
    *app.state::<AppState>().poste_address.lock().unwrap() = Some(address.clone());
    start_poste(app, fingerprint, Some(address));
    Ok(())
}

#[tauri::command]
async fn backup_now<R: Runtime>(
    app: AppHandle<R>,
    webview: tauri::Webview<R>,
) -> Result<String, String> {
    guard(&webview)?;
    tauri::async_runtime::spawn_blocking(move || {
        let programs = server::Programs::locate(&app)?;
        let data = server::DataDir::of(&app)?;
        let drive = backup::removable_drives()
            .into_iter()
            .next()
            .ok_or("Branchez une clé USB sur ce portable, puis recommencez.")?;
        backup::backup(&programs, &data, &drive).map(|file| file.display().to_string())
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
fn retry<R: Runtime>(app: AppHandle<R>, webview: tauri::Webview<R>) -> Result<(), String> {
    guard(&webview)?;
    start_role(app);
    Ok(())
}

/// Lets a poste (or an address) pick another server. A server keeps its role:
/// its data would otherwise be left without anyone serving it.
#[tauri::command]
fn change_role<R: Runtime>(app: AppHandle<R>, webview: tauri::Webview<R>) -> Result<(), String> {
    guard(&webview)?;
    if matches!(config::load(&app).role, Role::Server) {
        return Err("Ce portable est le serveur de la direction : il garde ce rôle.".into());
    }
    config::save(&app, &Config::default())?;
    show_view(&app, "choose", None);
    Ok(())
}

#[tauri::command]
fn open_logs<R: Runtime>(app: AppHandle<R>, webview: tauri::Webview<R>) -> Result<(), String> {
    guard(&webview)?;
    let data = server::DataDir::of(&app)?;
    std::fs::create_dir_all(data.logs()).map_err(|error| error.to_string())?;
    server::touch(&data.logs().join("nimba-desktop.log"));
    app.opener()
        .open_path(data.logs().display().to_string(), None::<&str>)
        .map_err(|error| error.to_string())
}
