import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { ensureAdmin, invitationLink } from "../support/api";
import { ACTORS, ADMIN, PASSWORD } from "../support/env";
import { aide } from "../support/aide";
import { shot } from "../support/shots";
import { appears, login } from "../support/ui";

/**
 * Administrateur : initialise la plateforme, règle l'identité de la banque (nom,
 * expéditeur, logo Afriland), crée un compte par acteur, puis chaque acteur active
 * son compte depuis le lien reçu par e-mail.
 */
test.describe("Administrateur", () => {
  test("initialise la plateforme", async ({ page }, testInfo) => {
    await page.goto("/bootstrap");
    const form = page.getByText("Créez le premier administrateur de la plateforme.");
    const done = page.getByText("Initialisation déjà effectuée");
    await appears(form.or(done));
    if (await form.isVisible()) {
      await page.getByLabel("Nom complet").fill(ADMIN.fullName);
      await page.getByLabel("Adresse e-mail").fill(ADMIN.email);
      await page.getByRole("textbox", { name: "Mot de passe", exact: true }).fill(ADMIN.password);
      await shot(page, testInfo, "admin", "initialisation");
      await aide(
        page,
        "admin-initialisation",
        page.getByLabel("Nom complet"),
        page.getByLabel("Adresse e-mail"),
        page.getByRole("textbox", { name: "Mot de passe", exact: true }),
        page.getByRole("button", { name: "Créer l'administrateur" }),
      );
      await page.getByRole("button", { name: "Créer l'administrateur" }).click();
      await expect(page).not.toHaveURL(/\/bootstrap$/);
    } else {
      await ensureAdmin();
      await shot(page, testInfo, "admin", "initialisation-deja-faite");
    }
  });

  test("se connecte et voit le tableau de bord", async ({ page }, testInfo) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/admin");
    await shot(page, testInfo, "admin", "tableau-de-bord");
    await aide(page, "admin-tableau-de-bord", page.getByRole("link", { name: "Utilisateurs" }), page.getByRole("link", { name: "Aide" }));
    await page.goto("/admin/audit");
    await aide(page, "admin-audit");
  });

  test("règle l'identité de la banque et le logo", async ({ page }, testInfo) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/admin/organization");
    await page.getByLabel("Nom de l'organisation").fill("Afriland First Bank Guinée");
    await page.getByLabel("Nom de l'expéditeur").fill("Nimba · Afriland First Bank");
    await page.getByLabel("Adresse e-mail expéditeur").fill("no-reply@afrilandfirstbank.test");
    const save = page.getByRole("button", { name: "Enregistrer" });
    if (await save.isEnabled()) await save.click();
    await page.locator('input[type="file"]').setInputFiles(path.join(__dirname, "..", "fixtures", "afriland-logo.png"));
    await expect(page.getByRole("img", { name: /^Logo / })).toBeVisible();
    await shot(page, testInfo, "admin", "organisation-et-logo");
    await aide(page, "admin-organisation", page.getByRole("img", { name: /^Logo / }), page.getByLabel("Nom de l'organisation"), page.getByRole("button", { name: "Enregistrer" }));
    await page.getByRole("button", { name: "Ajouter un signataire" }).scrollIntoViewIfNeeded();
    await aide(page, "admin-signataires", page.getByRole("button", { name: "Ajouter un signataire" }));
  });

  test("installe la licence de l'établissement", async ({ page }, testInfo) => {
    const licenceFile = process.env.E2E_LICENCE_FILE;
    test.skip(!licenceFile, "Pas de licence de test pour ce backend (E2E_LICENCE_FILE)");
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/admin/licence");
    const mode = page.getByTestId("licence-mode");
    await appears(mode);
    if ((await mode.textContent()) !== "Active") {
      await expect(page.getByTestId("licence-banner")).toBeVisible();
      await shot(page, testInfo, "admin", "licence-periode-essai");
      await aide(
        page,
        "admin-licence-essai",
        page.getByTestId("licence-banner"),
        page.getByRole("button", { name: "Choisir le fichier" }),
        page.getByRole("button", { name: "Installer", exact: true }),
      );
      await page.getByTestId("licence-file").setInputFiles(licenceFile!);
      await expect(page.getByLabel("Installer une licence")).toHaveValue(readFileSync(licenceFile!, "utf8").trim());
      await page.getByRole("button", { name: "Installer", exact: true }).click();
      await expect(mode).toHaveText("Active");
    }
    await expect(page.getByText("Afriland First Bank Guinée")).toBeVisible();
    await expect(page.getByTestId("licence-banner")).toBeHidden();
    await shot(page, testInfo, "admin", "licence-installee");
    await aide(page, "admin-licence-installee", page.getByTestId("licence-mode"));
  });

  test("crée un compte par acteur", async ({ page }, testInfo) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto("/admin/users");
    let first = true;
    for (const a of ACTORS) {
      if (await appears(page.getByRole("cell", { name: a.email }), 3_000)) continue;
      await page.getByRole("button", { name: "Nouvel utilisateur" }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("Nom complet").fill(a.fullName);
      await dialog.getByLabel("Adresse e-mail").fill(a.email);
      await dialog.locator(`#${a.department.toLowerCase()}-${a.role}`).click();
      if (first) {
        await shot(page, testInfo, "admin", "nouvel-utilisateur");
        await aide(
          page,
          "admin-nouvel-utilisateur",
          dialog.getByLabel("Nom complet"),
          dialog.getByLabel("Adresse e-mail"),
          dialog.locator(`#${a.department.toLowerCase()}-${a.role}`),
          dialog.getByRole("button", { name: "Créer l'utilisateur" }),
        );
      }
      first = false;
      await dialog.getByRole("button", { name: "Créer l'utilisateur" }).click();
      await expect(dialog).toBeHidden();
      await expect(page.getByRole("cell", { name: a.email })).toBeVisible();
    }
    await shot(page, testInfo, "admin", "liste-des-utilisateurs");
    await aide(page, "admin-utilisateurs", page.getByRole("button", { name: "Nouvel utilisateur" }), page.getByRole("button", { name: /Importer en masse/ }));
    await page.getByRole("button", { name: "Actions" }).last().click();
    await aide(page, "admin-actions-utilisateur", page.getByRole("menu"));
    await page.keyboard.press("Escape");
  });

  test("chaque acteur active son compte depuis l'e-mail d'invitation", async ({ page }, testInfo) => {
    let first = true;
    for (const a of ACTORS) {
      const link = await invitationLink(a.email);
      await page.goto(new URL(link).pathname + new URL(link).search);
      const form = page.getByText("Définir votre mot de passe");
      if (!(await appears(form, 5_000))) continue; // déjà activé lors d'un run précédent
      await page.getByRole("textbox", { name: "Mot de passe", exact: true }).fill(PASSWORD);
      await page.getByRole("textbox", { name: "Confirmer le mot de passe" }).fill(PASSWORD);
      if (first) {
        await shot(page, testInfo, "acteur", "activation-du-compte");
        await aide(
          page,
          "activation-du-compte",
          page.getByRole("textbox", { name: "Mot de passe", exact: true }),
          page.getByRole("textbox", { name: "Confirmer le mot de passe" }),
          page.getByRole("button", { name: "Définir le mot de passe" }),
        );
      }
      first = false;
      await page.getByRole("button", { name: "Définir le mot de passe" }).click();
      await expect(page).toHaveURL(/\/login/);
    }
    await page.goto("/login");
    await shot(page, testInfo, "acteur", "ecran-de-connexion");
    await aide(
      page,
      "connexion",
      page.getByLabel("Adresse e-mail"),
      page.getByRole("textbox", { name: "Mot de passe", exact: true }),
      page.getByRole("button", { name: /se connecter/i }),
    );
  });
});
