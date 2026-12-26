"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { creditCaseKeys } from "@/components/modules/credit-case";
import { useApiMutation } from "@/lib/mutation";
import { QUERY_SCOPES } from "@/lib/query-keys";
import { getLeasingOrder, saveLeasingOrder } from "./leasing-order.service";
import { LEASING_ORDER_KINDS, type LeasingOrderInput, type LeasingOrderKind } from "./schema";

export const leasingOrderKeys = {
  all: [QUERY_SCOPES.leasingOrders] as const,
  detail: (caseId: string, kind: LeasingOrderKind) => [QUERY_SCOPES.leasingOrders, caseId, kind] as const,
  case: (caseId: string) => [QUERY_SCOPES.leasingOrders, caseId] as const,
};

/** The dossier's bon of that kind; a 404 (none yet) resolves to `null`. */
export function useLeasingOrder(caseId: string, kind: LeasingOrderKind) {
  return useQuery({
    queryKey: leasingOrderKeys.detail(caseId, kind),
    queryFn: () => getLeasingOrder(caseId, kind).catch(() => null),
  });
}

/**
 * Saves a bon. The contract number and the supplier it carries are the
 * dossier's own values, so the dossier and the other bon are refreshed too.
 */
export function useSaveLeasingOrder(caseId: string, kind: LeasingOrderKind) {
  const queryClient = useQueryClient();
  return useApiMutation({
    mutationFn: (input: LeasingOrderInput) => saveLeasingOrder(caseId, kind, input),
    successToast: `${LEASING_ORDER_KINDS[kind].title} enregistré`,
    invalidate: [creditCaseKeys.detail(caseId), leasingOrderKeys.case(caseId)],
    onSuccess: (data) => queryClient.setQueryData(leasingOrderKeys.detail(caseId, kind), data),
  });
}
