import { expect, test } from "@playwright/test";
import { ensureCaseAt } from "../support/api";
import { PASSWORD, actor } from "../support/env";
import { aide } from "../support/aide";
import { shot } from "../support/shots";
import { appears, login, openCase } from "../support/ui";

/** DCM : après l'approbation du comité, génère et finalise le PV, la notification de financement, le bon de commande, puis la fiche de mise en place. */
test.describe("DCM · PV et mise en place", () => {
  let caseId: string;

  test.beforeAll(async () => {
    caseId = await ensureCaseAt("APPROUVE");
  });

  test.beforeEach(async ({ page }) => {
    await login(page, actor("dcm").email, PASSWORD);
  });

  test("génère et finalise le PV du comité", async ({ page }, testInfo) => {
    await openCase(page, "dcm", caseId);
    await shot(page, testInfo, "dcm", "dossier-approuve");
    await openCase(page, "dcm", caseId, "pv");
    const generate = page.getByRole("button", { name: "Générer le PV" });
    if (await appears(generate)) {
      await page.getByLabel("Date de séance").fill("2026-12-19");
      await shot(page, testInfo, "dcm", "pv-a-generer");
      await aide(page, "pv-generer", page.getByLabel("Date de séance"), generate);
      await generate.click();
    }
    await expect(page.getByRole("button", { name: "Finaliser le PV" })).toBeVisible();
    // Rapporteur and président are picked among the members, not typed.
    await page.getByLabel("Rapporteur").click();
    await page.getByRole("option", { name: "Aïssatou Bah" }).click();
    await page.getByLabel("Président").click();
    await expect(page.getByRole("option", { name: "Aïssatou Bah" })).toHaveCount(0);
    await page.getByRole("option", { name: "Ibrahima Diallo" }).click();
    await page.getByRole("button", { name: "Enregistrer le brouillon" }).click();
    await expect(page.getByRole("button", { name: "Finaliser le PV" })).toBeEnabled();
    await shot(page, testInfo, "dcm", "pv-brouillon");
    await aide(
      page,
      "pv-brouillon",
      page.getByLabel("Rapporteur"),
      page.getByLabel("Président"),
      page.getByRole("button", { name: "Enregistrer le brouillon" }),
      page.getByRole("button", { name: "Finaliser le PV" }),
    );
    await page.getByRole("button", { name: "Finaliser le PV" }).click();
    await shot(page, testInfo, "dcm", "pv-confirmation-finalisation");
    await page.getByRole("alertdialog").getByRole("button", { name: "Finaliser" }).click();
    await expect(page.getByText(/Finalisé/).first()).toBeVisible();
    await shot(page, testInfo, "dcm", "pv-finalise");
    await aide(page, "pv-finalise");
  });

  test("génère la notification de financement", async ({ page }, testInfo) => {
    await openCase(page, "dcm", caseId, "notification");
    const generate = page.getByRole("button", { name: "Générer la notification" });
    if (await appears(generate)) {
      await page.getByLabel("Référence").fill("N°/0001/AFBG/EXCO/DRI/26");
      await page.getByLabel(/Objet du financement/).fill("l’acquisition de deux véhicules utilitaires");
      await page.getByLabel("Nom complet").nth(0).fill("Signataire Recherche");
      await page.getByLabel("Titre").nth(0).fill("Directeur de la Recherche et des Investissements");
      await page.getByLabel("Nom complet").nth(1).fill("Signataire Direction");
      await page.getByLabel("Titre").nth(1).fill("Directeur Général Adjoint");
      await shot(page, testInfo, "dcm", "notification-a-generer");
      await generate.click();
    }
    await expect(page.getByText("Décision reprise du PV finalisé.")).toBeVisible();
    await expect(page.getByRole("link", { name: /Exporter/ })).toBeVisible();
    await shot(page, testInfo, "dcm", "notification-generee");
  });

  test("génère le bon de commande", async ({ page }, testInfo) => {
    await openCase(page, "dcm", caseId, "bons");
    const generate = page.getByRole("button", { name: "Générer le bon de commande" });
    if (await appears(generate)) {
      await page.getByLabel("N° du contrat de leasing").first().fill("0000001");
      await page.getByLabel("Matériel").first().fill("02 véhicules utilitaires");
      await page.getByLabel("Prix TTC").first().fill("1500000");
      await page.getByLabel("Nom complet").nth(0).fill("Signataire Leasing");
      await page.getByLabel("Titre").nth(0).fill("Responsable Leasing");
      await page.getByLabel("Nom complet").nth(1).fill("Signataire Direction");
      await page.getByLabel("Titre").nth(1).fill("Directeur Général Adjoint");
      await shot(page, testInfo, "dcm", "bon-commande-a-generer");
      await generate.click();
    }
    await expect(page.getByRole("button", { name: "Générer le bon à livrer" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Exporter/ }).first()).toBeVisible();
    await shot(page, testInfo, "dcm", "bon-commande-genere");
  });

  test("génère la fiche de mise en place", async ({ page }, testInfo) => {
    await openCase(page, "dcm", caseId, "fmp");
    const generate = page.getByRole("button", { name: "Générer la FMP" });
    if (await appears(generate)) {
      await page.getByLabel("N° de prêt").fill("PRT-2026-0001");
      await page.getByLabel(/Objet du financement/).fill("l’acquisition de 02 camions citernes pour le transport de carburant");
      await shot(page, testInfo, "dcm", "fmp-a-generer");
      await aide(page, "fmp-generer", page.getByLabel("N° de prêt"), page.getByLabel(/Objet du financement/), generate);
      await generate.click();
    }
    await expect(page.getByText("Extraite du PV finalisé.")).toBeVisible();
    await shot(page, testInfo, "dcm", "fmp-generee");
    await aide(page, "fmp-generee");
  });
});
