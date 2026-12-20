import { formatDate } from "@/lib/format";
import type { LicenceStatus } from "./schema";

/** One plain sentence on where the licence stands, or null when there is nothing to say. */
export function licenceNotice(status: LicenceStatus): { tone: "info" | "danger"; text: string } | null {
  switch (status.mode) {
    case "TRIAL":
      return { tone: "info", text: `Nimba est en période d’essai jusqu’au ${formatDate(status.endsOn, "long")}.` };
    case "ACTIVE":
      return status.warning
        ? { tone: "info", text: `La licence de Nimba prend fin le ${formatDate(status.validUntil, "long")}.` }
        : null;
    case "GRACE":
      return {
        tone: "danger",
        text: `La licence de Nimba a pris fin le ${formatDate(status.validUntil, "long")}. Nimba reste utilisable jusqu’au ${formatDate(status.endsOn, "long")}, puis passera en lecture seule.`,
      };
    case "READ_ONLY":
      return {
        tone: "danger",
        text: `${status.licenceId ? "La licence a pris fin" : "La période d’essai est terminée"} : Nimba est en lecture seule depuis le ${formatDate(status.readOnlySince, "long")}. Les dossiers restent consultables.`,
      };
    default:
      return null;
  }
}

export const LICENCE_MODE_LABELS: Record<LicenceStatus["mode"], string> = {
  UNMANAGED: "Non gérée",
  TRIAL: "Période d’essai",
  ACTIVE: "Active",
  GRACE: "Période de grâce",
  READ_ONLY: "Lecture seule",
};
