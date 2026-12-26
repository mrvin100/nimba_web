import { api } from "@/lib/api-client";
import { env } from "@/lib/env";
import { LEASING_ORDER_KINDS, type LeasingOrder, type LeasingOrderInput, type LeasingOrderKind } from "./schema";

const basePath = (caseId: string, kind: LeasingOrderKind) => `credit-cases/${caseId}/bons/${LEASING_ORDER_KINDS[kind].path}`;

/** The dossier's bon of that kind; throws a 404 ApiError while none has been generated. */
export function getLeasingOrder(caseId: string, kind: LeasingOrderKind): Promise<LeasingOrder> {
  return api.get(basePath(caseId, kind)).json<LeasingOrder>();
}

/** Creates or replaces the bon (409 until the PV is finalized). */
export function saveLeasingOrder(caseId: string, kind: LeasingOrderKind, input: LeasingOrderInput): Promise<LeasingOrder> {
  const blankToNull = (value: string | undefined) => value?.trim() || null;
  const body = {
    ...input,
    numeroContratLeasing: blankToNull(input.numeroContratLeasing),
    supplierId: input.supplierId ?? null,
    dateLivraison: blankToNull(input.dateLivraison),
    prixTtc: input.prixTtc ?? null,
    conditionsReglement: kind === "BON_COMMANDE" ? blankToNull(input.conditionsReglement) : null,
    signataire1: { ...input.signataire1, civilite: blankToNull(input.signataire1.civilite) },
    signataire2: { ...input.signataire2, civilite: blankToNull(input.signataire2.civilite) },
  };
  return api.put(basePath(caseId, kind), { json: body }).json<LeasingOrder>();
}

/** Same-origin URL of the bon's Word export. */
export function leasingOrderDocxExportPath(caseId: string, kind: LeasingOrderKind): string {
  return `${env.apiBasePath}/${basePath(caseId, kind)}/export/docx`;
}
