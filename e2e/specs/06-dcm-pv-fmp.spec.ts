import { expect, test } from "@playwright/test";
import { ensureCaseAt } from "../support/api";
import { PASSWORD, actor } from "../support/env";
import { shot } from "../support/shots";
import { appears, login, openCase } from "../support/ui";

/** DCM : après l'approbation du comité, génère et finalise le PV, puis génère la fiche de mise en place. */
test.describe("DCM · PV et mise en place", () => {
  let caseId: string;

  test.beforeAll(async () => {
    caseId = await ensureCaseAt("APPROUVE");
  });

  test.beforeEach(async ({ page }) => {
    await login(page, actor("dcm").email, PASSWORD);
  });

  test("génère et finalise le PV du comité", async ({ page }, testInfo) => {
    await openCase(page, "dcm", caseId);
    await shot(page, testInfo, "dcm", "dossier-approuve");
    await openCase(page, "dcm", caseId, "pv");
    const generate = page.getByRole("button", { name: "Générer le PV" });
    if (await appears(generate)) {
      await page.getByLabel("Date de séance").fill("2026-12-19");
      await shot(page, testInfo, "dcm", "pv-a-generer");
      await generate.click();
    }
    await expect(page.getByRole("button", { name: "Finaliser le PV" })).toBeVisible();
    // Rapporteur and président are picked among the members, not typed.
    await page.getByLabel("Rapporteur").click();
    await page.getByRole("option", { name: "Aïssatou Bah" }).click();
    await page.getByLabel("Président").click();
    await expect(page.getByRole("option", { name: "Aïssatou Bah" })).toHaveCount(0);
    await page.getByRole("option", { name: "Ibrahima Diallo" }).click();
    await page.getByRole("button", { name: "Enregistrer le brouillon" }).click();
    await expect(page.getByRole("button", { name: "Finaliser le PV" })).toBeEnabled();
    await shot(page, testInfo, "dcm", "pv-brouillon");
    await page.getByRole("button", { name: "Finaliser le PV" }).click();
    await shot(page, testInfo, "dcm", "pv-confirmation-finalisation");
    await page.getByRole("alertdialog").getByRole("button", { name: "Finaliser" }).click();
    await expect(page.getByText(/Finalisé/).first()).toBeVisible();
    await shot(page, testInfo, "dcm", "pv-finalise");
  });

  test("génère la fiche de mise en place", async ({ page }, testInfo) => {
    await openCase(page, "dcm", caseId, "fmp");
    const generate = page.getByRole("button", { name: "Générer la FMP" });
    if (await appears(generate)) {
      await page.getByLabel("N° de prêt").fill("PRT-2026-0001");
      await page.getByLabel(/Objet du financement/).fill("l’acquisition de 02 camions citernes pour le transport de carburant");
      await shot(page, testInfo, "dcm", "fmp-a-generer");
      await generate.click();
    }
    await expect(page.getByText("Extraite du PV finalisé.")).toBeVisible();
    await shot(page, testInfo, "dcm", "fmp-generee");
  });
});
