import { expect, test } from "@playwright/test";
import { ensureCaseAt } from "../support/api";
import { PASSWORD, actor } from "../support/env";
import { statusOf } from "../support/review";
import { aide } from "../support/aide";
import { shot } from "../support/shots";
import { login, openCase } from "../support/ui";

/** DCM : vérifie le dossier après l'avis de la DRC et l'envoie au comité. */
test.describe("DCM · envoi au comité", () => {
  let caseId: string;

  test.beforeAll(async () => {
    caseId = await ensureCaseAt("EN_VERIFICATION_DCM");
  });

  test("envoie le dossier vérifié au comité", async ({ page }, testInfo) => {
    await login(page, actor("dcm").email, PASSWORD);
    await openCase(page, "dcm", caseId);
    await shot(page, testInfo, "dcm", "verification-avant-comite");
    await aide(page, "dcm-envoi-comite", page.getByRole("button", { name: "Envoyer au comité", exact: true }));
    await page.getByRole("button", { name: "Envoyer au comité", exact: true }).first().click();
    await shot(page, testInfo, "dcm", "confirmation-envoi-comite");
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Envoyer au comité", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect.poll(async () => statusOf(caseId)).toBe("PRET_POUR_COMITE");
    await shot(page, testInfo, "dcm", "dossier-envoye-au-comite");
  });
});

