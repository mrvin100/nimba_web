import { z } from "zod";

export type LicenceMode = "UNMANAGED" | "TRIAL" | "ACTIVE" | "GRACE" | "READ_ONLY";

/** Where the installation stands with its licence (the server works it out offline). */
export interface LicenceStatus {
  mode: LicenceMode;
  readOnly: boolean;
  /** True when users should be told the end is near (always during trial and grace). */
  warning: boolean;
  /** Last day of the trial, the licence or its grace period. */
  endsOn: string | null;
  daysLeft: number | null;
  /** First read-only day. */
  readOnlySince: string | null;
  licenceId: string | null;
  holder: string | null;
  validFrom: string | null;
  validUntil: string | null;
  maxUsers: number | null;
}

export const installLicenceSchema = z.object({
  token: z.string().trim().min(1, "Collez le texte de la licence ou choisissez son fichier").max(4000, "Ce texte est trop long pour une licence"),
});

export type InstallLicenceInput = z.infer<typeof installLicenceSchema>;
