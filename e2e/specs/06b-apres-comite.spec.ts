import { expect, test } from "@playwright/test";
import { ensureCaseAt, ensureFmp } from "../support/api";
import { PASSWORD, actor } from "../support/env";
import { aide } from "../support/aide";
import { shot } from "../support/shots";
import { login, openCase } from "../support/ui";

const SCAN = { name: "scan.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n% scan de test\n") };

/** Après le comité : la DRI recueille les pièces signées, la DCM confirme la mise en place puis clôture le dossier. */
test.describe("Après le comité · signature, mise en place et clôture", () => {
  let caseId: string;

  test.beforeAll(async () => {
    caseId = await ensureCaseAt("EN_SIGNATURE");
  });

  test("la DRI recueille les pièces signées et déclare le dossier signé", async ({ page }, testInfo) => {
    await login(page, actor("dri").email, PASSWORD);
    await openCase(page, "dri", caseId, "apres-comite");
    await expect(page.getByRole("button", { name: "Déclarer le dossier signé" })).toBeVisible();

    await page.getByLabel("Libellé de la nouvelle pièce").fill("Attestation d'assurance du matériel");
    await page.getByRole("button", { name: "Ajouter", exact: true }).click();
    await expect(page.getByText("Attestation d'assurance du matériel", { exact: true })).toBeVisible();

    const attach = page.getByRole("button", { name: /^Joindre le scan de/ });
    for (let left = await attach.count(); left > 0; left = await attach.count()) {
      await attach.first().click();
      const dialog = page.getByRole("dialog");
      await dialog.locator('input[type="file"]').setInputFiles(SCAN);
      await dialog.getByRole("button", { name: "Téléverser" }).click();
      await expect(dialog).toBeHidden();
      await expect(attach).toHaveCount(left - 1);
    }

    const declare = page.getByRole("button", { name: "Déclarer le dossier signé" });
    await expect(declare).toBeEnabled();
    await shot(page, testInfo, "dri", "apres-comite-pieces");
    await aide(page, "apres-comite-pieces", page.getByLabel("Libellé de la nouvelle pièce"), declare);
    await declare.click();
    await expect(page.getByText("Signé", { exact: true }).first()).toBeVisible();
  });

  test("la DCM confirme la mise en place", async ({ page }, testInfo) => {
    await ensureFmp(caseId);
    await login(page, actor("dcm").email, PASSWORD);
    await openCase(page, "dcm", caseId, "apres-comite");
    const confirm = page.getByRole("button", { name: "Confirmer la mise en place" });
    await expect(confirm).toBeEnabled();
    await shot(page, testInfo, "dcm", "apres-comite-verification");
    await aide(page, "apres-comite-verification", page.getByLabel("Date de mise en place"), confirm);
    await confirm.click();
    await expect(page.getByText("Échéances échues")).toBeVisible();
    await shot(page, testInfo, "dcm", "apres-comite-remboursement");
    await aide(page, "apres-comite-remboursement");
  });

  test("la DCM clôture le dossier", async ({ page }, testInfo) => {
    await login(page, actor("dcm").email, PASSWORD);
    await openCase(page, "dcm", caseId, "apres-comite");
    await page.getByLabel("Note de clôture").fill("Crédit soldé, valeur résiduelle levée par le client.");
    const close = page.getByRole("button", { name: "Clôturer le dossier" });
    await aide(page, "apres-comite-cloture", page.getByLabel("Note de clôture"), close);
    await close.click();
    await expect(page.getByText(/Clôturé le/)).toBeVisible();
    await shot(page, testInfo, "dcm", "apres-comite-cloture");
  });
});
