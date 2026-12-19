import { expect, test } from "@playwright/test";
import path from "node:path";
import { ensureAdmin, invitationLink } from "../support/api";
import { ACTORS, ADMIN, PASSWORD } from "../support/env";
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
      if (first) await shot(page, testInfo, "admin", "nouvel-utilisateur");
      first = false;
      await dialog.getByRole("button", { name: "Créer l'utilisateur" }).click();
      await expect(dialog).toBeHidden();
      await expect(page.getByRole("cell", { name: a.email })).toBeVisible();
    }
    await shot(page, testInfo, "admin", "liste-des-utilisateurs");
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
      if (first) await shot(page, testInfo, "acteur", "activation-du-compte");
      first = false;
      await page.getByRole("button", { name: "Définir le mot de passe" }).click();
      await expect(page).toHaveURL(/\/login/);
    }
    await page.goto("/login");
    await shot(page, testInfo, "acteur", "ecran-de-connexion");
  });
});
