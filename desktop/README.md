# Nimba desktop (Windows)

One MSI for Windows 10 and 11, installed on the DRI members' own laptops. One
laptop keeps the team's data (the **Serveur**); the others (the **Postes**)
open Nimba from it over a Wi-Fi or hotspot they share. Nothing goes through
the bank's network or any cloud, and the app updates itself in one click when
a laptop is online.

## Roles

On first start the app asks how this laptop is used:

- **« Ce portable garde les données (serveur) »**: the app creates a local
  PostgreSQL database and runs the database, the API and the web app on
  `127.0.0.1` only (ports 54329, 18080, 13000). Other laptops reach them
  through one encrypted gateway on port 8443. The server starts with Windows
  (in the background) and keeps running when its window is closed; the tray
  icon reopens it. Data lives in `%LOCALAPPDATA%\com.nimba.desktop\server`. While it serves, the app keeps
  Windows from going to sleep (closing the lid still follows Windows' power
  settings).
- **« Me connecter au serveur de ma direction »**: the app lists the servers
  it finds on the Wi-Fi (mDNS, `_nimba._tcp`), or takes an address typed by
  hand when the hotspot hides them. The user checks that the code shown
  (`ABCD-1234`) is the one in « Connexion des postes et sauvegardes » on the
  server, then Nimba opens through a local tunnel on `127.0.0.1:47800`.
- **« Restaurer une sauvegarde et devenir serveur »**: see Backups.

Changing role later: menu Nimba › « Changer de serveur… » (a Poste only; a
server keeps its role so its data is never left behind by mistake).

## Security

- **Between laptops**: TLS 1.3 with a certificate created on the server at
  setup. A Poste trusts only that certificate's fingerprint, confirmed by the
  pairing code, so a laptop pretending to be the server on the same Wi-Fi is
  refused. If the server's address changes (new hotspot, DHCP), the Poste finds
  it again by its fingerprint.
- **On the server's disk**: the database is not encrypted by Nimba. Turn on
  Windows device encryption or BitLocker on the server laptop (Paramètres ›
  Confidentialité et sécurité › Chiffrement de l’appareil).
- **Backups**: encrypted with a passphrase (age, scrypt) chosen when the
  server is created, at least 10 characters, kept in the Windows credential
  manager. Without the passphrase a backup cannot be read, so write it down
  somewhere safe.
- **Firewall**: on the first start of the server, Windows asks whether to let
  Nimba accept connections. Allow it on private networks, otherwise the Postes
  cannot connect.

## Backups

When a USB key or other removable drive is plugged into the server, the app
writes at most one backup a day to `<drive>\NimbaSauvegardes\` (database dump,
documents, schedules and the server's certificate, in one encrypted `.nimba`
file) and keeps the last 14. « Sauvegarder maintenant » forces one. The live
database is never on the key.

If the server laptop is lost or broken, install Nimba on another DRI laptop,
choose « Restaurer une sauvegarde et devenir serveur », pick the newest
`.nimba` file and type the passphrase. The new server keeps the same
certificate, so the Postes find it again without a new pairing.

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
   - variable `NIMBA_LICENCE_PUBLIC_KEY`: the content of
     `nimba-licence-public.key` (see `docs/licence.md` in nimba_app). A release
     refuses to build without it, since the server would then check no licence;
   - variable `NIMBA_UPDATE_URL` (optional): where installed apps look for
     updates, see below;
   - variables `PG_WINDOWS_ZIP_URL` and `PG_WINDOWS_SHA256` (optional): the
     PostgreSQL Windows binaries to bundle and their checksum (the workflow
     logs the checksum of what it downloaded);
   - variable `NIMBA_SERVER_URL` (optional, later): a fixed Nimba address for
     the day Nimba runs on a bank server; the app then opens it directly.

## Publishing a version

One version covers the API, the web app and the Windows app. Tag nimba_app
first (its Release workflow publishes the API, see its `docs/release.md`), then
push the same tag here, or run the « Desktop app » workflow by hand with a
version (and, optionally, another nimba_app branch to bundle):

```bash
git tag v1.0.0
git push origin v1.0.0
```

The release opens with a short guide in French, followed by the notes GitHub
generates from the merged pull requests.

The workflow builds the API from nimba_app at that tag, the web app in standalone mode and
a trimmed Java runtime (`scripts/jre-modules.txt`), takes PostgreSQL and Node,
assembles them with `scripts/bundle-server.sh` and builds the MSI on Windows.
It signs the update and publishes a GitHub release with the `.msi` and
`latest.json`. Before an update installs, the app stops the local database,
API and web app.

## Where updates are published

By default the feed is this repository's latest GitHub release, which is
public. The MSI carries no client data and no address; set `NIMBA_UPDATE_URL`
to host the feed elsewhere.

## Installing on a laptop

Run the `.msi`. It installs per machine, adds Nimba to the Start menu and
installs Microsoft Edge WebView2 if the laptop lacks it. Without a
code-signing certificate, Windows SmartScreen shows « Windows a protégé votre
ordinateur » on first install: click « Informations complémentaires » ›
« Exécuter quand même ». A code-signing certificate removes the warning.

## Moving to a bank server later

The same API and web app run in Docker (see the repositories' compose files).
Once Nimba runs on a server the laptops can reach, restore the latest backup's
database there with `pg_restore`, set `NIMBA_SERVER_URL` and publish a
version: every laptop then opens that server.

## Developing

Needs Rust (stable) and Node 22; on Linux also the WebKitGTK libraries listed
in `.github/workflows/desktop.yml`.

```bash
cd desktop && npm ci && npm run dev
cd src-tauri && cargo fmt --check && cargo clippy --all-targets -- -D warnings && cargo test
```

`NIMBA_SERVER_BUNDLE=/path/to/bundle` points the server role at a local
bundle laid out like `src-tauri/server/` (`pgsql/bin`, `jre/bin/java`,
`api/nimba-app.jar`, `node/node`, `web/server.js`). With such a bundle,
`cargo test -- --ignored` runs the end-to-end test: create a server, sign in
through the web app, back up, restore on a second data folder.

Layout: `src-tauri/src/` holds `config` (the role), `server` (local
programs), `secure_link` (TLS gateway and tunnel), `discovery` (mDNS),
`backup` and `updates`; `ui/` the bundled setup pages; `src-tauri/icons/`
generated from `public/logo.svg`.
