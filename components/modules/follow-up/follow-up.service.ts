import { api } from "@/lib/api-client";
import { env } from "@/lib/env";
import type { FollowUpState } from "./schema";

const basePath = (caseId: string) => `credit-cases/${caseId}/suivi`;

export function getFollowUp(caseId: string): Promise<FollowUpState> {
  return api.get(basePath(caseId)).json<FollowUpState>();
}

/** DCM: opens the signature for a dossier whose PV was finalized before this step existed. */
export function openSignature(caseId: string): Promise<FollowUpState> {
  return api.post(`${basePath(caseId)}/ouvrir`).json<FollowUpState>();
}

export function addSignedPiece(caseId: string, label: string): Promise<FollowUpState> {
  return api.post(`${basePath(caseId)}/pieces`, { json: { label } }).json<FollowUpState>();
}

export function renameSignedPiece(caseId: string, pieceId: string, label: string): Promise<FollowUpState> {
  return api.put(`${basePath(caseId)}/pieces/${pieceId}`, { json: { label } }).json<FollowUpState>();
}

export function deleteSignedPiece(caseId: string, pieceId: string): Promise<FollowUpState> {
  return api.delete(`${basePath(caseId)}/pieces/${pieceId}`).json<FollowUpState>();
}

export function uploadSignedPieceScan(caseId: string, pieceId: string, file: File): Promise<FollowUpState> {
  const body = new FormData();
  body.append("file", file);
  return api.post(`${basePath(caseId)}/pieces/${pieceId}/fichier`, { body }).json<FollowUpState>();
}

export function deleteSignedPieceScan(caseId: string, pieceId: string): Promise<FollowUpState> {
  return api.delete(`${basePath(caseId)}/pieces/${pieceId}/fichier`).json<FollowUpState>();
}

/** Same-origin URL of a piece's scan. */
export function signedPieceScanPath(caseId: string, pieceId: string): string {
  return `${env.apiBasePath}/${basePath(caseId)}/pieces/${pieceId}/fichier`;
}

export function declareSigned(caseId: string): Promise<FollowUpState> {
  return api.post(`${basePath(caseId)}/signe`).json<FollowUpState>();
}

export function returnSignedPieces(caseId: string, comment: string): Promise<FollowUpState> {
  return api.post(`${basePath(caseId)}/retour`, { json: { comment } }).json<FollowUpState>();
}

export function confirmSetup(caseId: string, date: string): Promise<FollowUpState> {
  return api.post(`${basePath(caseId)}/mise-en-place`, { json: { date } }).json<FollowUpState>();
}

export function closeDossier(caseId: string, date: string, note: string): Promise<FollowUpState> {
  return api.post(`${basePath(caseId)}/cloture`, { json: { date, note } }).json<FollowUpState>();
}
