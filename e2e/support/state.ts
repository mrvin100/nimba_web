import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/** What the specs pass along, in run order: the dossier the flow is working on. */
export type FlowState = { caseId?: string; caseNumber?: string; cautionDossierId?: string; fallback?: boolean };

const FILE = path.join(__dirname, "..", ".state.json");

export function readState(): FlowState {
  return existsSync(FILE) ? (JSON.parse(readFileSync(FILE, "utf-8")) as FlowState) : {};
}

export function writeState(state: FlowState): void {
  mkdirSync(path.dirname(FILE), { recursive: true });
  writeFileSync(FILE, JSON.stringify(state, null, 2));
}
