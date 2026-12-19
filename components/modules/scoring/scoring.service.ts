import { api } from "@/lib/api-client";
import type { DrcScore, DrcScoreInput, DrcScoring } from "./schema";

const basePath = (caseId: string) => `credit-cases/${caseId}/drc-scores`;

/** The dossier's DRC scorings (newest first) and whether the viewer may score now. */
export function getDrcScoring(caseId: string): Promise<DrcScoring> {
  return api.get(basePath(caseId)).json<DrcScoring>();
}

/** Records a new scoring version (DRC only, during its analysis). */
export function scoreDossier(caseId: string, input: DrcScoreInput): Promise<DrcScore> {
  return api.post(basePath(caseId), { json: input }).json<DrcScore>();
}
