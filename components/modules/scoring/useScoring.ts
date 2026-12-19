"use client";

import { useQuery } from "@tanstack/react-query";
import { useApiMutation } from "@/lib/mutation";
import { QUERY_SCOPES } from "@/lib/query-keys";
import { getDrcScoring, scoreDossier } from "./scoring.service";
import type { DrcScoreInput } from "./schema";

export const scoringKeys = {
  all: [QUERY_SCOPES.scoring] as const,
  detail: (caseId: string) => [QUERY_SCOPES.scoring, caseId] as const,
};

/** The dossier's DRC scorings. */
export function useDrcScoring(caseId: string) {
  return useQuery({
    queryKey: scoringKeys.detail(caseId),
    queryFn: () => getDrcScoring(caseId),
  });
}

/** Records a new scoring; refreshes the list. */
export function useScoreDossier(caseId: string) {
  return useApiMutation({
    mutationFn: (input: DrcScoreInput) => scoreDossier(caseId, input),
    invalidate: [scoringKeys.detail(caseId)],
    successToast: "Notation enregistrée",
    errorToast: true,
  });
}
