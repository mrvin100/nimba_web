import { api } from "@/lib/api-client";
import { env } from "@/lib/env";
import type { FinancingNotice, FinancingNoticeInput } from "./schema";

const basePath = (caseId: string) => `credit-cases/${caseId}/notification`;

function toBody(input: FinancingNoticeInput) {
  const blankToNull = (value: string | undefined) => value?.trim() || null;
  return {
    ...input,
    reference: blankToNull(input.reference),
    destinataireCivilite: blankToNull(input.destinataireCivilite),
    objetFinancement: blankToNull(input.objetFinancement),
    conventionGaranties: input.conventionGaranties ?? null,
    signataire1: { ...input.signataire1, civilite: blankToNull(input.signataire1.civilite) },
    signataire2: { ...input.signataire2, civilite: blankToNull(input.signataire2.civilite) },
  };
}

/** The case's notification de financement; throws a 404 ApiError while none has been generated yet. */
export function getFinancingNotice(caseId: string): Promise<FinancingNotice> {
  return api.get(basePath(caseId)).json<FinancingNotice>();
}

/** Generates the letter from the finalized PV (409 if the PV isn't final yet, or one already exists). */
export function createFinancingNotice(caseId: string, input: FinancingNoticeInput): Promise<FinancingNotice> {
  return api.post(basePath(caseId), { json: toBody(input) }).json<FinancingNotice>();
}

/** Edits the letter's own data (reference, date, recipient, signatories). */
export function updateFinancingNotice(caseId: string, input: FinancingNoticeInput): Promise<FinancingNotice> {
  return api.put(basePath(caseId), { json: toBody(input) }).json<FinancingNotice>();
}

/** Same-origin URL of the Word (.docx) export, used as an anchor href so the browser downloads it with the session cookie. */
export function financingNoticeDocxExportPath(caseId: string): string {
  return `${env.apiBasePath}/${basePath(caseId)}/export/docx`;
}
