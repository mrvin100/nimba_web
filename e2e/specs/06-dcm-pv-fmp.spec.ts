import { expect, test } from "@playwright/test";
import { ensureCaseAt } from "../support/api";
import { PASSWORD, actor } from "../support/env";
import { shot } from "../support/shots";
import { login, openCase } from "../support/ui";

/** DCM : après l'approbation du comité, génère et finalise le PV, puis génère la fiche de mise en place. */
test.describe.serial("DCM · PV et mise en place", () => {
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
    if (await generate.isVisible().catch(() => false)) {
      await page.getByLabel("Date de séance").fill("2026-12-19");
      await shot(page, testInfo, "dcm", "pv-a-generer");
      await generate.click();
    }
    await expect(page.getByRole("button", { name: "Finaliser le PV" })).toBeVisible();
    await page.getByLabel("Rapporteur").fill("Mamadou Sow");
    await page.getByLabel("Président").fill("Ibrahima Diallo");
    await page.getByRole("button", { name: "Enregistrer le brouillon" }).click();
    await expect(page.getByRole("button", { name: "Finaliser le PV" })).toBeEnabled();
    await shot(page, testInfo, "dcm", "pv-brouillon");
    await page.getByRole("button", { name: "Finaliser le PV" }).click();
    await shot(page, testInfo, "dcm", "pv-confirmation-finalisation");
    await page.getByRole("alertdialog").getByRole("button", { name: "Finaliser" }).click();
    await expect(page.getByText(/Finalisé/)).toBeVisible();
    await shot(page, testInfo, "dcm", "pv-finalise");
  });

  test("génère la fiche de mise en place", async ({ page }, testInfo) => {
    await openCase(page, "dcm", caseId, "fmp");
    const generate = page.getByRole("button", { name: "Générer la FMP" });
    test.skip(!(await generate.isVisible().catch(() => false)) && !(await page.getByText("Extraite du PV finalisé.").isVisible()), "PV non finalisé.");
    if (await generate.isVisible().catch(() => false)) {
      await page.getByLabel("N° de prêt").fill("PRT-2026-0001");
      await shot(page, testInfo, "dcm", "fmp-a-generer");
      await generate.click();
    }
    await expect(page.getByText("Extraite du PV finalisé.")).toBeVisible();
    await shot(page, testInfo, "dcm", "fmp-generee");
  });
});
