import { expect, test } from "@playwright/test";
import { ensureCaseAt } from "../support/api";
import { PASSWORD, actor } from "../support/env";
import { statusOf } from "../support/review";
import { shot } from "../support/shots";
import { login, openCase, workflowAction } from "../support/ui";

/** Comité (EXCO) : deux membres distincts approuvent ; le dossier passe alors à « Approuvé ». */
test.describe.serial("Comité de crédit", () => {
  let caseId: string;

  test.beforeAll(async () => {
    caseId = await ensureCaseAt("PRET_POUR_COMITE");
  });

  for (const [key, expected] of [
    ["exco1", "PRET_POUR_COMITE"],
    ["exco2", "APPROUVE"],
  ] as const) {
    test(`${key} approuve le dossier`, async ({ page }, testInfo) => {
      await login(page, actor(key).email, PASSWORD);
      await page.goto("/comite");
      await shot(page, testInfo, key, "file-du-comite");
      await openCase(page, "comite", caseId);
      await shot(page, testInfo, key, "dossier-en-comite");
      await openCase(page, "comite", caseId, "fiche-analyse");
      await shot(page, testInfo, key, "fiche-analyse");
      await openCase(page, "comite", caseId);
      await workflowAction(page, "Approuver");
      await expect.poll(async () => statusOf(caseId)).toBe(expected);
      await shot(page, testInfo, key, "apres-approbation");
    });
  }
});
