# Nimba desktop (Windows)

A Windows app for the DRI and the other directions: it opens Nimba on the
bank's own server in its own window, with an icon in the Start menu, and
updates itself in one click when a new version is published.

It is a thin client: the data, the session and every rule stay on the Nimba
server, exactly as in a browser. Nothing is stored on the workstation except
the server's address and the usual browser cookies of the session.

## What the user sees

- **First start**: a page asks for the address of the bank's Nimba server
  (`https://nimba.banque.local`, for example) unless the build already carries
  one. It is saved in `%APPDATA%\com.nimba.desktop\server.json`.
- **Every start**: Nimba opens maximised on that server. Links to other sites
  open in the default browser; the window stays on Nimba.
- **Menu Nimba**: reload (F5), change the server, look for an update, quit.
- **Updates**: at start-up the app checks the release feed. When a newer
  version exists it asks once, « Installer » / « Plus tard ». « Installer »
  downloads the signed installer, runs it without questions and restarts Nimba.
  An installer whose signature does not match the key built into the app is
  refused.

## One-time setup (repository owner)

1. Create the update signing key on any computer with Node:

   ```bash
   cd desktop && npm ci
   npx tauri signer generate -w nimba-desktop.key
   ```

   Keep `nimba-desktop.key` (the private key) and its password somewhere safe:
   losing it means installed apps can no longer accept updates.

2. In the GitHub repository settings, under Secrets and variables › Actions:
   - secret `TAURI_SIGNING_PRIVATE_KEY`: the content of `nimba-desktop.key`;
   - secret `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`: its password (if any);
   - variable `TAURI_UPDATER_PUBKEY`: the content of `nimba-desktop.key.pub`;
   - variable `NIMBA_SERVER_URL` (optional): the bank's Nimba address, built in
     as the default so users never see the setup page;
   - variable `NIMBA_UPDATE_URL` (optional): where installed apps look for
     updates, see « Where updates are published » below.

## Publishing a version

Push a tag, or run the « Desktop app » workflow by hand with a version:

```bash
git tag desktop-v1.0.1
git push origin desktop-v1.0.1
```

The workflow builds the MSI on Windows, signs the update, and publishes a
GitHub release with the `.msi` and `latest.json`. Installed apps offer the new
version at their next start (or from Nimba › Rechercher une mise à jour).

## Where updates are published

By default the feed is this repository's latest GitHub release. This
repository is public, so the release (and the server address built into it,
if `NIMBA_SERVER_URL` is set) is public too. For a bank, prefer one of:

- leave `NIMBA_SERVER_URL` empty (users type the address once), or
- host `latest.json` and the `.msi` on an internal web server and set
  `NIMBA_UPDATE_URL` to the internal `latest.json` address.

## Installing on a workstation

Run the `.msi`. It installs per machine, adds Nimba to the Start menu and
installs Microsoft Edge WebView2 if the workstation lacks it (Windows 10 and
11 usually have it). Without a code-signing certificate, Windows SmartScreen
shows « Windows a protégé votre ordinateur » on first install: click
« Informations complémentaires » › « Exécuter quand même », or have IT deploy
the MSI (GPO, Intune, SCCM), which does not show it. A code-signing
certificate removes the warning for everyone.

## Developing

Needs Rust (stable) and Node 22; on Linux also the WebKitGTK libraries listed
in `.github/workflows/desktop.yml`.

```bash
cd desktop
npm ci
NIMBA_SERVER_URL=http://localhost:3000 npm run dev   # opens the local web app
cd src-tauri && cargo fmt --check && cargo clippy --all-targets -- -D warnings && cargo test
```

Layout: `src-tauri/` is the Rust app (window, server address, menu, updates),
`ui/` the bundled setup page, `src-tauri/icons/` generated from
`public/logo.svg` with `npx tauri icon ui/logo.svg -o src-tauri/icons`.
