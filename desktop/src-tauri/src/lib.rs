//! Nimba for Windows: a desktop window on the bank's Nimba server.
//!
//! The app holds no data of its own. It opens the Nimba server the bank runs
//! (the same pages and session as in a browser), keeps the user on that server,
//! sends any other link to the system browser, and updates itself from the
//! published releases when a new version is out.

mod settings;
mod updates;

use tauri::menu::{Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::{AppHandle, Manager, Runtime, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_opener::OpenerExt;
use url::Url;

const MAIN_WINDOW: &str = "main";

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_process::init())
        .invoke_handler(tauri::generate_handler![
            settings::server_url,
            settings::save_server_url
        ])
        .menu(build_menu)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "change-server" => show_setup_page(app),
            "check-update" => {
                let app = app.clone();
                tauri::async_runtime::spawn(async move { updates::check(app, true).await });
            }
            "reload" => {
                if let Some(window) = app.get_webview_window(MAIN_WINDOW) {
                    let _ = window.eval("window.location.reload()");
                }
            }
            _ => {}
        })
        .setup(|app| {
            let start = match settings::load(app.handle()) {
                Some(server) => WebviewUrl::External(server),
                None => WebviewUrl::App("index.html".into()),
            };
            let handle = app.handle().clone();
            WebviewWindowBuilder::new(app, MAIN_WINDOW, start)
                .title("Nimba")
                .inner_size(1360.0, 860.0)
                .min_inner_size(1024.0, 700.0)
                .maximized(true)
                .on_navigation(move |url| keep_on_server(&handle, url))
                .build()?;

            // Look for a newer version in the background, without delaying the window.
            let app = app.handle().clone();
            tauri::async_runtime::spawn(async move { updates::check(app, false).await });
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Nimba could not start");
}

/// The menu bar: change the server, look for an update, reload, quit.
fn build_menu<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<Menu<R>> {
    let nimba = Submenu::with_items(
        app,
        "Nimba",
        true,
        &[
            &MenuItem::with_id(app, "reload", "Recharger la page", true, Some("F5"))?,
            &MenuItem::with_id(
                app,
                "change-server",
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
            &PredefinedMenuItem::quit(app, Some("Quitter"))?,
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

/// Opens the bundled page where the server address is set.
pub(crate) fn show_setup_page<R: Runtime>(app: &AppHandle<R>) {
    if let Some(window) = app.get_webview_window(MAIN_WINDOW) {
        if let Ok(url) = Url::parse(&format!("{}index.html", local_origin())) {
            let _ = window.navigate(url);
        }
    }
}

/// Where the bundled pages are served from, which differs on Windows.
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

/// Keeps the window on the Nimba server and the bundled pages; any other
/// link (a document hosted elsewhere, a help page) opens in the system browser.
fn keep_on_server<R: Runtime>(app: &AppHandle<R>, url: &Url) -> bool {
    if is_local(url) || matches!(url.scheme(), "about" | "data" | "blob") {
        return true;
    }
    let same_server = settings::load(app).is_some_and(|server| server.origin() == url.origin());
    if !same_server && matches!(url.scheme(), "http" | "https" | "mailto") {
        let _ = app.opener().open_url(url.as_str(), None::<&str>);
    }
    same_server
}

/// Whether a command call comes from a bundled page, never from a server page.
pub(crate) fn from_bundled_page<R: Runtime>(webview: &tauri::Webview<R>) -> bool {
    webview.url().map(|url| is_local(&url)).unwrap_or(false)
}
