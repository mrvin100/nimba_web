import { z } from "zod";
import type { GuaranteeConvention } from "@/components/modules/credit-case";
import type { PvGuaranteeSnapshot } from "@/components/modules/pv";
import type { ScheduleSummary } from "@/components/modules/analysis-sheet";

export interface NoticeSignatory {
  nom: string;
  titre: string;
  civilite: string | null;
}

/**
 * A dossier's notification de financement. The decision it notifies
 * (articulation, garanties, conditions de banque) is read from the finalized
 * PV; the letter's own data is entered on it. `objetFinancement` and
 * `conventionGaranties` are the dossier's own values, frozen on the letter.
 */
export interface FinancingNotice {
  id: string;
  creditCaseId: string;
  reference: string | null;
  noticeDate: string;
  destinataireFonction: string;
  destinataireCivilite: string | null;
  objetFinancement: string | null;
  conventionGaranties: GuaranteeConvention | null;
  signataire1: NoticeSignatory;
  signataire2: NoticeSignatory;
  createdAt: string;
  updatedAt: string;
  caseNumber: string;
  clientName: string;
  currency: string;
  articulation: ScheduleSummary;
  garanties: PvGuaranteeSnapshot[];
  conditionsDeBanque: {
    tauxInteretPct: number | null;
    fraisMiseEnPlacePct: number | null;
    comEngagementPct: number | null;
    fraisEtudesPct: number | null;
    valeurResiduellePct: number | null;
    fraisDivers: string | null;
  };
}

const signatorySchema = z.object({
  nom: z.string().trim().min(1, "Le nom du signataire est requis").max(150, "150 caractères maximum"),
  titre: z.string().trim().min(1, "Le titre du signataire est requis").max(150, "150 caractères maximum"),
  civilite: z.string().max(20).optional(),
});

export const financingNoticeSchema = z.object({
  reference: z.string().max(100, "100 caractères maximum").optional(),
  noticeDate: z.string().date("Date invalide"),
  destinataireFonction: z.string().trim().min(1, "La fonction du destinataire est requise").max(100, "100 caractères maximum"),
  destinataireCivilite: z.string().max(20).optional(),
  objetFinancement: z.string().max(500, "500 caractères maximum").optional(),
  conventionGaranties: z.enum(["SOUS_SEING_PRIVE", "NOTARIEE"]).nullable().optional(),
  signataire1: signatorySchema,
  signataire2: signatorySchema,
});

export type FinancingNoticeInput = z.infer<typeof financingNoticeSchema>;
