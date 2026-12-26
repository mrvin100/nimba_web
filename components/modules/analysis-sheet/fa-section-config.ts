import type { FaSectionKey } from "./schema";

/**
 * Per-key editor configuration for the FA's typed sections — the frontend
 * mirror of the backend export's column/field definitions (they must agree on
 * the content JSON field names; docs/nimba-fa-document-spec.md). A TABLE or
 * KEY_VALUE key absent from these maps has no dedicated editor yet.
 */

export interface TableColumn {
  field: string;
  header: string;
}

export interface TableConfig {
  columns: TableColumn[];
  /** Intro paragraph above the table (e.g. 1.4.1's rentabilité preamble). */
  hasNarrative?: boolean;
  /** Fixed first-column values to seed an empty table with (e.g. the CEP's éléments). */
  seedRows?: string[];
}

export const TABLE_CONFIGS: Partial<Record<FaSectionKey, TableConfig>> = {
  PILIER1_SIGNATAIRES: {
    columns: [
      { field: "nom", header: "Noms et prénoms" },
      { field: "piece", header: "Référence de la pièce d'identité" },
      { field: "validite", header: "Validité" },
    ],
  },
  PILIER1_MOUVEMENTS: {
    columns: [
      { field: "annee", header: "Année" },
      { field: "montant", header: "Total mouvement confié" },
    ],
  },
  PILIER1_RENTABILITE_COMPTE: {
    hasNarrative: true,
    columns: [
      { field: "nature", header: "Nature" },
      { field: "montant", header: "Montant" },
    ],
  },
  PILIER1_ACTIONNARIAT: {
    columns: [
      { field: "nom", header: "Nom ou raison sociale" },
      { field: "capital", header: "Capital détenu" },
      { field: "pourcentage", header: "%" },
      { field: "nationalite", header: "Nationalité" },
      { field: "observations", header: "Observations" },
    ],
  },
  PILIER1_MORALITE: {
    columns: [
      { field: "nom", header: "Nom et prénom" },
      { field: "casier", header: "Casier judiciaire" },
      { field: "interditBancaire", header: "Interdit bancaire" },
      { field: "listeNoire", header: "Liste noire" },
      { field: "respectEngagements", header: "Respect des engagements" },
      { field: "reputation", header: "Réputation sociale" },
    ],
  },
  PILIER1_PERSONNES_CLES: {
    columns: [
      { field: "nom", header: "Noms et prénoms" },
      { field: "fonction", header: "Fonctions occupées" },
      { field: "experience", header: "Expérience" },
    ],
  },
  PILIER1_RELATIONS_BANCAIRES: {
    columns: [
      { field: "banque", header: "Banque" },
      { field: "mouvementExercice", header: "Mouvement exercice N-1" },
      { field: "mouvementsEnCours", header: "Mouvements exercice en cours" },
    ],
  },
  PILIER1_CLIENTS: {
    columns: [
      { field: "designation", header: "Désignation" },
      { field: "objet", header: "Objet" },
      { field: "localisation", header: "Localisation" },
      { field: "chiffreAffaires", header: "CA sur exos N-1" },
    ],
  },
  PILIER1_FOURNISSEURS: {
    columns: [
      { field: "designation", header: "Désignation" },
      { field: "contacts", header: "Contacts" },
    ],
  },
  PILIER1_CONTRATS_REALISES: {
    hasNarrative: true,
    columns: [
      { field: "nature", header: "Nature des travaux" },
      { field: "maitreOuvrage", header: "Maître d'ouvrage" },
      { field: "adresseLivraison", header: "Adresse de livraison" },
      { field: "dateLivraison", header: "Date de livraison" },
    ],
  },
  PILIER1_ENGAGEMENTS_NOS_LIVRES: {
    columns: [
      { field: "nature", header: "Nature du concours" },
      { field: "autorisation", header: "Autorisation" },
      { field: "taux", header: "Taux" },
      { field: "encours", header: "Encours" },
      { field: "echeance", header: "Échéance" },
    ],
    seedRows: ["TOTAL TRESO", "TOTAL SIGN", "Total GENERAL"],
  },
  PILIER1_ENGAGEMENTS_EXTRA_BANCAIRES: {
    columns: [
      { field: "date", header: "Date" },
      { field: "objet", header: "Objet" },
      { field: "montant", header: "Montant" },
      { field: "encours", header: "Encours" },
    ],
  },
  PILIER1_SYNTHESE_PAYEUR: {
    columns: [
      { field: "indicateur", header: "Indicateur" },
      { field: "commentaire", header: "Commentaire" },
    ],
    seedRows: [
      "RAISON SOCIALE",
      "ADRESSE",
      "NUMERO DE COMPTE",
      "STRUCTURE DE L'ACTIONNARIAT",
      "RELATION BANCAIRE",
      "LOGISTIQUE",
      "CLIENTS",
      "FOURNISSEURS",
      "ENGAGEMENTS",
      "ETATS FINANCIERS",
    ],
  },
  PILIER2_EQUIPEMENT: {
    columns: [
      { field: "designation", header: "Désignation" },
      { field: "quantite", header: "Qté" },
      { field: "prixUnitaire", header: "Prix unitaire" },
      { field: "prixTotal", header: "Prix total" },
      { field: "fournisseur", header: "Fournisseur" },
    ],
  },
  PILIER2_H1_CEP: CEP_TABLE(),
  PILIER2_H2_CEP: CEP_TABLE(),
  PILIER3_RISQUES: {
    columns: [
      { field: "zone", header: "Zone de risque" },
      { field: "identification", header: "Identification" },
      { field: "mitigation", header: "Moyen de mitigation apporté" },
    ],
  },
};

/** The compte d'exploitation prévisionnel of one hypothesis, seeded with the models' rubriques. */
function CEP_TABLE(): TableConfig {
  return {
    columns: [
      { field: "rubrique", header: "Rubrique" },
      { field: "mensuel", header: "Mensuel" },
      { field: "annuel", header: "Annuel" },
    ],
    seedRows: [
      "Chiffre d'affaires",
      "Carburant",
      "MARGE BRUTE",
      "Transport",
      "Entretien",
      "Autres charges",
      "Impôts et taxes",
      "Services extérieurs",
      "VALEUR AJOUTEE",
      "Salaire",
      "EBE / EBITDA",
      "Amortissements",
      "RESULTAT D'EXPLOITATION",
      "Frais financiers",
      "RESULTAT AVANT IMPOTS",
      "Impôt",
      "RESULTAT NET",
      "CAF",
    ],
  };
}

/**
 * Starting columns and rows of the free-column tables whose shape the models
 * repeat from one dossier to the next — the analyst can still rename, add or
 * remove any of them.
 */
export interface FlexSeed {
  columns: string[];
  rows?: string[];
}

const PRODUCTION_SEED: FlexSeed = {
  columns: ["HYPOTHESE / CALCUL", "VALEUR"],
  rows: [
    "Nombre de camions existants",
    "Nombre de camions à financer",
    "Nombre total de camions",
    "Capacité des camions",
    "Nombre de voyages par jour",
    "Nombre de jours de voyage par mois",
    "Nombre de voyages par mois pour 1 camion",
    "Nombre total de voyages par mois",
    "Prix transport",
    "CA mensuel par camion",
    "CA mensuel flotte",
    "Nombre de mois de transport par an",
    "CA annuel flotte",
  ],
};

const CHARGES_SEED: FlexSeed = {
  columns: ["HYPOTHESE / CALCUL", "VALEUR"],
  rows: [
    "Nombre de camions",
    "Consommation de carburant",
    "Prix du carburant",
    "Carburant mensuel flotte",
    "Carburant annuel flotte",
    "Entretien par camion et par mois",
    "Entretien annuel flotte",
    "Assurance annuelle flotte",
    "Salaires et primes des chauffeurs par mois",
    "Nombre de chauffeurs",
    "Salaires annuels et primes des chauffeurs",
  ],
};

export const FLEX_SEEDS: Partial<Record<FaSectionKey, FlexSeed>> = {
  PILIER1_LOGISTIQUE: { columns: ["DESIGNATION", "CAPACITE", "AGE MOYEN", "QTE", "OBSERVATIONS"] },
  PILIER2_ENCAISSEMENTS: {
    columns: ["DESIGNATION", "DATE DE FACTURATION", "DATE DE PAIEMENT", "MODE DE PAIEMENT", "MONTANT", "BANQUE"],
  },
  PILIER2_MOTIF_TECHNIQUE: { columns: ["DESIGNATION", "QUANTITE"] },
  PILIER2_MARCHE_CONCURRENCE: { columns: ["N°", "ENTREPRISE", "LOCALISATION", "ACTIVITES / PRODUITS PERTINENTS"] },
  PILIER2_H1_PRODUCTION: PRODUCTION_SEED,
  PILIER2_H1_CHARGES: CHARGES_SEED,
  PILIER2_H2_PRODUCTION: PRODUCTION_SEED,
  PILIER2_H2_CHARGES: CHARGES_SEED,
};

export interface KeyValueField {
  field: string;
  label: string;
  /** Rendered as a multi-line text area instead of a single-line input. */
  multiline?: boolean;
}

export const KEY_VALUE_CONFIGS: Partial<Record<FaSectionKey, KeyValueField[]>> = {
  COVER_INFOS_DEMANDE: [
    { field: "reference", label: "Date et référence de la demande" },
    { field: "equipement", label: "Équipement" },
    { field: "montant", label: "Montant (vide : montant de l'échéancier)" },
    { field: "concessionnaire", label: "Concessionnaire" },
    { field: "premierLoyerTtc", label: "1er loyer TTC (vide : celui de l'échéancier)" },
    { field: "risqueGlobal", label: "Risque global" },
    { field: "comiteCompetent", label: "Comité de crédit compétent" },
  ],
  PILIER2_CONTRAT: [
    { field: "dateEnregistrement", label: "Date d'enregistrement" },
    { field: "natureTravaux", label: "Nature des travaux" },
    { field: "dateSignature", label: "Date de signature" },
    { field: "maitreOuvrage", label: "Maître d'ouvrage" },
    { field: "delaisExecution", label: "Délais d'exécution" },
    { field: "prixUnitaire", label: "Prix unitaire" },
    { field: "modalitePaiement", label: "Modalité de paiement" },
    { field: "delaiPaiement", label: "Délai de paiement" },
    { field: "domiciliation", label: "Domiciliation" },
    { field: "conditionsSuspensives", label: "Conditions suspensives du contrat" },
    { field: "conditionPaiement", label: "Condition de paiement" },
  ],
  PILIER2_ADOSSEMENT: [
    { field: "typeEquipement", label: "Type d'équipement demandé par le client" },
    { field: "nombreExistant", label: "Nombre existant à l'actif de la société" },
    { field: "nombreSollicite", label: "Nombre sollicité" },
    { field: "nombrePropose", label: "Nombre proposé" },
    { field: "commentaireAnalyste", label: "Commentaire de l'analyste", multiline: true },
  ],
};

/** SYSCOHADA rubrique seeds for the financial sections (from the real documents). */
export const FINANCIAL_SEEDS: Partial<Record<FaSectionKey, string[]>> = {
  PILIER1_BILAN: BILAN_LINES(),
  PILIER1_COMPTE_RESULTAT: COMPTE_RESULTAT_LINES(),
  ANNEXE_PAYEUR_BILAN: BILAN_LINES(),
  ANNEXE_PAYEUR_COMPTE_RESULTAT: COMPTE_RESULTAT_LINES(),
};

function BILAN_LINES(): string[] {
  return [
    "ACTIF",
    "Immobilisations corporelles",
    "Terrains",
    "Bâtiments",
    "Installations et agencements",
    "Matériel",
    "Matériel de transport",
    "Total Actif immobilisé",
    "Stocks et encours",
    "Clients",
    "Autres créances",
    "Total Actif circulant",
    "Banques, chèques postaux, caisse",
    "Total Trésorerie-Actif",
    "TOTAL GENERAL ACTIF",
    "PASSIF",
    "Capital",
    "Report à nouveau",
    "Résultat net de l'exercice",
    "Total Capitaux propres",
    "Emprunts",
    "Total Dettes financières",
    "Total Ressources stables",
    "Fournisseurs d'exploitation",
    "Dettes fiscales et sociales",
    "Autres dettes",
    "Total Passif circulant",
    "Total Trésorerie-Passif",
    "TOTAL GENERAL PASSIF",
  ];
}

function COMPTE_RESULTAT_LINES(): string[] {
  return [
    "Chiffre d'affaires (CA)",
    "Ventes de marchandises",
    "Achats de marchandises",
    "Variation de stocks",
    "Marge brute",
    "Travaux services vendus",
    "Marge brute sur matières",
    "Autres achats",
    "Transports",
    "Services extérieurs",
    "Impôts et taxes",
    "Valeur ajoutée",
    "Charges du personnel",
    "EBE",
    "Dotations aux amortissements et aux provisions",
    "Total produits d'exploitation",
    "Total charges d'exploitation",
    "Résultat d'exploitation",
    "Résultat des activités ordinaires",
    "Impôt sur le résultat",
    "Résultat net",
    "CAFG",
  ];
}
