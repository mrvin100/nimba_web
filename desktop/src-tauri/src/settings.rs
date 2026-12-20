//! The address of the bank's Nimba server, kept in the user's settings folder.
//!
//! A build can carry a default (the NIMBA_SERVER_URL variable at build time) so
//! a bank installs the app already pointing at its server; the user can still
//! change it from the menu, which is saved in `server.json`.

use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use tauri::{AppHandle, Manager, Runtime, Webview};
use url::Url;

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Saved {
    server_url: String,
}

fn file<R: Runtime>(app: &AppHandle<R>) -> Option<PathBuf> {
    app.path()
        .app_config_dir()
        .ok()
        .map(|dir| dir.join("server.json"))
}

/// The server to open: the user's saved choice, else the build's default.
pub fn load<R: Runtime>(app: &AppHandle<R>) -> Option<Url> {
    let saved = file(app)
        .and_then(|path| fs::read_to_string(path).ok())
        .and_then(|json| serde_json::from_str::<Saved>(&json).ok())
        .map(|saved| saved.server_url);
    saved
        .or_else(|| option_env!("NIMBA_SERVER_URL").map(str::to_owned))
        .and_then(|value| parse(&value).ok())
}

/// Accepts only an http(s) address, without credentials, as the server's root.
fn parse(value: &str) -> Result<Url, String> {
    let trimmed = value.trim();
    let mut url = Url::parse(trimmed).map_err(|_| {
        "Adresse invalide : saisissez par exemple https://nimba.banque.local".to_owned()
    })?;
    if !matches!(url.scheme(), "http" | "https") || url.host_str().is_none() {
        return Err(
            "L’adresse doit commencer par https:// (ou http:// sur le réseau interne).".to_owned(),
        );
    }
    if !url.username().is_empty() || url.password().is_some() {
        return Err("L’adresse ne doit pas contenir d’identifiant ni de mot de passe.".to_owned());
    }
    url.set_query(None);
    url.set_fragment(None);
    Ok(url)
}

/// The saved server address, for the setup page.
#[tauri::command]
pub fn server_url<R: Runtime>(
    app: AppHandle<R>,
    webview: Webview<R>,
) -> Result<Option<String>, String> {
    if !crate::from_bundled_page(&webview) {
        return Err("Non autorisé".to_owned());
    }
    Ok(load(&app).map(|url| url.to_string()))
}

/// Saves the server address from the setup page, then opens it.
#[tauri::command]
pub fn save_server_url<R: Runtime>(
    app: AppHandle<R>,
    webview: Webview<R>,
    url: String,
) -> Result<(), String> {
    if !crate::from_bundled_page(&webview) {
        return Err("Non autorisé".to_owned());
    }
    let server = parse(&url)?;
    let path = file(&app).ok_or("Dossier des paramètres introuvable.")?;
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(|error| format!("Enregistrement impossible : {error}"))?;
    }
    let json = serde_json::to_string_pretty(&Saved {
        server_url: server.to_string(),
    })
    .map_err(|error| error.to_string())?;
    fs::write(&path, json).map_err(|error| format!("Enregistrement impossible : {error}"))?;
    if let Some(window) = app.get_webview_window(crate::MAIN_WINDOW) {
        window.navigate(server).map_err(|error| error.to_string())?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::parse;

    #[test]
    fn keeps_the_server_root_and_rejects_other_schemes() {
        assert_eq!(
            parse(" https://nimba.banque.local/dossiers?x=1#a ")
                .unwrap()
                .as_str(),
            "https://nimba.banque.local/dossiers"
        );
        assert!(parse("ftp://nimba").is_err());
        assert!(parse("nimba.banque.local").is_err());
        assert!(parse("https://user:pass@nimba.banque.local").is_err());
    }
}
