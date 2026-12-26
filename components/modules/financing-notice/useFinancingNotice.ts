"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { creditCaseKeys } from "@/components/modules/credit-case";
import { useApiMutation } from "@/lib/mutation";
import { QUERY_SCOPES } from "@/lib/query-keys";
import { createFinancingNotice, getFinancingNotice, updateFinancingNotice } from "./financing-notice.service";
import type { FinancingNoticeInput } from "./schema";

export const financingNoticeKeys = {
  all: [QUERY_SCOPES.financingNotice] as const,
  detail: (caseId: string) => [QUERY_SCOPES.financingNotice, caseId] as const,
};

/** The case's notification de financement. A 404 (none generated yet) resolves to `null`, like the FMP. */
export function useFinancingNotice(caseId: string) {
  return useQuery({
    queryKey: financingNoticeKeys.detail(caseId),
    queryFn: () => getFinancingNotice(caseId).catch(() => null),
  });
}

/**
 * Generates or edits the letter. The objet and the convention it carries are
 * the dossier's own values, so the dossier is refreshed too.
 */
export function useSaveFinancingNotice(caseId: string, mode: "create" | "update") {
  const queryClient = useQueryClient();
  return useApiMutation({
    mutationFn: (input: FinancingNoticeInput) =>
      mode === "create" ? createFinancingNotice(caseId, input) : updateFinancingNotice(caseId, input),
    successToast: mode === "create" ? "Notification de financement générée" : "Notification de financement enregistrée",
    invalidate: [creditCaseKeys.detail(caseId)],
    onSuccess: (data) => queryClient.setQueryData(financingNoticeKeys.detail(caseId), data),
  });
}
