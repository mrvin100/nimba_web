import { expect, type Page, type TestInfo } from "@playwright/test";
import { asActor } from "./api";
import { aide } from "./aide";
import { shot } from "./shots";
import { openCase } from "./ui";

/**
 * A reviewer's pass on the fiche d'analyse: the "Terminer la revue" bar with its
 * verdict, the only way the DCM and the DRC give their verdict. Captures the fiche
 * as the reviewer sees it, the verdict dialog and the result.
 */
export async function reviewAndApprove(
  page: Page,
  testInfo: TestInfo,
  who: string,
  workspace: string,
  caseId: string,
  verdict: string,
  expectedStatus: string,
): Promise<void> {
  await openCase(page, workspace, caseId, "fiche-analyse");
  await shot(page, testInfo, who, "fiche-analyse-en-revue");
  await aide(page, `${who}-revue-fiche-analyse`, page.getByRole("button", { name: "Terminer la revue" }));
  await page.getByRole("button", { name: "Terminer la revue" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.locator(`#verdict-${verdict}`).click();
  await shot(page, testInfo, who, "verdict-de-revue");
  await aide(page, `${who}-verdict`, dialog.locator(`#verdict-${verdict}`), dialog.getByRole("button", { name: "Soumettre la revue" }));
  await dialog.getByRole("button", { name: "Soumettre la revue" }).click();
  await expect(dialog).toBeHidden();
  await expect.poll(async () => statusOf(caseId)).toBe(expectedStatus);
  await openCase(page, workspace, caseId);
  await shot(page, testInfo, who, "dossier-apres-revue");
  await aide(page, `${who}-apres-revue`, page.locator('[data-slot="card"]', { hasText: "Suivi du dossier" }));
}

export async function statusOf(caseId: string): Promise<string> {
  const dri = await asActor("dri");
  return (await (await dri.get(`credit-cases/${caseId}/workflow`)).json()).status;
}
