"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { creditCaseKeys } from "@/components/modules/credit-case";
import { workflowKeys } from "@/components/modules/workflow";
import { useApiMutation } from "@/lib/mutation";
import { QUERY_SCOPES } from "@/lib/query-keys";
import {
  addSignedPiece,
  closeDossier,
  confirmSetup,
  declareSigned,
  deleteSignedPiece,
  deleteSignedPieceScan,
  getFollowUp,
  openSignature,
  renameSignedPiece,
  returnSignedPieces,
  uploadSignedPieceScan,
} from "./follow-up.service";
import type { FollowUpState } from "./schema";

export const followUpKeys = {
  all: [QUERY_SCOPES.followUp] as const,
  detail: (caseId: string) => [QUERY_SCOPES.followUp, caseId] as const,
};

export function useFollowUp(caseId: string) {
  return useQuery({ queryKey: followUpKeys.detail(caseId), queryFn: () => getFollowUp(caseId) });
}

/**
 * One follow-up write. Every endpoint answers with the new state, written
 * straight into the cache; a step that moves the dossier also refreshes the
 * workflow (timeline, queues) and the dossier lists.
 */
function useFollowUpMutation<TVariables>(
  caseId: string,
  mutationFn: (variables: TVariables) => Promise<FollowUpState>,
  options: { successToast?: string; movesDossier?: boolean } = {},
) {
  const queryClient = useQueryClient();
  return useApiMutation({
    mutationFn,
    successToast: options.successToast,
    invalidate: options.movesDossier
      ? [workflowKeys.state(caseId), workflowKeys.queue(), creditCaseKeys.detail(caseId), creditCaseKeys.lists()]
      : [],
    onSuccess: (data) => queryClient.setQueryData(followUpKeys.detail(caseId), data),
  });
}

export function useOpenSignature(caseId: string) {
  return useFollowUpMutation<void>(caseId, () => openSignature(caseId), { successToast: "Signature ouverte", movesDossier: true });
}

export function useAddSignedPiece(caseId: string) {
  return useFollowUpMutation(caseId, (label: string) => addSignedPiece(caseId, label), { successToast: "Pièce ajoutée" });
}

export function useRenameSignedPiece(caseId: string) {
  return useFollowUpMutation(caseId, ({ pieceId, label }: { pieceId: string; label: string }) =>
    renameSignedPiece(caseId, pieceId, label),
  );
}

export function useDeleteSignedPiece(caseId: string) {
  return useFollowUpMutation(caseId, (pieceId: string) => deleteSignedPiece(caseId, pieceId), {
    successToast: "Pièce retirée",
  });
}

export function useUploadSignedPieceScan(caseId: string) {
  return useFollowUpMutation(caseId, ({ pieceId, file }: { pieceId: string; file: File }) =>
    uploadSignedPieceScan(caseId, pieceId, file),
  );
}

export function useDeleteSignedPieceScan(caseId: string) {
  return useFollowUpMutation(caseId, (pieceId: string) => deleteSignedPieceScan(caseId, pieceId), {
    successToast: "Scan retiré",
  });
}

export function useDeclareSigned(caseId: string) {
  return useFollowUpMutation<void>(caseId, () => declareSigned(caseId), {
    successToast: "Dossier déclaré signé, transmis à la DCM",
    movesDossier: true,
  });
}

export function useReturnSignedPieces(caseId: string) {
  return useFollowUpMutation(caseId, (comment: string) => returnSignedPieces(caseId, comment), {
    successToast: "Pièces renvoyées à la DRI",
    movesDossier: true,
  });
}

export function useConfirmSetup(caseId: string) {
  return useFollowUpMutation(caseId, (date: string) => confirmSetup(caseId, date), {
    successToast: "Mise en place confirmée",
    movesDossier: true,
  });
}

export function useCloseDossier(caseId: string) {
  return useFollowUpMutation(caseId, ({ date, note }: { date: string; note: string }) => closeDossier(caseId, date, note), {
    successToast: "Dossier clôturé",
    movesDossier: true,
  });
}
