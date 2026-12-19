"use client";

import { useQuery } from "@tanstack/react-query";
import { useApiMutation } from "@/lib/mutation";
import { QUERY_SCOPES } from "@/lib/query-keys";
import { creditCaseKeys } from "@/components/modules/credit-case";
import {
  generateTrades,
  getAmortizationOverview,
  getAmortizationTable,
  getLatestSchedule,
  listTrades,
  previewSchedule,
  uploadSchedule,
} from "./amortization-schedule.service";
import type { OffsetsInput, OverviewRange, PaymentStatus, TableSort } from "./schema";

/** Every amortization cache key, in one object on the module's central scope. */
export const amortizationKeys = {
  all: [QUERY_SCOPES.amortization] as const,
  trades: (caseId: string) => [QUERY_SCOPES.amortization, "trades", caseId] as const,
  schedule: (caseId: string) => [QUERY_SCOPES.amortization, "schedule", caseId] as const,
  overview: (caseId: string, range: OverviewRange) => [QUERY_SCOPES.amortization, "overview", caseId, range] as const,
  table: (caseId: string, page: number, size: number, status?: PaymentStatus, sort?: TableSort) =>
    [QUERY_SCOPES.amortization, "table", caseId, page, size, status ?? "all", sort ?? "default"] as const,
};

/** The active generation's trades for a case (server state). */
export function useTrades(caseId: string) {
  return useQuery({
    queryKey: amortizationKeys.trades(caseId),
    queryFn: () => listTrades(caseId),
  });
}

/**
 * Server-computed overview of the latest schedule. A 404 (nothing imported yet)
 * resolves to `null` — the screen simply hides the section, it is not an error.
 */
export function useAmortizationOverview(caseId: string, range: OverviewRange = {}) {
  return useQuery({
    queryKey: amortizationKeys.overview(caseId, range),
    queryFn: () => getAmortizationOverview(caseId, range).catch(() => null),
  });
}

/**
 * The case's schedule state (latest version + trades freshness) — the server
 * truth the échéancier panel derives its workflow from. A 404 (nothing imported
 * yet) resolves to `null`, matching the overview's semantics.
 */
export function useLatestSchedule(caseId: string) {
  return useQuery({
    queryKey: amortizationKeys.schedule(caseId),
    queryFn: () => getLatestSchedule(caseId).catch(() => null),
  });
}

/** Detailed table page; `enabled=false` until the user expands the section (lazy). */
export function useAmortizationTable(
  caseId: string,
  params: { page: number; size: number; status?: PaymentStatus; sort?: TableSort },
  enabled: boolean,
) {
  return useQuery({
    queryKey: amortizationKeys.table(caseId, params.page, params.size, params.status, params.sort),
    queryFn: () => getAmortizationTable(caseId, params),
    enabled,
  });
}

/** Previews an uploaded CSV (no persistence); an unreadable file is toasted. */
export function usePreviewSchedule(caseId: string) {
  return useApiMutation({
    mutationFn: ({ file, sheet }: { file: File; sheet?: string }) => previewSchedule(caseId, file, sheet),
    errorToast: true,
  });
}

/** Persists a schedule definitively and reports the outcome. */
export function useUploadSchedule(caseId: string) {
  return useApiMutation({
    mutationFn: ({ file, offsets, sheet }: { file: File; offsets: OffsetsInput; sheet?: string }) =>
      uploadSchedule(caseId, file, offsets, sheet),
    invalidate: [amortizationKeys.all],
    successToast: (result) => `Échéancier importé (version ${result.versionNumber}, ${result.lineCount} lignes)`,
    errorToast: true,
  });
}

/** Generates trades, refreshes the trades list and the case (its status changes), and confirms. */
export function useGenerateTrades(caseId: string) {
  return useApiMutation({
    mutationFn: () => generateTrades(caseId),
    invalidate: [amortizationKeys.all, creditCaseKeys.all],
    successToast: "Traités générés",
    errorToast: true,
  });
}
