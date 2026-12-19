import { expect, test } from "@playwright/test";
import { ensureActors, ensureClient } from "../support/api";
import { CLIENT, PASSWORD, actor } from "../support/env";
import { shot } from "../support/shots";
import { writeState, readState } from "../support/state";
import { login } from "../support/ui";

/** DCM : ouvre un dossier de caution pour un appel d'offres et prépare ses documents. */
test.describe("DCM · cautions", () => {
  test.beforeAll(async () => {
    await ensureActors();
    await ensureClient();
  });

  test.beforeEach(async ({ page }) => {
    await login(page, actor("dcm").email, PASSWORD);
  });

  test("ouvre un dossier de caution", async ({ page }, testInfo) => {
    await page.goto("/dcm/cautions");
    await shot(page, testInfo, "dcm", "dossiers-de-caution");
    await page.getByRole("button", { name: "Nouveau dossier" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByPlaceholder("Rechercher par nom ou matricule").fill("OC ET");
    await page.getByRole("option", { name: new RegExp(CLIENT.raisonSociale) }).first().click();
    await dialog.getByLabel(/Bénéficiaire/).fill("Société Minière de Boké");
    await dialog.getByLabel(/Référence de l'appel d'offres/).fill("AO-2026-014");
    // The account typed on the credit dossier is now one of the client's accounts:
    // the dialog offers it instead of asking for it again.
    const account = dialog.getByLabel(/Numéro de compte/);
    await expect(account).toBeEnabled();
    if ((await account.getAttribute("role")) === "combobox") {
      await expect(account).toContainText(CLIENT.account);
    } else {
      await account.fill(CLIENT.account);
    }
    await dialog.getByLabel("Objet du marché").fill("Fourniture et transport de carburant sur le site de Kamsar");
    await shot(page, testInfo, "dcm", "nouveau-dossier-de-caution");
    await dialog.getByRole("button", { name: "Créer le dossier" }).click();
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(/\/dcm\/cautions\/[0-9a-f-]{36}/);
    writeState({ ...readState(), cautionDossierId: page.url().match(/cautions\/([0-9a-f-]{36})/)![1] });
    await shot(page, testInfo, "dcm", "dossier-de-caution");
  });

  test("prépare un document d'accompagnement", async ({ page }, testInfo) => {
    const { cautionDossierId } = readState();
    test.skip(!cautionDossierId, "Le dossier de caution n'a pas été créé.");
    await page.goto(`/dcm/cautions/${cautionDossierId}`);
    const add = page.getByRole("button", { name: /Ajouter/ }).first();
    await add.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await shot(page, testInfo, "dcm", "ajout-document-de-caution");
  });
});
