import { api } from "@/lib/api-client";
import type { Supplier, SupplierInput } from "./schema";

function toBody(input: SupplierInput) {
  return Object.fromEntries(Object.entries(input).map(([key, value]) => [key, value?.trim() || null]));
}

export function listSuppliers(): Promise<Supplier[]> {
  return api.get("suppliers").json<Supplier[]>();
}

export function createSupplier(input: SupplierInput): Promise<Supplier> {
  return api.post("suppliers", { json: toBody(input) }).json<Supplier>();
}

export function updateSupplier(id: string, input: SupplierInput): Promise<Supplier> {
  return api.put(`suppliers/${id}`, { json: toBody(input) }).json<Supplier>();
}
