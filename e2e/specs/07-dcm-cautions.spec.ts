import { expect, test, type Locator, type Page } from "@playwright/test";
import { ensureActors, ensureClient } from "../support/api";
import { CLIENT, PASSWORD, actor } from "../support/env";
import { aide } from "../support/aide";
import { shot } from "../support/shots";
import { writeState, readState } from "../support/state";
import { appears, login } from "../support/ui";

/**
 * Fills every required field of a caution document left empty: a date, an
 * amount, a choice or a short text, enough for the document to be saved.
 */
async function fillRequired(page: Page, dialog: Locator): Promise<void> {
  const inputs = dialog.locator('input[aria-required="true"], textarea[aria-required="true"]');
  for (let index = 0; index < (await inputs.count()); index++) {
    const input = inputs.nth(index);
    if (!(await input.isVisible()) || (await input.inputValue())) continue;
    const type = await input.getAttribute("type");
    const numeric = (await input.getAttribute("inputmode")) === "numeric";
    await input.fill(type === "date" ? "2026-12-19" : numeric ? "250000000" : "Kamsar");
  }
  const choices = dialog.locator('button[role="combobox"][aria-required="true"]');
  for (let index = 0; index < (await choices.count()); index++) {
    const choice = choices.nth(index);
    if (!(await choice.isVisible())) continue;
    if ((await choice.textContent())?.trim()) {
      const placeholder = await choice.locator("[data-placeholder]").count();
      if (!placeholder) continue;
    }
    await choice.click();
    await page.getByRole("option").first().click();
  }
}

/** DCM : ouvre un dossier de caution pour un appel d'offres, prépare ses documents et finalise la demande. */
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
    await aide(page, "cautions-liste", page.getByRole("button", { name: "Nouveau dossier" }));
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
    await aide(
      page,
      "caution-nouveau-dossier",
      dialog.getByPlaceholder("Rechercher par nom ou matricule"),
      dialog.getByLabel(/Bénéficiaire/),
      dialog.getByLabel(/Référence de l'appel d'offres/),
      dialog.getByLabel(/Numéro de compte/),
      dialog.getByLabel("Objet du marché"),
      dialog.getByRole("button", { name: "Créer le dossier" }),
    );
    await dialog.getByRole("button", { name: "Créer le dossier" }).click();
    await expect(dialog).toBeHidden();
    await expect(page).toHaveURL(/\/dcm\/cautions\/[0-9a-f-]{36}/);
    writeState({ ...readState(), cautionDossierId: page.url().match(/cautions\/([0-9a-f-]{36})/)![1] });
    await shot(page, testInfo, "dcm", "dossier-de-caution");
    await aide(
      page,
      "caution-dossier",
      page.getByRole("button", { name: "Informations du dossier" }),
      page.getByRole("button", { name: "Ajouter" }).first(),
      page.getByRole("button", { name: "Finaliser la demande" }),
    );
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

  test("ajoute une caution de soumission, finalise la demande et télécharge les documents", async ({ page }, testInfo) => {
    const { cautionDossierId } = readState();
    test.skip(!cautionDossierId, "Le dossier de caution n'a pas été créé.");
    await page.goto(`/dcm/cautions/${cautionDossierId}`);
    const sms = page.locator("section", { hasText: "(SMS)" }).first();
    if (await appears(sms.getByRole("button", { name: "Ajouter" }), 5_000)) {
      await sms.getByRole("button", { name: "Ajouter" }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await fillRequired(page, dialog);
      await aide(page, "caution-document", dialog.getByLabel("Numéro de référence"), dialog.getByRole("button", { name: "Ajouter", exact: true }));
      await dialog.getByRole("button", { name: "Ajouter", exact: true }).click();
      await expect(dialog).toBeHidden();
      await shot(page, testInfo, "dcm", "caution-de-soumission-ajoutee");
      await aide(page, "caution-document-ajoute", sms.getByRole("button", { name: "Actions" }));
    }
    const finalize = page.getByRole("button", { name: "Finaliser la demande" });
    if (await appears(finalize, 5_000)) {
      await finalize.click();
      await page.getByRole("alertdialog").getByRole("button", { name: "Finaliser" }).click();
    }
    await expect(page.getByText("Finalisé").first()).toBeVisible();
    await shot(page, testInfo, "dcm", "demande-finalisee");
    await aide(
      page,
      "caution-finalisee",
      page.getByRole("link", { name: /Fiche d'approbation/ }),
      page.getByRole("link", { name: /Notification/ }),
      page.getByRole("button", { name: "Proroger" }),
    );
  });
});
