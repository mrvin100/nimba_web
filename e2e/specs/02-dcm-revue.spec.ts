import { expect, test } from "@playwright/test";
import { ensureCaseAt } from "../support/api";
import { PASSWORD, actor } from "../support/env";
import { reviewAndApprove } from "../support/review";
import { aide } from "../support/aide";
import { shot } from "../support/shots";
import { login, openCase } from "../support/ui";

/** DCM : reçoit le dossier soumis dans sa file, le relit et l'approuve pour la DRC. */
test.describe("DCM · revue", () => {
  let caseId: string;

  test.beforeAll(async () => {
    caseId = await ensureCaseAt("SUBMITTED");
  });

  test.beforeEach(async ({ page }) => {
    await login(page, actor("dcm").email, PASSWORD);
  });

  test("trouve le dossier dans sa file", async ({ page }, testInfo) => {
    await page.goto("/dcm");
    await shot(page, testInfo, "dcm", "file-des-dossiers");
    await aide(page, "dcm-file");
    await openCase(page, "dcm", caseId);
    // The panel sends the reviewer to the FA: the verdict is given there and nowhere else.
    await expect(page.getByRole("link", { name: "Ouvrir la fiche d'analyse" })).toBeVisible();
    await shot(page, testInfo, "dcm", "dossier-recu");
    await aide(page, "dcm-dossier-recu", page.getByRole("link", { name: "Ouvrir la fiche d'analyse" }));
  });

  test("relit la fiche d'analyse et approuve", async ({ page }, testInfo) => {
    await reviewAndApprove(page, testInfo, "dcm", "dcm", caseId, "APPROUVE", "EN_REVUE_DRC");
  });
});
