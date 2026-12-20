//! One-click updates from the published releases.
//!
//! At start-up, then every six hours while the app runs, Nimba asks the release
//! feed whether a newer version exists (a laptop without Internet simply skips
//! the check). If one does, the user sees one question; « Installer » downloads
//! the signed installer, stops the server's programs if this laptop is the
//! server, installs and restarts Nimba. Nothing installs without that click, and
//! an installer whose signature does not match the key built into the app is
//! refused.

use std::time::Duration;
use tauri::{AppHandle, Runtime};
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};
use tauri_plugin_updater::UpdaterExt;

const EVERY: Duration = Duration::from_secs(6 * 60 * 60);

pub fn watch<R: Runtime>(app: AppHandle<R>) {
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(Duration::from_secs(20)).await;
        loop {
            check(app.clone(), false).await;
            tokio::time::sleep(EVERY).await;
        }
    });
}

pub async fn check<R: Runtime>(app: AppHandle<R>, asked: bool) {
    if let Err(error) = run(&app, asked).await {
        // A background check stays silent (no Internet, nothing published yet);
        // a check the user asked for says why it failed.
        if asked {
            app.dialog()
                .message(format!(
                    "La recherche de mise à jour n’a pas abouti.\n\n{error}"
                ))
                .title("Mise à jour de Nimba")
                .kind(MessageDialogKind::Warning)
                .blocking_show();
        }
    }
}

async fn run<R: Runtime>(app: &AppHandle<R>, asked: bool) -> Result<(), String> {
    let updater = app.updater().map_err(|error| error.to_string())?;
    let Some(update) = updater.check().await.map_err(|error| error.to_string())? else {
        if asked {
            app.dialog()
                .message(format!(
                    "Nimba est à jour (version {}).",
                    app.package_info().version
                ))
                .title("Mise à jour de Nimba")
                .blocking_show();
        }
        return Ok(());
    };

    let install = app
        .dialog()
        .message(format!(
            "La version {} de Nimba est disponible (vous avez la {}).\n\nL’installer maintenant ? Nimba redémarrera ensuite.",
            update.version, update.current_version
        ))
        .title("Mise à jour de Nimba")
        .kind(MessageDialogKind::Info)
        .buttons(MessageDialogButtons::OkCancelCustom("Installer".into(), "Plus tard".into()))
        .blocking_show();
    if !install {
        return Ok(());
    }
    let bytes = update
        .download(|_, _| {}, || {})
        .await
        .map_err(|error| error.to_string())?;
    crate::stop_everything(app);
    update.install(bytes).map_err(|error| error.to_string())?;
    app.restart();
}
