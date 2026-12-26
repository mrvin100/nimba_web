"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useApiMutation } from "@/lib/mutation";
import { QUERY_SCOPES, queryKeys } from "@/lib/query-keys";
import { usePagedQuery } from "@/lib/use-paged-query";
import {
  archiveCreditCase,
  createCreditCase,
  deleteCreditCase,
  getCreditCase,
  listCaseTypes,
  listCreditCases,
  resetCaseDocument,
  unarchiveCreditCase,
  updateConditionsDeBanque,
  updateFinancingDetails,
  updateCreditCase,
  type ResettableDocument,
} from "./credit-case.service";
import type { CaseFormInput, CaseListFilter, ConditionsDeBanqueInput, FinancingDetailsInput, ProductType } from "./schema";

/** Query keys for the credit-case domain (single source for cache invalidation). */
export const creditCaseKeys = queryKeys<CaseListFilter>("credit-cases");

/**
 * Every selectable dossier type (drives the create form's type picker). Backend
 * reference data that only changes with a deploy, so it is fetched once and kept
 * fresh for the session rather than refetched like case data.
 */
export function useCaseTypes() {
  return useQuery({
    queryKey: [...creditCaseKeys.all, "types"],
    queryFn: listCaseTypes,
    staleTime: Infinity,
  });
}

/** Paginated list of credit cases (server state); archived ones are hidden by default. */
export function useCreditCases(page: number, size = 20, filter: CaseListFilter = "active", enabled = true) {
  return usePagedQuery({
    keys: creditCaseKeys,
    page,
    size,
    filters: filter,
    fetch: (p, s) => listCreditCases(p, s, filter),
    enabled,
  });
}

/** Every dossier of one client (the client 360 view), newest first — active and archived alike. */
export function useClientCreditCases(clientId: string) {
  return useQuery({
    queryKey: [...creditCaseKeys.lists(), "by-client", clientId],
    queryFn: () => listCreditCases(0, 100, "all", { clientId }),
    enabled: Boolean(clientId),
  });
}

/** One product family's registre (active dossiers of that product), paginated. */
export function useProductRegistre(productType: ProductType, page: number, size = 20) {
  return useQuery({
    queryKey: [...creditCaseKeys.lists(), "by-product", productType, page, size],
    queryFn: () => listCreditCases(page, size, "active", { productType }),
  });
}

/** A single credit case by id (server state). */
export function useCreditCase(id: string) {
  return useQuery({
    queryKey: creditCaseKeys.detail(id),
    queryFn: () => getCreditCase(id),
  });
}

/** The dossier's currency code (e.g. GNF), from the cached case; undefined while it loads. */
export function useCaseCurrency(id: string): string | undefined {
  return useCreditCase(id).data?.currency;
}

/** Creates a credit case; refreshes the list and confirms with the case number. */
export function useCreateCreditCase() {
  return useApiMutation({
    mutationFn: createCreditCase,
    invalidate: [creditCaseKeys.all],
    successToast: (created) => `Dossier ${created.caseNumber} créé`,
  });
}

/** Updates a case; refreshes its detail and the list. */
export function useUpdateCreditCase(id: string) {
  const queryClient = useQueryClient();
  return useApiMutation({
    mutationFn: (input: CaseFormInput) => updateCreditCase(id, input),
    invalidate: [creditCaseKeys.lists()],
    successToast: "Dossier mis à jour",
    onSuccess: (data) => {
      queryClient.setQueryData(creditCaseKeys.detail(id), data);
    },
  });
}

/** Replaces a case's conditions-de-banque details; refreshes its detail. */
export function useUpdateConditionsDeBanque(id: string) {
  const queryClient = useQueryClient();
  return useApiMutation({
    mutationFn: (input: ConditionsDeBanqueInput) => updateConditionsDeBanque(id, input),
    successToast: "Conditions de banque enregistrées",
    onSuccess: (data) => {
      queryClient.setQueryData(creditCaseKeys.detail(id), data);
    },
  });
}

/** Replaces a case's financing details (objet, convention des garanties); refreshes its detail. */
export function useUpdateFinancingDetails(id: string) {
  const queryClient = useQueryClient();
  return useApiMutation({
    mutationFn: (input: FinancingDetailsInput) => updateFinancingDetails(id, input),
    successToast: "Détails du financement enregistrés",
    onSuccess: (data) => {
      queryClient.setQueryData(creditCaseKeys.detail(id), data);
    },
  });
}

/**
 * Archives or restores a case (admin act). One mutation for the pair: the row
 * menu offers exactly one of the two depending on the case's current state.
 */
export function useArchiveCreditCase() {
  const queryClient = useQueryClient();
  return useApiMutation({
    mutationFn: ({ id, archive }: { id: string; archive: boolean }) =>
      archive ? archiveCreditCase(id) : unarchiveCreditCase(id),
    invalidate: [creditCaseKeys.lists()],
    successToast: (data) => `Dossier ${data.caseNumber} ${data.archivedAt ? "archivé" : "restauré"}`,
    errorToast: true,
    onSuccess: (data) => {
      queryClient.setQueryData(creditCaseKeys.detail(data.id), data);
    },
  });
}

/** Definitively deletes a case with everything attached to it (admin act). */
export function useDeleteCreditCase() {
  return useApiMutation({
    mutationFn: (id: string) => deleteCreditCase(id),
    invalidate: [creditCaseKeys.all],
    successToast: "Dossier supprimé",
    errorToast: true,
  });
}

/**
 * Wipes one document of a BROUILLON dossier (Settings tab critical action).
 * Every module scope the reset may touch is refetched — the FA reset also
 * clears its review threads, so the review scope is included.
 */
export function useResetCaseDocument(caseId: string) {
  return useApiMutation({
    mutationFn: (document: ResettableDocument) => resetCaseDocument(caseId, document),
    invalidate: [
      creditCaseKeys.detail(caseId),
      [QUERY_SCOPES.amortization],
      [QUERY_SCOPES.analysisSheet, caseId],
      [QUERY_SCOPES.guarantee, caseId],
      [QUERY_SCOPES.pv, caseId],
      [QUERY_SCOPES.fmp, caseId],
      [QUERY_SCOPES.review, caseId],
      [QUERY_SCOPES.workflow],
    ],
    successToast: "Document réinitialisé",
    errorToast: true,
  });
}
