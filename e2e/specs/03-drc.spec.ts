import { expect, test } from "@playwright/test";
import { ensureCaseAt } from "../support/api";
import { PASSWORD, actor } from "../support/env";
import { reviewAndApprove } from "../support/review";
import { aide } from "../support/aide";
import { shot } from "../support/shots";
import { login, openCase } from "../support/ui";

/** DRC : analyse le dossier approuvé par la DCM, le note pilier par pilier et donne un avis favorable. */
test.describe("DRC · analyse des risques", () => {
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
    await aide(page, "drc-file");
    await openCase(page, "drc", caseId);
    await shot(page, testInfo, "drc", "dossier-recu");
    await openCase(page, "drc", caseId, "amortissement");
    await shot(page, testInfo, "drc", "tableau-amortissement");
  });

  test("note le dossier pilier par pilier", async ({ page }, testInfo) => {
    await openCase(page, "drc", caseId);
    await aide(page, "drc-noter", page.getByRole("button", { name: "Noter le dossier" }));
    await page.getByRole("button", { name: "Noter le dossier" }).click();
    const dialog = page.getByRole("dialog");
    const marks: [string, string][] = [
      ["Pilier 1", "4"],
      ["Pilier 2", "3"],
      ["Pilier 3", "5"],
      ["Pilier 4", "3"],
    ];
    for (const [pillar, mark] of marks) {
      await dialog.getByLabel(new RegExp(`^Note ${pillar}`)).click();
      await page.getByRole("option", { name: `${mark} / 5` }).click();
    }
    await dialog.getByLabel("Observations").fill("Entreprise solide, sûretés à renforcer avant la mise en place.");
    await expect(dialog.getByText(/3,75\s\/\s5/)).toBeVisible();
    await shot(page, testInfo, "drc", "notation-du-dossier");
    await aide(
      page,
      "drc-notation",
      dialog.getByLabel(/^Note Pilier 1/),
      dialog.getByLabel("Observations"),
      dialog.getByRole("button", { name: "Enregistrer la notation" }),
    );
    await dialog.getByRole("button", { name: "Enregistrer la notation" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText(/Version 1, par/)).toBeVisible();
    await shot(page, testInfo, "drc", "notation-enregistree");
    await aide(page, "drc-notation-enregistree", page.getByText(/Version 1, par/));
  });

  test("donne un avis favorable", async ({ page }, testInfo) => {
    await reviewAndApprove(page, testInfo, "drc", "drc", caseId, "AVIS_FAVORABLE", "EN_VERIFICATION_DCM");
  });
});
