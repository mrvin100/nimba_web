//! What this laptop is in the direction's setup, kept in `nimba.json` in the
//! user's settings folder.
//!
//! - `Server`: this laptop holds the data (database, files) and serves the others.
//! - `Poste`: this laptop works on the server of a colleague, found on the shared
//!   Wi-Fi and recognised by the fingerprint of its certificate.
//! - `Remote`: a server at a fixed address (the bank's own server, later).

use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use tauri::{AppHandle, Manager, Runtime};

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase", tag = "role")]
pub enum Role {
    #[default]
    Unset,
    Server,
    Poste {
        /// The server's name, as it announces itself on the network.
        name: String,
        /// SHA-256 of the server's certificate: the only server this laptop talks to.
        fingerprint: String,
        /// Last address the server answered at, tried first next time.
        last_address: Option<String>,
    },
    Remote {
        url: String,
    },
}

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Config {
    #[serde(flatten)]
    pub role: Role,
}

fn file<R: Runtime>(app: &AppHandle<R>) -> Option<PathBuf> {
    app.path()
        .app_config_dir()
        .ok()
        .map(|dir| dir.join("nimba.json"))
}

pub fn load<R: Runtime>(app: &AppHandle<R>) -> Config {
    let saved = file(app)
        .and_then(|path| fs::read_to_string(path).ok())
        .and_then(|json| serde_json::from_str::<Config>(&json).ok());
    if let Some(config) = saved {
        return config;
    }
    // A build made for one bank can carry its server's address.
    match option_env!("NIMBA_SERVER_URL") {
        Some(url) if !url.trim().is_empty() => Config {
            role: Role::Remote {
                url: url.trim().to_owned(),
            },
        },
        _ => Config::default(),
    }
}

pub fn save<R: Runtime>(app: &AppHandle<R>, config: &Config) -> Result<(), String> {
    let path = file(app).ok_or("Dossier des paramètres introuvable.")?;
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(|error| format!("Enregistrement impossible : {error}"))?;
    }
    let json = serde_json::to_string_pretty(config).map_err(|error| error.to_string())?;
    fs::write(path, json).map_err(|error| format!("Enregistrement impossible : {error}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn roles_round_trip_through_json() {
        let config = Config {
            role: Role::Poste {
                name: "DRI".into(),
                fingerprint: "ab".into(),
                last_address: Some("192.168.1.10:8443".into()),
            },
        };
        let json = serde_json::to_string(&config).unwrap();
        assert!(json.contains("\"role\":\"poste\""));
        let back: Config = serde_json::from_str(&json).unwrap();
        assert_eq!(back.role, config.role);
        assert_eq!(
            serde_json::from_str::<Config>("{\"role\":\"unset\"}")
                .unwrap()
                .role,
            Role::Unset
        );
    }
}
