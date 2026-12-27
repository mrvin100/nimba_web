import { z } from "zod";
import type { Client } from "@/components/modules/client";
import type { Supplier } from "@/components/modules/supplier";

export type LeasingOrderKind = "BON_COMMANDE" | "BON_A_LIVRER";

/** URL segment and label of each bon. */
export const LEASING_ORDER_KINDS: Record<LeasingOrderKind, { path: "commande" | "livraison"; title: string }> = {
  BON_COMMANDE: { path: "commande", title: "Bon de commande" },
  BON_A_LIVRER: { path: "livraison", title: "Bon à livrer" },
};

export interface OrderSignatory {
  nom: string;
  titre: string;
  civilite: string | null;
}

/**
 * A dossier's bon de commande or bon à livrer. The parties are read from their
 * single entry: the client record, the supplier referential and the dossier's
 * contract number.
 */
export interface LeasingOrder {
  id: string;
  creditCaseId: string;
  kind: LeasingOrderKind;
  materiel: string;
  dateLivraison: string | null;
  prixTtc: number | null;
  conditionsReglement: string | null;
  documentDate: string;
  signataire1: OrderSignatory;
  signataire2: OrderSignatory;
  createdAt: string;
  updatedAt: string;
  caseNumber: string;
  currency: string;
  numeroContratLeasing: string | null;
  client: Client;
  supplier: Supplier | null;
}

const signatorySchema = z.object({
  nom: z.string().trim().min(1, "Le nom du signataire est requis").max(150, "150 caractères maximum"),
  titre: z.string().trim().min(1, "Le titre du signataire est requis").max(150, "150 caractères maximum"),
  civilite: z.string().max(20).optional(),
});

export const leasingOrderSchema = z.object({
  numeroContratLeasing: z.string().max(50, "50 caractères maximum").optional(),
  supplierId: z.string().nullable().optional(),
  materiel: z.string().trim().min(1, "Le matériel est requis").max(500, "500 caractères maximum"),
  dateLivraison: z.string().date("Date invalide").optional().or(z.literal("")),
  prixTtc: z.coerce.number().min(0, "Doit être positif").optional(),
  conditionsReglement: z.string().max(2000, "2000 caractères maximum").optional(),
  documentDate: z.string().date("Date invalide"),
  signataire1: signatorySchema,
  signataire2: signatorySchema,
});

export type LeasingOrderInput = z.infer<typeof leasingOrderSchema>;
