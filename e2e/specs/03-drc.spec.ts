import { test } from "@playwright/test";
import { ensureCaseAt } from "../support/api";
import { PASSWORD, actor } from "../support/env";
import { reviewAndApprove } from "../support/review";
import { shot } from "../support/shots";
import { login, openCase } from "../support/ui";

/** DRC : analyse le dossier approuvé par la DCM et donne un avis favorable. */
test.describe.serial("DRC · analyse des risques", () => {
  let caseId: string;

  test.beforeAll(async () => {
    caseId = await ensureCaseAt("EN_REVUE_DRC");
  });

  test.beforeEach(async ({ page }) => {
    await login(page, actor("drc").email, PASSWORD);
  });

  test("trouve le dossier dans sa file", async ({ page }, testInfo) => {
    await page.goto("/drc");
    await shot(page, testInfo, "drc", "file-des-dossiers");
    await openCase(page, "drc", caseId);
    await shot(page, testInfo, "drc", "dossier-recu");
    await openCase(page, "drc", caseId, "amortissement");
    await shot(page, testInfo, "drc", "tableau-amortissement");
  });

  test("donne un avis favorable", async ({ page }, testInfo) => {
    await reviewAndApprove(page, testInfo, "drc", "drc", caseId, "AVIS_FAVORABLE", "EN_VERIFICATION_DCM");
  });
});
