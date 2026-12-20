import { test } from "@playwright/test";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { aide } from "../support/aide";

/**
 * Captures, for the help, of the Windows app's own pages (role choice, server
 * creation, restore, pairing, server status). They are plain HTML in
 * desktop/ui: opened from disk with a stand-in for the desktop app's commands,
 * fed with example values, so no Windows machine is needed.
 */
const PAGE = pathToFileURL(path.join(__dirname, "..", "..", "desktop", "ui", "index.html")).href;

test.describe("Aide · application Windows", () => {
  test.use({ viewport: { width: 1100, height: 760 } });

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const server = {
        name: "DRI",
        code: "K7QF-2931",
        addresses: ["192.168.43.12:8443"],
        backup: { lastAt: Date.UTC(2026, 11, 20, 18, 0) / 1000, lastError: null },
        keyPlugged: true,
      };
      const answers: Record<string, unknown> = {
        app_state: { version: "1.0.0", role: { role: "poste", name: "DRI" }, server },
        discover: [{ name: "DRI", fingerprint: "exemple", addresses: server.addresses, code: server.code }],
      };
      (window as unknown as { __TAURI__: unknown }).__TAURI__ = {
        core: { invoke: (command: string) => Promise.resolve(answers[command] ?? null) },
        dialog: { open: () => Promise.resolve("E:\\NimbaSauvegardes\\nimba-dri-20261220-1800.nimba") },
      };
    });
  });

  test("choix du rôle, serveur, restauration, appairage et état du serveur", async ({ page }) => {
    await page.goto(`${PAGE}?view=choose`);
    await aide(
      page,
      "windows-choix-du-role",
      { target: page.getByRole("button", { name: /Me connecter au serveur/ }), label: "A" },
      { target: page.getByRole("button", { name: /Ce portable garde les données/ }), label: "B" },
      { target: page.getByRole("button", { name: /Restaurer une sauvegarde/ }), label: "C" },
    );

    await page.goto(`${PAGE}?view=server-create`);
    await page.getByLabel("Nom du serveur").fill("DRI");
    await page.locator("#passphrase").fill("exemple-de-phrase-secrete");
    await page.locator("#passphrase-2").fill("exemple-de-phrase-secrete");
    await aide(
      page,
      "windows-creer-le-serveur",
      page.getByLabel("Nom du serveur"),
      page.locator("#passphrase"),
      page.locator("#passphrase-2"),
      page.getByRole("button", { name: "Créer le serveur" }),
    );

    await page.goto(`${PAGE}?view=server-info`);
    const code = page.locator('section[data-view="server-info"] [data-code]');
    await code.filter({ hasText: "K7QF-2931" }).waitFor();
    await aide(page, "windows-etat-du-serveur", code, page.getByRole("button", { name: "Sauvegarder maintenant" }));

    await page.goto(`${PAGE}?view=pair`);
    await page.getByRole("button", { name: "Choisir" }).waitFor();
    await aide(
      page,
      "windows-trouver-le-serveur",
      page.getByRole("button", { name: "Choisir" }),
      page.getByLabel(/Ou l’adresse affichée/),
    );
    await page.getByRole("button", { name: "Choisir" }).click();
    await aide(
      page,
      "windows-verifier-le-code",
      page.locator('section[data-view="confirm-pair"] [data-code]'),
      page.getByRole("button", { name: "Le code est le même" }),
    );

    await page.goto(`${PAGE}?view=server-restore`);
    await page.getByRole("button", { name: "Choisir…" }).click();
    await page.locator("#restore-passphrase").fill("exemple-de-phrase-secrete");
    await aide(
      page,
      "windows-restaurer",
      page.getByRole("button", { name: "Choisir…" }),
      page.locator("#restore-passphrase"),
      page.getByRole("button", { name: "Restaurer et devenir serveur" }),
    );
  });
});
