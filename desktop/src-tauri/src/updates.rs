//! One-click updates from the published releases.
//!
//! At start-up (and from the menu) the app asks the release feed whether a newer
//! version exists. If one does, the user sees one question; « Installer »
//! downloads the signed installer, runs it and restarts Nimba. Nothing installs
//! without that click, and an update whose signature does not match the key
//! built into the app is refused.

use tauri::{AppHandle, Runtime};
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};
use tauri_plugin_updater::UpdaterExt;

pub async fn check<R: Runtime>(app: AppHandle<R>, asked: bool) {
    if let Err(error) = run(&app, asked).await {
        // A start-up check stays silent (no network, feed not published yet);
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
    update
        .download_and_install(|_, _| {}, || {})
        .await
        .map_err(|error| error.to_string())?;
    app.restart();
}
