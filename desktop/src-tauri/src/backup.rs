//! Encrypted backups of the server, and restoring them on another laptop.
//!
//! Once a day, when a USB key is plugged into the server laptop, the server
//! writes a backup there: the database (pg_dump), the uploaded files, the
//! imported schedules and the server's identity, packed then encrypted with the
//! backup passphrase (age, scrypt). The passphrase is set when the server is
//! created and kept in Windows' credential manager; without it, a lost key
//! reveals nothing. The 14 most recent backups are kept on the key.
//!
//! « Restaurer et devenir serveur » on another laptop reads such a file back and
//! starts the server there with the same identity, so the postes reconnect by
//! themselves.

use crate::server::{self, DataDir, Programs, ServerSettings, DB_PORT};
use age::secrecy::SecretString;
use serde::{Deserialize, Serialize};
use std::fs::{self, File};
use std::io::{BufReader, Read, Write};
use std::path::{Path, PathBuf};
use time::OffsetDateTime;

const KEEP: usize = 14;
const FOLDER: &str = "NimbaSauvegardes";
const EXTENSION: &str = "nimba";

#[derive(Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    /// Unix time of the last successful backup.
    pub last_at: Option<i64>,
    pub last_file: Option<String>,
    pub last_error: Option<String>,
}

fn status_file(data: &DataDir) -> PathBuf {
    data.root.join("backup.json")
}

pub fn status(data: &DataDir) -> Status {
    fs::read_to_string(status_file(data))
        .ok()
        .and_then(|json| serde_json::from_str(&json).ok())
        .unwrap_or_default()
}

fn save_status(data: &DataDir, status: &Status) {
    if let Ok(json) = serde_json::to_string_pretty(status) {
        let _ = fs::write(status_file(data), json);
    }
}

fn credential() -> Result<keyring::Entry, String> {
    keyring::Entry::new("Nimba", "sauvegarde").map_err(|error| error.to_string())
}

pub fn set_passphrase(passphrase: &str) -> Result<(), String> {
    if passphrase.chars().count() < 10 {
        return Err("La phrase de sauvegarde doit compter au moins 10 caractères.".into());
    }
    credential()?
        .set_password(passphrase)
        .map_err(|error| error.to_string())
}

fn passphrase() -> Result<String, String> {
    credential()?
        .get_password()
        .map_err(|_| "Aucune phrase de sauvegarde n’est enregistrée sur ce portable.".to_owned())
}

/// The USB keys (removable drives) plugged in, as their root folders.
pub fn removable_drives() -> Vec<PathBuf> {
    #[cfg(windows)]
    {
        use windows_sys::Win32::Storage::FileSystem::{GetDriveTypeW, GetLogicalDrives};
        const DRIVE_REMOVABLE: u32 = 2;
        let mask = unsafe { GetLogicalDrives() };
        (0..26u32)
            .filter(|bit| mask & (1 << bit) != 0)
            .map(|bit| char::from(b'A' + bit as u8))
            .filter(|letter| {
                let root: Vec<u16> = format!("{letter}:\\")
                    .encode_utf16()
                    .chain(Some(0))
                    .collect();
                unsafe { GetDriveTypeW(root.as_ptr()) == DRIVE_REMOVABLE }
            })
            .map(|letter| PathBuf::from(format!("{letter}:\\")))
            .collect()
    }
    #[cfg(not(windows))]
    {
        Vec::new()
    }
}

/// Whether a backup is due: none yet today.
pub fn due(data: &DataDir) -> bool {
    let today = OffsetDateTime::now_utc().unix_timestamp() / 86_400;
    status(data).last_at.map(|at| at / 86_400) != Some(today)
}

/// Writes one encrypted backup into `destination`/NimbaSauvegardes.
pub fn backup(programs: &Programs, data: &DataDir, destination: &Path) -> Result<PathBuf, String> {
    let result =
        passphrase().and_then(|passphrase| write_backup(programs, data, destination, &passphrase));
    let mut current = status(data);
    match &result {
        Ok(file) => {
            current.last_at = Some(OffsetDateTime::now_utc().unix_timestamp());
            current.last_file = Some(file.display().to_string());
            current.last_error = None;
        }
        Err(error) => current.last_error = Some(error.clone()),
    }
    save_status(data, &current);
    result
}

fn write_backup(
    programs: &Programs,
    data: &DataDir,
    destination: &Path,
    passphrase: &str,
) -> Result<PathBuf, String> {
    let settings = data
        .settings()
        .ok_or("Ce portable n’est pas un serveur Nimba.")?;
    let work = data.root.join("backup-work");
    let _ = fs::remove_dir_all(&work);
    fs::create_dir_all(&work).map_err(|error| error.to_string())?;

    let dump = work.join("nimba.dump");
    let mut pg_dump = server::command(
        &programs.pg("pg_dump"),
        Some(&data.logs().join("backup.log")),
    )?;
    pg_dump
        .args([
            "-h",
            "127.0.0.1",
            "-p",
            &DB_PORT.to_string(),
            "-U",
            "nimba",
            "-Fc",
            "-f",
        ])
        .arg(&dump)
        .arg("nimba")
        .env("PGPASSWORD", &settings.db_password);
    let status = pg_dump.status().map_err(|error| error.to_string())?;
    if !status.success() {
        return Err(
            "La copie de la base a échoué. Le détail est dans le dossier des journaux.".into(),
        );
    }

    let folder = destination.join(FOLDER);
    fs::create_dir_all(&folder)
        .map_err(|error| format!("Écriture impossible sur la clé : {error}"))?;
    let stamp = OffsetDateTime::now_utc();
    let name = format!(
        "nimba-{}-{:04}{:02}{:02}-{:02}{:02}.{EXTENSION}",
        slug(&settings.name),
        stamp.year(),
        u8::from(stamp.month()),
        stamp.day(),
        stamp.hour(),
        stamp.minute()
    );
    let target = folder.join(&name);
    let partial = folder.join(format!("{name}.partiel"));

    {
        let file = File::create(&partial)
            .map_err(|error| format!("Écriture impossible sur la clé : {error}"))?;
        let encryptor =
            age::Encryptor::with_user_passphrase(SecretString::from(passphrase.to_owned()));
        let encrypted = encryptor
            .wrap_output(file)
            .map_err(|error| error.to_string())?;
        let gzip = flate2::write::GzEncoder::new(encrypted, flate2::Compression::default());
        let mut archive = tar::Builder::new(gzip);
        archive
            .append_path_with_name(&dump, "nimba.dump")
            .map_err(|error| error.to_string())?;
        let settings_json =
            serde_json::to_vec_pretty(&settings).map_err(|error| error.to_string())?;
        append_bytes(&mut archive, "server.json", &settings_json)?;
        if data.objects().is_dir() {
            archive
                .append_dir_all("objects", data.objects())
                .map_err(|error| error.to_string())?;
        }
        if data.schedules().is_dir() {
            archive
                .append_dir_all("schedules", data.schedules())
                .map_err(|error| error.to_string())?;
        }
        let gzip = archive.into_inner().map_err(|error| error.to_string())?;
        let encrypted = gzip.finish().map_err(|error| error.to_string())?;
        let mut file = encrypted.finish().map_err(|error| error.to_string())?;
        file.flush().map_err(|error| error.to_string())?;
        file.sync_all().map_err(|error| error.to_string())?;
    }
    fs::rename(&partial, &target).map_err(|error| error.to_string())?;
    let _ = fs::remove_dir_all(&work);
    prune(&folder);
    Ok(target)
}

fn append_bytes<W: Write>(
    archive: &mut tar::Builder<W>,
    name: &str,
    bytes: &[u8],
) -> Result<(), String> {
    let mut header = tar::Header::new_gnu();
    header.set_size(bytes.len() as u64);
    header.set_mode(0o600);
    header.set_cksum();
    archive
        .append_data(&mut header, name, bytes)
        .map_err(|error| error.to_string())
}

fn slug(name: &str) -> String {
    let slug: String = name
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() {
                c.to_ascii_lowercase()
            } else {
                '-'
            }
        })
        .collect();
    slug.trim_matches('-').to_owned()
}

/// Keeps the most recent backups only.
fn prune(folder: &Path) {
    let Ok(entries) = fs::read_dir(folder) else {
        return;
    };
    let mut files: Vec<PathBuf> = entries
        .filter_map(Result::ok)
        .map(|entry| entry.path())
        .filter(|path| path.extension().and_then(|ext| ext.to_str()) == Some(EXTENSION))
        .collect();
    files.sort();
    let excess = files.len().saturating_sub(KEEP);
    for old in files.into_iter().take(excess) {
        let _ = fs::remove_file(old);
    }
}

/// Opens a backup with its passphrase and unpacks it into `into`.
pub fn unpack(file: &Path, passphrase: &str, into: &Path) -> Result<ServerSettings, String> {
    let reader =
        BufReader::new(File::open(file).map_err(|error| format!("Fichier illisible : {error}"))?);
    let decryptor = age::Decryptor::new(reader)
        .map_err(|_| "Ce fichier n’est pas une sauvegarde Nimba.".to_owned())?;
    let identity = age::scrypt::Identity::new(SecretString::from(passphrase.to_owned()));
    let decrypted = decryptor
        .decrypt(std::iter::once(&identity as &dyn age::Identity))
        .map_err(|_| "Phrase de sauvegarde incorrecte.".to_owned())?;
    let mut archive = tar::Archive::new(flate2::read::GzDecoder::new(decrypted));
    let _ = fs::remove_dir_all(into);
    fs::create_dir_all(into).map_err(|error| error.to_string())?;
    archive
        .unpack(into)
        .map_err(|error| format!("Sauvegarde abîmée : {error}"))?;
    let mut json = String::new();
    File::open(into.join("server.json"))
        .and_then(|mut file| file.read_to_string(&mut json))
        .map_err(|_| "Sauvegarde incomplète.".to_owned())?;
    serde_json::from_str(&json).map_err(|_| "Sauvegarde incomplète.".to_owned())
}

/// Turns this laptop into the server from a backup file.
pub fn restore(
    programs: &Programs,
    data: &DataDir,
    file: &Path,
    passphrase: &str,
) -> Result<ServerSettings, String> {
    if data.is_initialized() {
        return Err(
            "Ce portable est déjà un serveur Nimba : la restauration remplacerait ses données."
                .into(),
        );
    }
    let work = data.root.with_file_name("server-restore");
    let settings = unpack(file, passphrase, &work)?;
    server::initialize(programs, data, &settings)?;

    let mut pg_restore = server::command(
        &programs.pg("pg_restore"),
        Some(&data.logs().join("restore.log")),
    )?;
    pg_restore
        .args([
            "-h",
            "127.0.0.1",
            "-p",
            &DB_PORT.to_string(),
            "-U",
            "nimba",
            "-d",
            "nimba",
            "--no-owner",
            "--clean",
            "--if-exists",
        ])
        .arg(work.join("nimba.dump"))
        .env("PGPASSWORD", &settings.db_password);
    let status = pg_restore.status().map_err(|error| error.to_string())?;
    if !status.success() {
        return Err(
            "La restauration de la base a échoué. Le détail est dans le dossier des journaux."
                .into(),
        );
    }
    for (from, to) in [
        (work.join("objects"), data.objects()),
        (work.join("schedules"), data.schedules()),
    ] {
        if from.is_dir() {
            copy_dir(&from, &to)?;
        }
    }
    let _ = fs::remove_dir_all(&work);
    Ok(settings)
}

fn copy_dir(from: &Path, to: &Path) -> Result<(), String> {
    fs::create_dir_all(to).map_err(|error| error.to_string())?;
    for entry in fs::read_dir(from).map_err(|error| error.to_string())? {
        let entry = entry.map_err(|error| error.to_string())?;
        let target = to.join(entry.file_name());
        if entry.path().is_dir() {
            copy_dir(&entry.path(), &target)?;
        } else {
            fs::copy(entry.path(), target).map_err(|error| error.to_string())?;
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::secure_link::Identity;

    fn http(port: u16, request: &str) -> String {
        use std::io::{Read, Write};
        let mut stream = std::net::TcpStream::connect(("127.0.0.1", port)).unwrap();
        stream.write_all(request.as_bytes()).unwrap();
        let mut answer = String::new();
        let _ = stream.read_to_string(&mut answer);
        answer
    }

    /// The whole server role on this machine: create, serve, back up, restore
    /// on a « second laptop ». Needs a bundle (NIMBA_SERVER_BUNDLE) and a
    /// non-root user, as PostgreSQL refuses to run as root.
    #[test]
    #[ignore]
    fn the_server_role_serves_backs_up_and_restores() {
        let programs = Programs::at(
            std::env::var("NIMBA_SERVER_BUNDLE")
                .expect("NIMBA_SERVER_BUNDLE")
                .into(),
        );
        let base = std::env::temp_dir().join(format!("nimba-smoke-{}", std::process::id()));
        let _ = fs::remove_dir_all(&base);
        let first = DataDir {
            root: base.join("laptop-a"),
        };
        let settings = ServerSettings {
            name: "DRI".into(),
            db_password: server::random_secret(),
            identity: Identity::generate("DRI").unwrap(),
        };
        server::initialize(&programs, &first, &settings).unwrap();
        let running = server::start(&programs, &first, &settings).unwrap();

        // The web app answers and proxies the API: create the first admin through it.
        let body =
            r#"{"fullName":"Admin DRI","email":"admin@dri.test","password":"Mot-de-passe-1"}"#;
        let created = http(
            server::WEB_PORT,
            &format!(
                "POST /api/v1/auth/bootstrap HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
                body.len()
            ),
        );
        assert!(created.starts_with("HTTP/1.1 20"), "{created}");
        fs::create_dir_all(first.objects().join("avatars")).unwrap();
        fs::write(first.objects().join("avatars").join("x"), b"image").unwrap();

        let key = base.join("usb-key");
        let file = write_backup(&programs, &first, &key, "une phrase de sauvegarde").unwrap();
        running.stop(&programs, &first);

        let second = DataDir {
            root: base.join("laptop-b"),
        };
        assert!(restore(&programs, &second, &file, "mauvaise phrase").is_err());
        let restored = restore(&programs, &second, &file, "une phrase de sauvegarde").unwrap();
        assert_eq!(
            restored.identity.fingerprint(),
            settings.identity.fingerprint()
        );
        assert_eq!(
            fs::read(second.objects().join("avatars").join("x")).unwrap(),
            b"image"
        );
        let running = server::start(&programs, &second, &restored).unwrap();

        // The admin created on laptop A exists on laptop B: bootstrap is closed.
        let state = http(
            server::WEB_PORT,
            "GET /api/v1/auth/bootstrap HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n",
        );
        assert!(state.contains("false"), "{state}");
        running.stop(&programs, &second);
        let _ = fs::remove_dir_all(&base);
    }

    #[test]
    fn a_backup_opens_with_its_passphrase_only() {
        let dir = std::env::temp_dir().join(format!("nimba-backup-test-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let settings = ServerSettings {
            name: "DRI".into(),
            db_password: "secret".into(),
            identity: Identity::generate("DRI").unwrap(),
        };
        let file = dir.join("test.nimba");
        {
            let out = File::create(&file).unwrap();
            let encrypted = age::Encryptor::with_user_passphrase(SecretString::from(
                "une phrase assez longue".to_owned(),
            ))
            .wrap_output(out)
            .unwrap();
            let mut archive = tar::Builder::new(flate2::write::GzEncoder::new(
                encrypted,
                flate2::Compression::fast(),
            ));
            append_bytes(
                &mut archive,
                "server.json",
                &serde_json::to_vec(&settings).unwrap(),
            )
            .unwrap();
            append_bytes(&mut archive, "nimba.dump", b"dump").unwrap();
            archive
                .into_inner()
                .unwrap()
                .finish()
                .unwrap()
                .finish()
                .unwrap();
        }
        let restored = unpack(&file, "une phrase assez longue", &dir.join("out")).unwrap();
        assert_eq!(restored.name, "DRI");
        assert_eq!(
            restored.identity.fingerprint(),
            settings.identity.fingerprint()
        );
        assert_eq!(
            fs::read(dir.join("out").join("nimba.dump")).unwrap(),
            b"dump"
        );
        assert!(unpack(&file, "mauvaise phrase", &dir.join("out2")).is_err());
        assert_eq!(slug("DRI Kaloum"), "dri-kaloum");
        let _ = fs::remove_dir_all(&dir);
    }
}
