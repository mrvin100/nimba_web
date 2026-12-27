import { z } from "zod";

/** A supplier (concessionnaire) of leased equipment, entered once and reused by every dossier. */
export interface Supplier {
  id: string;
  raisonSociale: string;
  formeJuridique: string | null;
  capitalSocial: string | null;
  siegeSocial: string | null;
  rccm: string | null;
  representantNom: string | null;
  representantFonction: string | null;
  createdAt: string;
  updatedAt: string;
}

export const supplierSchema = z.object({
  raisonSociale: z.string().trim().min(1, "La raison sociale est requise").max(200, "200 caractères maximum"),
  formeJuridique: z.string().max(100, "100 caractères maximum").optional(),
  capitalSocial: z.string().max(100, "100 caractères maximum").optional(),
  siegeSocial: z.string().max(300, "300 caractères maximum").optional(),
  rccm: z.string().max(100, "100 caractères maximum").optional(),
  representantNom: z.string().max(200, "200 caractères maximum").optional(),
  representantFonction: z.string().max(100, "100 caractères maximum").optional(),
});

export type SupplierInput = z.infer<typeof supplierSchema>;
