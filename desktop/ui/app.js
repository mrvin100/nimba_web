// The bundled pages of the desktop app: role choice, server creation and
// restore, pairing a poste, server status. Nimba itself is served by the server.
const { invoke } = window.__TAURI__.core;
const params = new URLSearchParams(window.location.search);

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

let pending = null; // the server chosen for pairing: { name, fingerprint, address, code }
let backupFile = null;

function show(view, message) {
  $$("section").forEach((section) => section.classList.toggle("active", section.dataset.view === view));
  const section = $(`section[data-view="${view}"]`);
  if (!section) return;
  $$("[data-message]", section).forEach((node) => (node.textContent = message ?? node.textContent));
  $$("[data-error]", section).forEach((node) => (node.hidden = true));
  if (view === "pair") discover();
  if (view === "server-info") refreshServer();
  if (view === "about-connection") refreshConnection();
}

function fail(section, error) {
  const node = $("[data-error]", section);
  if (!node) return;
  node.textContent = String(error);
  node.hidden = false;
}

function busy(button, on) {
  if (button) button.disabled = on;
}

function formatDate(seconds) {
  return new Date(seconds * 1000).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" });
}

async function refreshServer() {
  const section = $('section[data-view="server-info"]');
  const state = await invoke("app_state");
  const server = state.server;
  if (!server) return;
  $("[data-server-name]", section).textContent = `Serveur ${server.name}`;
  $("[data-code]", section).textContent = server.code;
  $("[data-addresses]", section).textContent = server.addresses.join(", ") || "—";
  const backup = server.backup;
  let text = backup.lastAt ? `Dernière sauvegarde le ${formatDate(backup.lastAt)}.` : "Aucune sauvegarde pour l’instant.";
  text += server.keyPlugged ? " Une clé USB est branchée." : " Branchez une clé USB : la sauvegarde du jour se fait toute seule.";
  if (backup.lastError) text += ` Dernier échec : ${backup.lastError}`;
  $("[data-backup-status]", section).textContent = text;
}

async function refreshConnection() {
  const state = await invoke("app_state");
  const node = $("[data-connection]");
  if (state.role.role === "poste") node.textContent = `Ce portable travaille sur le serveur « ${state.role.name} ».`;
  else if (state.role.role === "remote") node.textContent = `Ce portable travaille sur ${state.role.url}.`;
  else node.textContent = "Ce portable n’est relié à aucun serveur.";
}

async function discover() {
  const section = $('section[data-view="pair"]');
  const list = $("[data-servers]", section);
  const searching = $("[data-searching]", section);
  list.innerHTML = "";
  searching.textContent = "Recherche en cours…";
  searching.hidden = false;
  try {
    const servers = await invoke("discover");
    if (servers.length === 0) {
      searching.textContent = "Aucun serveur trouvé. Vérifiez que le portable serveur a Nimba ouvert et qu’il est sur le même Wi-Fi, ou saisissez son adresse.";
      return;
    }
    searching.hidden = true;
    for (const server of servers) {
      const item = document.createElement("li");
      const label = document.createElement("span");
      label.textContent = `${server.name} — code ${server.code}`;
      const button = document.createElement("button");
      button.textContent = "Choisir";
      button.addEventListener("click", () => {
        pending = { name: server.name, fingerprint: server.fingerprint, address: server.addresses[0], code: server.code };
        confirmPair();
      });
      item.append(label, button);
      list.append(item);
    }
  } catch (error) {
    searching.textContent = String(error);
  }
}

function confirmPair() {
  show("confirm-pair");
  $('section[data-view="confirm-pair"] [data-code]').textContent = pending.code;
}

const actions = {
  retry: () => invoke("retry"),
  "open-logs": () => invoke("open_logs"),
  discover: () => discover(),
  "back-to-nimba": () => invoke("retry"),
  "pick-backup": async () => {
    const file = await window.__TAURI__.dialog.open({
      multiple: false,
      directory: false,
      filters: [{ name: "Sauvegarde Nimba", extensions: ["nimba"] }],
    });
    if (file) {
      backupFile = file;
      $('section[data-view="server-restore"] [data-file]').textContent = file;
    }
  },
  "confirm-pair": async (button) => {
    const section = button.closest("section");
    busy(button, true);
    try {
      await invoke("pair", pending);
    } catch (error) {
      fail(section, error);
    } finally {
      busy(button, false);
    }
  },
  "backup-now": async (button) => {
    const section = button.closest("section");
    busy(button, true);
    try {
      const file = await invoke("backup_now");
      await refreshServer();
      $("[data-backup-status]", section).textContent += ` Écrite dans ${file}.`;
    } catch (error) {
      fail(section, error);
    } finally {
      busy(button, false);
    }
  },
  "change-role": async (button) => {
    try {
      await invoke("change_role");
    } catch (error) {
      fail(button.closest("section"), error);
    }
  },
};

const forms = {
  "server-create": async (data, section) => {
    if (data.get("passphrase") !== data.get("passphrase2")) throw "Les deux phrases ne sont pas identiques.";
    show("starting", "Création du serveur : la première fois prend une à deux minutes…");
    try {
      await invoke("create_server", { name: data.get("name"), passphrase: data.get("passphrase") });
    } catch (error) {
      show("server-create");
      fail(section, error);
    }
  },
  "server-restore": async (data, section) => {
    if (!backupFile) throw "Choisissez le fichier de sauvegarde.";
    show("starting", "Restauration de la sauvegarde…");
    try {
      await invoke("restore_server", { file: backupFile, passphrase: data.get("passphrase") });
    } catch (error) {
      show("server-restore");
      fail(section, error);
    }
  },
  probe: async (data) => {
    const found = await invoke("probe", { address: data.get("address") });
    pending = { name: found.address, fingerprint: found.fingerprint, address: found.address, code: found.code };
    confirmPair();
  },
  remote: async (data) => {
    await invoke("choose_remote", { url: data.get("url") });
  },
};

document.addEventListener("click", (event) => {
  const goto = event.target.closest("[data-goto]");
  if (goto) {
    event.preventDefault();
    show(goto.dataset.goto);
    return;
  }
  const action = event.target.closest("[data-action]");
  if (action && actions[action.dataset.action]) {
    event.preventDefault();
    Promise.resolve(actions[action.dataset.action](action)).catch((error) => fail(action.closest("section"), error));
  }
});

document.addEventListener("submit", async (event) => {
  const form = event.target.closest("[data-form]");
  if (!form) return;
  event.preventDefault();
  const section = form.closest("section");
  const submit = $('button[type="submit"]', form);
  busy(submit, true);
  try {
    await forms[form.dataset.form](new FormData(form), section);
  } catch (error) {
    fail(section, error);
  } finally {
    busy(submit, false);
  }
});

invoke("app_state")
  .then((state) => ($("[data-version]").textContent = `Version ${state.version}`))
  .catch(() => {});
show(params.get("view") ?? "starting", params.get("message") ?? undefined);
