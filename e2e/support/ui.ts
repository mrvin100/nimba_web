import { expect, type Locator, type Page } from "@playwright/test";

/** Logs in through the login screen and waits to leave it. */
export async function login(page: Page, email: string, password: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByRole("textbox", { name: "Mot de passe", exact: true }).fill(password);
  await page.getByRole("button", { name: /se connecter|connexion/i }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

/** Opens the dossier at [tab] in the [workspace] of the current user. */
export async function openCase(page: Page, workspace: string, caseId: string, tab?: string): Promise<void> {
  await page.goto(`/${workspace}/dossiers/${caseId}${tab ? `?tab=${tab}` : ""}`);
}

/** Clicks the workflow action [label] on the dossier overview and confirms it in its dialog. */
export async function workflowAction(page: Page, label: string, comment?: string): Promise<void> {
  await page.getByRole("button", { name: label, exact: true }).first().click();
  const dialog = page.getByRole("dialog");
  if (comment) await dialog.getByLabel(/Commentaire/).fill(comment);
  await dialog.getByRole("button", { name: label, exact: true }).click();
  await expect(dialog).toBeHidden();
}

/** Whether [locator] shows up within [ms] — for screens whose content depends on data still loading. */
export async function appears(locator: Locator, ms = 10_000): Promise<boolean> {
  return locator
    .first()
    .waitFor({ state: "visible", timeout: ms })
    .then(() => true)
    .catch(() => false);
}
