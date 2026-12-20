"use client";

import { useQuery } from "@tanstack/react-query";
import { useApiMutation } from "@/lib/mutation";
import { QUERY_SCOPES } from "@/lib/query-keys";
import { getLicence, installLicence } from "./licence.service";
import type { InstallLicenceInput } from "./schema";

export const licenceKeys = {
  status: [QUERY_SCOPES.licence] as const,
};

/** The licence status, checked again every 30 minutes so the banner follows the date. */
export function useLicence() {
  return useQuery({
    queryKey: licenceKeys.status,
    queryFn: getLicence,
    staleTime: 5 * 60_000,
    refetchInterval: 30 * 60_000,
  });
}

/** Installs a licence; every view of the status refreshes. */
export function useInstallLicence() {
  return useApiMutation({
    mutationFn: (input: InstallLicenceInput) => installLicence(input),
    invalidate: [licenceKeys.status, ["admin-stats", "users"]],
    successToast: "Licence installée",
    errorToast: true,
  });
}
