import type { WorkflowStatus } from "@/components/modules/workflow";

/** One piece the DRI collects from the client after the comité; received once its scan is attached. */
export interface SignedPiece {
  id: string;
  label: string;
  position: number;
  received: boolean;
  fileName: string | null;
  contentType: string | null;
  sizeBytes: number | null;
  receivedAt: string | null;
  receivedByName: string | null;
}

export interface FollowUpStep {
  date: string;
  byName: string | null;
  note: string | null;
}

export interface RepaymentLine {
  numero: string;
  date: string | null;
  loyerTtc: number;
  capital: number;
  interet: number;
  capitalRestantDu: number | null;
  /** The échéance's date is today or earlier. */
  echue: boolean;
}

/** The planned échéancier from the TA, read against today's date. */
export interface Repayment {
  echeancesTotal: number;
  echeancesEchues: number;
  prochaineEcheance: RepaymentLine | null;
  capitalRestantDu: number | null;
  lignes: RepaymentLine[];
}

/** Where the dossier stands after the comité, and what the caller may do (server-computed). */
export interface FollowUpState {
  creditCaseId: string;
  status: WorkflowStatus;
  pvFinal: boolean;
  fmpGenerated: boolean;
  pieces: SignedPiece[];
  missingScans: string[];
  canOpenSignature: boolean;
  canEditPieces: boolean;
  canDeclareSigned: boolean;
  canReview: boolean;
  canConfirmSetup: boolean;
  canClose: boolean;
  miseEnPlace: FollowUpStep | null;
  cloture: FollowUpStep | null;
  repayment: Repayment | null;
}

/** The after-comité stages, in order, as the progress line shows them. */
export const FOLLOW_UP_STAGES: readonly { status: WorkflowStatus; label: string }[] = [
  { status: "EN_SIGNATURE", label: "Pièces signées" },
  { status: "SIGNE", label: "Vérification DCM" },
  { status: "EN_COURS", label: "Remboursement" },
  { status: "CLOTURE", label: "Clôturé" },
];
