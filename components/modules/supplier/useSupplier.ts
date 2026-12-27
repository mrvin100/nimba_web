"use client";

import { useQuery } from "@tanstack/react-query";
import { useApiMutation } from "@/lib/mutation";
import { QUERY_SCOPES } from "@/lib/query-keys";
import { createSupplier, listSuppliers, updateSupplier } from "./supplier.service";
import type { SupplierInput } from "./schema";

export const supplierKeys = {
  all: [QUERY_SCOPES.suppliers] as const,
};

export function useSuppliers() {
  return useQuery({ queryKey: supplierKeys.all, queryFn: listSuppliers });
}

/** Creates a supplier, or replaces one's details when [id] is given. */
export function useSaveSupplier(id?: string) {
  return useApiMutation({
    mutationFn: (input: SupplierInput) => (id ? updateSupplier(id, input) : createSupplier(input)),
    successToast: id ? "Fournisseur enregistré" : "Fournisseur ajouté",
    invalidate: [supplierKeys.all],
  });
}
