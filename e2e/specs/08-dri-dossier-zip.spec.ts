import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { ensureCaseAt } from "../support/api";
import { PASSWORD, actor } from "../support/env";
import { aide } from "../support/aide";
import { shot } from "../support/shots";
import { login, openCase } from "../support/ui";

/** DRI : télécharge le dossier constitué en un ZIP, avec le bordereau des pièces et leurs statuts. */
test.describe("DRI · dossier complet", () => {
  let caseId: string;

  test.beforeAll(async () => {
    caseId = await ensureCaseAt("APPROUVE");
  });

  test.beforeEach(async ({ page }) => {
    await login(page, actor("dri").email, PASSWORD);
  });

  test("télécharge le dossier complet en ZIP", async ({ page }, testInfo) => {
    await openCase(page, "dri", caseId);
    const button = page.getByRole("link", { name: "Télécharger le dossier (.zip)" });
    await expect(button).toBeVisible();
    await shot(page, testInfo, "dri", "dossier-a-telecharger");
    await aide(page, "dossier-zip", button);

    const [download] = await Promise.all([page.waitForEvent("download"), button.click()]);
    expect(download.suggestedFilename()).toMatch(/^dossier-.+\.zip$/);
    // A ZIP stores each entry's name in clear: enough to check the pieces are there.
    const names = readFileSync(await download.path()).toString("latin1");
    for (const piece of ["00-bordereau-", "01-", "02-tableau-amortissement-", "03-", "07-historique-du-dossier.csv"]) {
      expect(names).toContain(piece);
    }
  });
});
