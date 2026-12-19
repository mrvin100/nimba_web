import { expect, type Page, type TestInfo } from "@playwright/test";
import { asActor } from "./api";
import { shot } from "./shots";
import { openCase, workflowAction } from "./ui";

/**
 * A reviewer's pass on the fiche d'analyse: the "Terminer la revue" bar with its
 * verdict when the screen offers it, else the workflow panel's "Approuver" button.
 * Captures the fiche as the reviewer sees it, the verdict dialog and the result.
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
  const finish = page.getByRole("button", { name: "Terminer la revue" });
  if (await finish.isVisible().catch(() => false)) {
    await finish.click();
    const dialog = page.getByRole("dialog");
    await dialog.locator(`#verdict-${verdict}`).click();
    await shot(page, testInfo, who, "verdict-de-revue");
    await dialog.getByRole("button", { name: "Soumettre la revue" }).click();
    await expect(dialog).toBeHidden();
  } else {
    await openCase(page, workspace, caseId);
    await workflowAction(page, "Approuver");
  }
  await expect.poll(async () => statusOf(caseId)).toBe(expectedStatus);
  await openCase(page, workspace, caseId);
  await shot(page, testInfo, who, "dossier-apres-revue");
}

export async function statusOf(caseId: string): Promise<string> {
  const dri = await asActor("dri");
  return (await (await dri.get(`credit-cases/${caseId}/workflow`)).json()).status;
}
