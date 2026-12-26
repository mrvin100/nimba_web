import { z } from "zod";

export type AnalysisSheetStatus = "DRAFT" | "PUBLISHED";
export type FaVariant = "LEASING_AVEC_CONTRAT" | "LEASING_SANS_CONTRAT" | "MC2_MUFFA";

/**
 * TA figures reused to prefill the sheet's header and the dossier's articulation
 * du financement (from the latest amortization schedule) — the TA is their only
 * source, nothing here is stored separately.
 */
export interface ScheduleSummary {
  loanAmount: number;
  durationMonths: number;
  startDate: string | null;
  endDate: string | null;
  totalEquipement: number;
  totalAssurance: number;
  totalTracking: number;
  totalImmatriculation: number;
  totalInteret: number;
  premierLoyerTtc: number | null;
  loyerMensuelHt: number | null;
  valeurResiduelle: number | null;
}

/** A case's Fiche d'analyse — its content lives in per-section rows, see [FaSection]. */
export interface AnalysisSheet {
  id: string;
  creditCaseId: string;
  faVariant: FaVariant;
  status: AnalysisSheetStatus;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  taSummary: ScheduleSummary | null;
}

/** How a section is rendered and where its content lives (mirrors the backend enum). */
export type FaSectionType =
  | "NARRATIVE"
  | "TABLE"
  | "KEY_VALUE"
  | "FLEX_TABLE"
  | "FINANCIAL"
  | "IMAGE"
  | "COMPUTED"
  | "BOUND"
  | "RATIOS"
  | "OBSERVATIONS";

/** The FA's top-level tabs (mirrors the backend enum), in document order. */
export type FaPilier = "COVER" | "PILIER_1" | "PILIER_2" | "PILIER_3" | "CONCLUSION" | "OBSERVATIONS" | "ANNEXES";

/**
 * One section key of the FA, following the bank's December 2026 models — both
 * leasing variants, mirroring the backend registry. The PV binds
 * CONCLUSION_POINTS_FORTS and CONCLUSION_POINTS_FAIBLES at finalization.
 */
export type FaSectionKey =
  | "COVER_INFOS_DEMANDE"
  | "COVER_PROPOSITION"
  | "COVER_CONDITIONS_BANQUE"
  | "COVER_GARANTIES"
  | "PILIER1_INFOS_GENERALES"
  | "PILIER1_SIGNATAIRES"
  | "PILIER1_POUVOIRS"
  | "PILIER1_MOUVEMENTS"
  | "PILIER1_RENTABILITE_COMPTE"
  | "PILIER1_ACTIONNARIAT"
  | "PILIER1_MORALITE"
  | "PILIER1_PERSONNES_CLES"
  | "PILIER1_ORGANIGRAMME"
  | "PILIER1_RELATIONS_BANCAIRES"
  | "PILIER1_LOGISTIQUE"
  | "PILIER1_CLIENTS"
  | "PILIER1_FOURNISSEURS"
  | "PILIER1_CONTRATS_REALISES"
  | "PILIER1_ENGAGEMENTS_NOS_LIVRES"
  | "PILIER1_ENGAGEMENTS_CONFRERES"
  | "PILIER1_CENTRALE_RISQUES"
  | "PILIER1_ENGAGEMENTS_APPARENTES"
  | "PILIER1_ENGAGEMENTS_EXTRA_BANCAIRES"
  | "PILIER1_BILAN"
  | "PILIER1_COMPTE_RESULTAT"
  | "PILIER1_RATIOS"
  | "PILIER1_SYNTHESE"
  | "PILIER1_SYNTHESE_PAYEUR"
  | "PILIER2_CONTRAT"
  | "PILIER2_CONNAISSANCE_MO"
  | "PILIER2_ENCAISSEMENTS"
  | "PILIER2_ANALYSE_FINANCIERE_CONTRAT"
  | "PILIER2_PLAN_TRESORERIE"
  | "PILIER2_MARCHE_PRESENTATION"
  | "PILIER2_MARCHE_DEMANDE"
  | "PILIER2_MARCHE_OFFRE"
  | "PILIER2_MARCHE_CONCURRENCE"
  | "PILIER2_POSITIONNEMENT"
  | "PILIER2_BESOINS"
  | "PILIER2_EQUIPEMENT"
  | "PILIER2_MOTIF_TECHNIQUE"
  | "PILIER2_ADOSSEMENT"
  | "PILIER2_H1_PRODUCTION"
  | "PILIER2_H1_CHARGES"
  | "PILIER2_H1_CEP"
  | "PILIER2_H2_PRODUCTION"
  | "PILIER2_H2_CHARGES"
  | "PILIER2_H2_CEP"
  | "PILIER2_CEP_COMMENTAIRE"
  | "PILIER2_RENTABILITE_BANQUE"
  | "PILIER2_SIMULATION_FINANCEMENT"
  | "PILIER3_RISQUES"
  | "PILIER3_SURETES"
  | "CONCLUSION_POINTS_FORTS"
  | "CONCLUSION_POINTS_FAIBLES"
  | "CONCLUSION_OPPORTUNITES"
  | "CONCLUSION_ARTICULATION"
  | "CONCLUSION_FOURNISSEUR"
  | "CONCLUSION_CONDITIONS_ACQUISITION"
  | "OBSERVATIONS_REPONSES"
  | "ANNEXE_PAYEUR_BILAN"
  | "ANNEXE_PAYEUR_COMPTE_RESULTAT"
  | "ANNEXE_LISTE_CLIENTS";

/** One uploaded figure of an IMAGE-type section (metadata; the binary has its own endpoint). */
export interface FaSectionImage {
  id: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  caption: string | null;
  uploadedAt: string;
}

/**
 * One section of a case's FA, resolved for display. `contentJson` and
 * `updatedAt` stay null for COMPUTED/BOUND sections (never persisted) and for
 * an editable section nothing has been saved to yet. `defaultContentJson`
 * carries the prefill for sections that start populated (e.g. §4.1's risk
 * matrix); `images` is filled for IMAGE sections only.
 */
export interface FaSection {
  key: FaSectionKey;
  pilier: FaPilier;
  type: FaSectionType;
  label: string;
  contentJson: string | null;
  updatedAt: string | null;
  defaultContentJson: string | null;
  images: FaSectionImage[];
  /** Filled only when the dossier needs it; left empty, the export leaves it out. */
  optional: boolean;
}

export const faSectionContentSchema = z.object({
  contentJson: z.string().max(200000, "Texte trop long").optional(),
});

export type FaSectionContentInput = z.infer<typeof faSectionContentSchema>;

/**
 * The canonical content JSON shapes per section type (mirrored by the backend
 * export renderer — docs/nimba-fa-document-spec.md). All values are free text;
 * the analyst types amounts exactly as they must print.
 */
export interface FaTableContent {
  narrative?: string;
  rows: Record<string, string>[];
  commentaire?: string;
}

export interface FaFlexTableContent {
  narrative?: string;
  columns: string[];
  rows: string[][];
  commentaire?: string;
}

export interface FaFinancialLine {
  label: string;
  values: string[];
}

export interface FaFinancialContent {
  years: string[];
  lines: FaFinancialLine[];
  commentaire?: string;
}

/** The ratio synthesis: computed figures, only the observation per ratio is typed. */
export interface FaRatiosContent {
  observations: Partial<Record<FaRatioCode, string>>;
}

/** The analyst's answer per observation, keyed by observation id. */
export interface FaObservationsContent {
  reponses: Record<string, string>;
}

export type FaRatioCode =
  | "IMMOBILISATION"
  | "ENDETTEMENT"
  | "RENDEMENT_ACTIFS"
  | "LIQUIDITE_GENERALE"
  | "CROISSANCE_ACTIVITE";

/** One ratio of the synthesis, computed by the API from the captured bilan and compte de résultat. */
export interface FaRatio {
  code: FaRatioCode;
  designation: string;
  methode: string;
  norme: string;
  valeurPct: number | null;
  /** Whether the value meets the norm; null when a figure it needs is missing. */
  conforme: boolean | null;
}

/** One observation of the DCM or the comité, with the analyst's saved answer. */
export interface FaObservation {
  id: string;
  source: "DCM" | "COMITE";
  observation: string;
  occurredAt: string;
  reponse: string | null;
}

/** One ratio norm as the admin sees it (the bank's usual value and the one in force). */
export interface FaRatioNorm {
  code: FaRatioCode;
  designation: string;
  comparator: "SUPERIEUR" | "INFERIEUR";
  defaultThreshold: number;
  threshold: number;
}

export interface FaImageContent {
  narrative?: string;
  commentaire?: string;
}
