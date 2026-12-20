import { expect, test } from "@playwright/test";
import path from "node:path";
import { asActor, ensureActors, ensureClient } from "../support/api";
import { CLIENT, PASSWORD, actor } from "../support/env";
import { aide } from "../support/aide";
import { shot } from "../support/shots";
import { readState, writeState } from "../support/state";
import { appears, login, openCase } from "../support/ui";

/**
 * DRI (analyste) : crée le client dans le registre, ouvre un dossier de leasing,
 * importe le tableau d'amortissement, génère les traités, initie et publie la fiche
 * d'analyse, puis soumet le dossier à la revue DCM.
 */
test.describe("DRI", () => {
  test.beforeAll(async () => {
    await ensureActors();
  });

  test.beforeEach(async ({ page }) => {
    await login(page, actor("dri").email, PASSWORD);
  });

  test("voit son espace de travail", async ({ page }, testInfo) => {
    await page.goto("/dri");
    await shot(page, testInfo, "dri", "espace-de-travail");
    await aide(page, "dri-espace", page.getByRole("button", { name: "Nouveau dossier" }), page.getByRole("link", { name: "Clients" }));
  });

  test("crée le client dans le registre", async ({ page }, testInfo) => {
    await page.goto("/dri/clients");
    if (!(await appears(page.getByText(CLIENT.raisonSociale), 5_000))) {
      await page.getByRole("button", { name: "Nouveau client" }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("Matricule *").fill(CLIENT.matricule);
      await dialog.getByLabel("Raison sociale *").fill(CLIENT.raisonSociale);
      await dialog.getByLabel("Agence").fill(CLIENT.agence);
      await shot(page, testInfo, "dri", "nouveau-client");
      await aide(
        page,
        "client-nouveau",
        dialog.getByLabel("Matricule *"),
        dialog.getByLabel("Raison sociale *"),
        dialog.getByLabel("Agence"),
        dialog.getByRole("button", { name: "Créer le client" }),
      );
      await dialog.getByRole("button", { name: "Créer le client" }).click();
      await expect(dialog).toBeHidden();
    }
    await expect(page.getByText(CLIENT.raisonSociale).first()).toBeVisible();
    await shot(page, testInfo, "dri", "registre-des-clients");
    // Creating a client opens its page; the help shows the registry itself.
    await page.goto("/dri/clients");
    await expect(page.getByRole("button", { name: "Nouveau client" })).toBeVisible();
    await aide(page, "clients-registre", page.getByRole("button", { name: "Nouveau client" }), page.getByRole("cell", { name: CLIENT.raisonSociale }));
  });

  test("ouvre un dossier de leasing", async ({ page }, testInfo) => {
    await ensureClient();
    await page.goto("/dri");
    await page.getByRole("button", { name: "Nouveau dossier" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByPlaceholder("Rechercher par nom ou matricule").fill("OC ET");
    await page.getByRole("option", { name: new RegExp(CLIENT.raisonSociale) }).first().click();
    await dialog.locator("#caseType").click();
    await page.getByRole("option", { name: "Leasing (avec contrat)" }).click();
    const currency = dialog.getByLabel("Devise");
    if (!(await currency.inputValue())) await currency.fill("GNF");
    await dialog.getByLabel("N° de compte du client").fill(CLIENT.account);
    await shot(page, testInfo, "dri", "nouveau-dossier");
    await aide(
      page,
      "dossier-nouveau",
      dialog.getByPlaceholder("Rechercher par nom ou matricule"),
      dialog.locator("#caseType"),
      dialog.getByLabel("Devise"),
      dialog.getByLabel("N° de compte du client"),
      dialog.getByRole("button", { name: "Créer le dossier" }),
    );
    await dialog.getByRole("button", { name: "Créer le dossier" }).click();
    await expect(page).toHaveURL(/\/dri\/dossiers\/[0-9a-f-]{36}/);
    const caseId = page.url().match(/dossiers\/([0-9a-f-]{36})/)![1];
    writeState({ caseId });
    await shot(page, testInfo, "dri", "dossier-cree");
    await aide(page, "dossier-cree");
  });

  test("importe le tableau d'amortissement et génère les traités", async ({ page }, testInfo) => {
    const { caseId } = readState();
    test.skip(!caseId, "Le dossier n'a pas été créé à l'étape précédente.");
    await openCase(page, "dri", caseId!, "amortissement");
    await page.getByRole("tab", { name: /Échéancier/ }).click();
    await aide(page, "ta-importer", page.getByRole("tab", { name: /Échéancier/ }), page.getByRole("button", { name: /glissez-déposez/ }));
    await page.locator('input[type="file"]').setInputFiles(path.join(__dirname, "..", "fixtures", "echeancier-oc-et-freres.csv"));
    await page.getByRole("button", { name: "Prévisualiser" }).click();
    const preview = page.getByRole("dialog");
    await expect(preview.getByText("Aperçu de l'échéancier")).toBeVisible();
    await shot(page, testInfo, "dri", "apercu-du-tableau-amortissement");
    await aide(page, "ta-apercu", preview.getByRole("button", { name: "Importer définitivement" }));
    await preview.getByRole("button", { name: "Importer définitivement" }).click();
    await expect(preview).toBeHidden();
    await aide(page, "traites-generer", page.getByRole("button", { name: "Générer les traités" }));
    await page.getByRole("button", { name: "Générer les traités" }).click();
    await expect(page.getByText("Traités générés à partir de l'échéancier importé.")).toBeVisible();
    await page.getByRole("button", { name: /Voir les traités générés/ }).click();
    await shot(page, testInfo, "dri", "traites-generes");
    await aide(page, "traites-generes");
    await page.getByRole("tab", { name: /Vue d'ensemble/ }).click();
    await shot(page, testInfo, "dri", "vue-ensemble-du-financement");
    await aide(page, "ta-vue-ensemble");
  });

  test("renseigne les conditions de banque et la garantie", async ({ page }, testInfo) => {
    const { caseId } = readState();
    test.skip(!caseId, "Le dossier n'a pas été créé.");
    await openCase(page, "dri", caseId!);
    // The workflow panel lists what the dossier still lacks before it can be submitted.
    await expect(page.getByText("Avant de soumettre le dossier, il manque :")).toBeVisible();
    await shot(page, testInfo, "dri", "dossier-incomplet");
    await aide(page, "dossier-incomplet", page.getByText("Avant de soumettre le dossier, il manque :"));

    const conditionsCard = page.locator('[data-slot="card"]', { hasText: "Conditions de banque" }).first();
    await conditionsCard.getByRole("button", { name: "Modifier" }).click();
    const conditions = page.getByRole("dialog");
    await conditions.getByLabel("Taux d'intérêt (%)").fill("9.5");
    await conditions.getByLabel("Frais de mise en place (%)").fill("1");
    await conditions.getByLabel("Valeur résiduelle (%)").fill("2");
    await conditions.getByRole("button", { name: "Enregistrer" }).click();
    await expect(conditions).toBeHidden();

    await page.getByRole("button", { name: "Ajouter une garantie" }).click();
    const guarantee = page.getByRole("dialog");
    await guarantee.getByLabel("Type de garantie").click();
    await page.getByRole("option", { name: "Détenue" }).click();
    await guarantee.getByLabel("Description").fill("Nantissement des camions financés");
    await guarantee.getByRole("button", { name: "Ajouter", exact: true }).click();
    await expect(guarantee).toBeHidden();
    await expect(page.getByText("Nantissement des camions financés")).toBeVisible();
    await shot(page, testInfo, "dri", "conditions-et-garantie");
    await aide(
      page,
      "dossier-conditions-et-garantie",
      conditionsCard.getByRole("button", { name: "Modifier" }),
      page.getByRole("button", { name: "Ajouter une garantie" }),
    );
  });

  test("initie et publie la fiche d'analyse", async ({ page }, testInfo) => {
    const { caseId } = readState();
    test.skip(!caseId, "Le dossier n'a pas été créé.");
    await openCase(page, "dri", caseId!, "fiche-analyse");
    const initiate = page.getByRole("button", { name: "Initier la fiche d'analyse" });
    if (await appears(initiate, 5_000)) {
      await aide(page, "fa-initier", initiate);
      await initiate.click();
    }
    await expect(page.getByRole("button", { name: "Publier" })).toBeVisible();
    await shot(page, testInfo, "dri", "fiche-analyse-brouillon");
    await aide(page, "fa-brouillon", page.getByRole("button", { name: "Publier" }));
    await page.getByRole("button", { name: "Publier" }).click();
    await expect(page.getByText(/Publiée/).first()).toBeVisible();
    await shot(page, testInfo, "dri", "fiche-analyse-publiee");
  });

  test("soumet le dossier à la revue DCM", async ({ page }, testInfo) => {
    const { caseId } = readState();
    test.skip(!caseId, "Le dossier n'a pas été créé.");
    await openCase(page, "dri", caseId!);
    await shot(page, testInfo, "dri", "dossier-avant-soumission");
    await aide(page, "dossier-soumettre", page.getByRole("button", { name: "Soumettre à la revue" }));
    await page.getByRole("button", { name: "Soumettre à la revue" }).click();
    await expect(page.getByText(/En attente de la direction|revue DCM/i).first()).toBeVisible();
    const dri = await asActor("dri");
    const status = (await (await dri.get(`credit-cases/${caseId}/workflow`)).json()).status;
    expect(status).toBe("EN_REVUE_DCM");
    await shot(page, testInfo, "dri", "dossier-soumis");
    await aide(page, "dossier-soumis");
  });
});
