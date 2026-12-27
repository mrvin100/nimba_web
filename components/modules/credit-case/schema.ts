import { z } from "zod";

/** Product types offered in this phase (mirrors the backend enum). */
export const PRODUCT_TYPES = ["LEASING", "MC2_MUFFA"] as const;
export type ProductType = (typeof PRODUCT_TYPES)[number];

/** Only meaningful for LEASING — mirrors the backend enum. */
export const CONTRACT_TYPES = ["AVEC_CONTRAT", "SANS_CONTRAT"] as const;
export type ContractType = (typeof CONTRACT_TYPES)[number];

export type CreditCaseStatus = "EN_ATTENTE_AMORTISSEMENT" | "TRADES_GENERES";

/** Business labels for the codes above — never show the raw enum on screen. */
export const PRODUCT_TYPE_LABELS: Record<ProductType, string> = {
  LEASING: "Leasing",
  MC2_MUFFA: "MC2 / MUFFA",
};

export const CONTRACT_TYPE_LABELS: Record<ContractType, string> = {
  AVEC_CONTRAT: "Avec contrat",
  SANS_CONTRAT: "Sans contrat",
};

export const CREDIT_CASE_STATUS_LABELS: Record<CreditCaseStatus, string> = {
  EN_ATTENTE_AMORTISSEMENT: "En attente du tableau d'amortissement",
  TRADES_GENERES: "Traités générés",
};

/** The dossier type as one label, e.g. "Leasing avec contrat" or "MC2 / MUFFA". */
export function caseTypeLabel(productType: ProductType, contractType: ContractType | null | undefined): string {
  const product = PRODUCT_TYPE_LABELS[productType] ?? productType;
  return contractType ? `${product} ${CONTRACT_TYPE_LABELS[contractType].toLowerCase()}` : product;
}

/** Document kinds that constitute a dossier (mirrors the backend enum). */
export type DocumentKind = "TA" | "FA" | "PV" | "FMP" | "NOTIFICATION";
export type ScheduleFormat = "LEASING" | "CORE_BANKING";
export type FaVariant = "LEASING_AVEC_CONTRAT" | "LEASING_SANS_CONTRAT" | "MC2_MUFFA";

/**
 * One selectable dossier type, straight from the backend's CaseTypePolicy
 * registry (GET /credit-cases/types) — the create form never hardcodes this list.
 */
export interface CaseType {
  productType: ProductType;
  contractType: ContractType | null;
  label: string;
  requiredDocuments: DocumentKind[];
  scheduleFormat: ScheduleFormat;
  faVariant: FaVariant;
  generatesTraites: boolean;
}

/** Write-form schema (create and edit); the inferred type is the request payload. */
export const caseFormSchema = z
  .object({
    // The dossier links to an existing client (the single source of client identity);
    // the form selects one via the client picker rather than typing a free-text name.
    clientId: z.string().min(1, "Le client est requis"),
    productType: z.enum(PRODUCT_TYPES),
    contractType: z.enum(CONTRACT_TYPES).optional(),
    currency: z.string().regex(/^[A-Z]{3}$/, "Code devise à 3 lettres majuscules (ex. GNF)"),
    // The client's account number at the bank — printed on the traités. Optional:
    // the backend treats a blank value as "not captured".
    accountNumber: z.string().max(50, "50 caractères maximum").optional(),
  })
  // Mirrors the backend's CaseTypePolicy rule: a contract type is required for
  // LEASING (each of its two sub-flavors has its own FA) and forbidden otherwise.
  .refine((values) => (values.productType === "LEASING" ? values.contractType !== undefined : true), {
    message: "Le type de contrat est requis pour un dossier Leasing",
    path: ["contractType"],
  })
  .refine((values) => (values.productType === "LEASING" ? true : values.contractType === undefined), {
    message: "Le type de contrat ne s'applique pas à ce type de dossier",
    path: ["contractType"],
  });

export type CaseFormInput = z.infer<typeof caseFormSchema>;

/** Row in the dashboard list. */
export interface CreditCaseSummary {
  id: string;
  caseNumber: string;
  /** The linked client (the client module's aggregate). */
  clientId: string;
  /** The linked client's name, resolved from the client record. */
  clientName: string;
  productType: ProductType;
  contractType: ContractType | null;
  status: CreditCaseStatus;
  createdAt: string;
  /** When an administrator archived the case; null while it is active. */
  archivedAt: string | null;
}

/** List visibility filter: active (default view), archived, or everything. */
export type CaseListFilter = "active" | "archived" | "all";

/**
 * Descriptive client detail, captured once on the dossier and reused verbatim on
 * the Fiche d'analyse, the PV, and the FMP. Every field is optional supplementary
 * detail the DRI adds incrementally, never required to create the dossier.
 */
export interface ClientIdentity {
  formeJuridique: string | null;
  dateCreation: string | null;
  adressePhysique: string | null;
  activiteDeBase: string | null;
  codeNif: string | null;
  principalDirigeant: string | null;
  dateEntreeRelation: string | null;
  dateDerniereVisite: string | null;
  agence: string | null;
  gestionnaire: string | null;
  analyste: string | null;
  cotationPrecedente: string | null;
  cotationActuelle: string | null;
}

/** One "frais divers" line (label + amount) — the DRI defines the exact set per dossier. */
export interface FraisDivers {
  label: string;
  montant: number;
}

/**
 * Bank-set financing terms, captured once on the dossier and reused on the FA
 * cover/§5, the PV and the FMP. Only the terms the TA cannot derive live here —
 * 1er loyer, loyer mensuel and durée come from the imported schedule (see the
 * analysis-sheet module's `ScheduleSummary`), never re-entered.
 * `valeurResiduellePct` is a distinct, bank-set figure from the TA-derived VR
 * amount (a contractual term, independent of what a given schedule computes).
 */
export interface ConditionsDeBanque {
  tauxInteretPct: number | null;
  fraisMiseEnPlacePct: number | null;
  comEngagementPct: number | null;
  fraisEtudesPct: number | null;
  valeurResiduellePct: number | null;
  fraisDivers: FraisDivers[];
}

/** Full case (detail + create response). */
export interface CreditCase extends CreditCaseSummary {
  currency: string;
  accountNumber: string | null;
  clientIdentity: ClientIdentity;
  conditionsDeBanque: ConditionsDeBanque;
  /** What the financing is for, entered once and printed by the FA, the notification and the FMP. */
  objetFinancement: string | null;
  /** How the guarantees still to be collected are formalized. */
  conventionGaranties: GuaranteeConvention | null;
  /** The equipment's supplier, from the supplier referential. */
  supplierId: string | null;
  /** The leasing contract's number, printed on the bons de commande et à livrer. */
  numeroContratLeasing: string | null;
}

export type GuaranteeConvention = "SOUS_SEING_PRIVE" | "NOTARIEE";

export const GUARANTEE_CONVENTION_LABELS: Record<GuaranteeConvention, string> = {
  SOUS_SEING_PRIVE: "Convention sous seing privé",
  NOTARIEE: "Convention notariée",
};

/** Edit-form schema for the financing details: both optional, a blank keeps nothing. */
export const financingDetailsSchema = z.object({
  objetFinancement: z.string().max(500, "500 caractères maximum").optional(),
  conventionGaranties: z.enum(["SOUS_SEING_PRIVE", "NOTARIEE"]).nullable().optional(),
  supplierId: z.string().nullable().optional(),
  numeroContratLeasing: z.string().max(50, "50 caractères maximum").optional(),
});

export type FinancingDetailsInput = z.infer<typeof financingDetailsSchema>;

// A native <input type="date"> can hand back a malformed value (e.g. an
// over-typed year like "42026-02-01") that the backend's LocalDate parser
// rejects outright. Validate it as a real calendar date client-side so the
// user gets an inline error instead of a raw 400 from the API.
const optionalDateSchema = z.string().date("Date invalide").optional();

/** Edit-form schema for the client-identity card; every field optional, blanks mean "not captured". */
export const clientIdentitySchema = z.object({
  formeJuridique: z.string().max(100, "100 caractères maximum").optional(),
  dateCreation: optionalDateSchema,
  adressePhysique: z.string().max(300, "300 caractères maximum").optional(),
  activiteDeBase: z.string().max(300, "300 caractères maximum").optional(),
  codeNif: z.string().max(50, "50 caractères maximum").optional(),
  principalDirigeant: z.string().max(200, "200 caractères maximum").optional(),
  dateEntreeRelation: optionalDateSchema,
  dateDerniereVisite: optionalDateSchema,
  agence: z.string().max(100, "100 caractères maximum").optional(),
  gestionnaire: z.string().max(200, "200 caractères maximum").optional(),
  analyste: z.string().max(200, "200 caractères maximum").optional(),
  cotationPrecedente: z.string().max(20, "20 caractères maximum").optional(),
  cotationActuelle: z.string().max(20, "20 caractères maximum").optional(),
});

export type ClientIdentityInput = z.infer<typeof clientIdentitySchema>;

// z.coerce.number() turns a blank string into 0 rather than "absent" — the
// field's own onChange keeps a blank input as `undefined` so it never reaches
// this coercion, meaning "not captured" stays untouched by the form.
const percentSchema = z.coerce.number().min(0, "Doit être positif").max(100, "100 maximum").optional();

/** Edit-form schema for the conditions-de-banque card; percentages optional, blanks mean "not captured". */
export const conditionsDeBanqueSchema = z.object({
  tauxInteretPct: percentSchema,
  fraisMiseEnPlacePct: percentSchema,
  comEngagementPct: percentSchema,
  fraisEtudesPct: percentSchema,
  valeurResiduellePct: percentSchema,
  fraisDivers: z.array(
    z.object({
      label: z.string().min(1, "Libellé requis").max(100, "100 caractères maximum"),
      montant: z.coerce.number().min(0, "Doit être positif"),
    }),
  ),
});

export type ConditionsDeBanqueInput = z.infer<typeof conditionsDeBanqueSchema>;

export type { PagedResponse } from "@/lib/pagination";
