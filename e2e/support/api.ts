import { request, type APIRequestContext } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { ACTORS, ADMIN, API_URL, CLIENT, MAILPIT_URL, PASSWORD, WEB_ORIGIN, actor } from "./env";
import { readState, writeState } from "./state";

/**
 * Direct API access used to put the data a spec needs in place (accounts, client,
 * dossier at a given stage), so every actor's screens can be checked even when an
 * earlier actor's UI flow failed. The screens themselves are always driven through
 * the browser.
 */
async function session(email: string, password: string): Promise<APIRequestContext> {
  const ctx = await request.newContext({
    baseURL: API_URL.endsWith("/") ? API_URL : `${API_URL}/`,
    extraHTTPHeaders: { Origin: WEB_ORIGIN },
  });
  const res = await ctx.post("auth/login", { data: { email, password } });
  if (!res.ok()) throw new Error(`Login ${email} failed: ${res.status()} ${await res.text()}`);
  return ctx;
}

export const asAdmin = () => session(ADMIN.email, ADMIN.password);
export const asActor = (key: string) => session(actor(key).email, PASSWORD);

async function anonymous(): Promise<APIRequestContext> {
  return request.newContext({
    baseURL: API_URL.endsWith("/") ? API_URL : `${API_URL}/`,
    extraHTTPHeaders: { Origin: WEB_ORIGIN },
  });
}

/** Creates the first admin through the API when the bootstrap screen has not been run. */
export async function ensureAdmin(): Promise<void> {
  const ctx = await anonymous();
  const status = await (await ctx.get("auth/bootstrap")).json();
  if (status.available) {
    const res = await ctx.post("auth/bootstrap", { data: ADMIN });
    if (!res.ok()) throw new Error(`Bootstrap failed: ${res.status()} ${await res.text()}`);
  }
  await ctx.dispose();
}

/** The set-password link of the newest invitation e-mail sent to [email], read from Mailpit. */
export async function invitationLink(email: string): Promise<string> {
  const ctx = await request.newContext();
  for (let attempt = 0; attempt < 30; attempt++) {
    const search = await ctx.get(`${MAILPIT_URL}/api/v1/search`, { params: { query: `to:"${email}"` } });
    if (search.ok()) {
      const { messages } = await search.json();
      if (messages?.length) {
        const message = await (await ctx.get(`${MAILPIT_URL}/api/v1/message/${messages[0].ID}`)).json();
        const body = `${message.HTML ?? ""}\n${message.Text ?? ""}`;
        const match = body.match(/https?:\/\/[^\s"'<>]*set-password\?token=[A-Za-z0-9]+/);
        if (match) {
          await ctx.dispose();
          return match[0];
        }
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  await ctx.dispose();
  throw new Error(`No invitation e-mail found for ${email}`);
}

function tokenOf(link: string): string {
  return new URL(link).searchParams.get("token") ?? "";
}

/** Makes sure every actor account exists and can log in, inviting and activating any that is missing. */
export async function ensureActors(): Promise<void> {
  await ensureAdmin();
  const admin = await asAdmin();
  const existing: { email: string; pending: boolean }[] = (await (await admin.get("admin/users", { params: { size: 100 } })).json())
    .content ?? [];
  for (const a of ACTORS) {
    const user = existing.find((u) => u.email === a.email);
    if (!user) {
      const res = await admin.post("admin/users", {
        data: { fullName: a.fullName, email: a.email, admin: false, memberships: [{ department: a.department, role: a.role }] },
      });
      if (!res.ok()) throw new Error(`Create ${a.email} failed: ${res.status()} ${await res.text()}`);
    }
    if (!user || user.pending) {
      const anon = await anonymous();
      const res = await anon.post("auth/set-password", { data: { token: tokenOf(await invitationLink(a.email)), password: PASSWORD } });
      if (!res.ok()) throw new Error(`Activate ${a.email} failed: ${res.status()} ${await res.text()}`);
      await anon.dispose();
    }
  }
  await admin.dispose();
}

/** The reference client, created through the API if the DRI screen did not create it. */
export async function ensureClient(): Promise<string> {
  const dri = await asActor("dri");
  const page = await (await dri.get("clients", { params: { size: 100 } })).json();
  const found = (page.content ?? page).find((c: { matricule: string }) => c.matricule === CLIENT.matricule);
  if (found) return found.id;
  const res = await dri.post("clients", {
    data: { matricule: CLIENT.matricule, type: "ENTREPRISE", raisonSociale: CLIENT.raisonSociale, agence: CLIENT.agence },
  });
  if (!res.ok()) throw new Error(`Create client failed: ${res.status()} ${await res.text()}`);
  return (await res.json()).id;
}

type Stage = "SUBMITTED" | "EN_REVUE_DRC" | "EN_VERIFICATION_DCM" | "PRET_POUR_COMITE" | "APPROUVE" | "EN_SIGNATURE";
const ORDER = ["BROUILLON", "EN_REVUE_DCM", "EN_REVUE_DRC", "EN_VERIFICATION_DCM", "PRET_POUR_COMITE", "APPROUVE", "EN_SIGNATURE"];

async function workflowStatus(caseId: string): Promise<string | null> {
  const dri = await asActor("dri");
  const res = await dri.get(`credit-cases/${caseId}/workflow`);
  return res.ok() ? (await res.json()).status : null;
}

async function act(key: string, caseId: string, action: string): Promise<void> {
  const ctx = await asActor(key);
  const res = await ctx.post(`credit-cases/${caseId}/workflow/actions`, { data: { action } });
  if (!res.ok()) throw new Error(`${key} ${action} failed: ${res.status()} ${await res.text()}`);
}

/** Generates the dossier's FMP through the API when the DCM spec has not, so the mise en place can be confirmed. */
export async function ensureFmp(caseId: string): Promise<void> {
  const dcm = await asActor("dcm");
  if ((await dcm.get(`credit-cases/${caseId}/fmp`)).ok()) return;
  const res = await dcm.post(`credit-cases/${caseId}/fmp`, { data: { numeroPret: "PRT-2026-0001", garantieRef: null } });
  if (!res.ok()) throw new Error(`FMP failed: ${res.status()} ${await res.text()}`);
}

/** The DCM and DRC verdicts go through the FA review, the only way the server accepts them. */
async function verdict(key: string, caseId: string, value: "APPROUVE" | "AVIS_FAVORABLE"): Promise<void> {
  const ctx = await asActor(key);
  const res = await ctx.post(`credit-cases/${caseId}/review/submit`, { data: { verdict: value } });
  if (!res.ok()) throw new Error(`${key} verdict ${value} failed: ${res.status()} ${await res.text()}`);
}

/** What the completeness check asks for besides the TA and the FA: a rate and one guarantee. */
export async function completeCase(caseId: string): Promise<void> {
  const dri = await asActor("dri");
  const conditions = await dri.put(`credit-cases/${caseId}/conditions-banque`, {
    data: { tauxInteretPct: 9.5, fraisMiseEnPlacePct: 1, valeurResiduellePct: 2 },
  });
  if (!conditions.ok()) throw new Error(`Conditions failed: ${conditions.status()} ${await conditions.text()}`);
  const guarantee = await dri.post(`credit-cases/${caseId}/guarantees`, {
    data: { kind: "DETENUE", description: "Nantissement des camions financés" },
  });
  if (!guarantee.ok()) throw new Error(`Guarantee failed: ${guarantee.status()} ${await guarantee.text()}`);
}

/** A complete dossier (TA imported, traités generated, rate and guarantee set, FA published) created through the API. */
async function createConstitutedCase(): Promise<string> {
  const clientId = await ensureClient();
  const dri = await asActor("dri");
  const created = await dri.post("credit-cases", {
    data: { clientId, productType: "LEASING", contractType: "AVEC_CONTRAT", currency: "GNF", accountNumber: CLIENT.account },
  });
  if (!created.ok()) throw new Error(`Create case failed: ${created.status()} ${await created.text()}`);
  const caseId = (await created.json()).id;
  const csv = readFileSync(path.join(__dirname, "..", "fixtures", "echeancier-oc-et-freres.csv"));
  const upload = await dri.post(`credit-cases/${caseId}/amortization-schedule`, {
    multipart: { file: { name: "echeancier-oc-et-freres.csv", mimeType: "text/csv", buffer: csv } },
  });
  if (!upload.ok()) throw new Error(`TA upload failed: ${upload.status()} ${await upload.text()}`);
  await dri.post(`credit-cases/${caseId}/amortization-schedule/trades`);
  await completeCase(caseId);
  await dri.post(`credit-cases/${caseId}/analysis-sheet`);
  await dri.post(`credit-cases/${caseId}/analysis-sheet/publish`);
  return caseId;
}

/**
 * Returns a dossier that has reached at least [stage]: the one the previous specs
 * worked on when it is there, else a fresh dossier driven to that stage through the
 * API (recorded as the current dossier, so the next specs follow it).
 */
export async function ensureCaseAt(stage: Stage): Promise<string> {
  await ensureActors();
  const target = stage === "SUBMITTED" ? "EN_REVUE_DCM" : stage;
  const state = readState();
  if (state.caseId) {
    const status = await workflowStatus(state.caseId);
    if (status === target) return state.caseId;
  }
  const caseId = await createConstitutedCase();
  const steps: [string, () => Promise<void>][] = [
    ["BROUILLON", () => act("dri", caseId, "SUBMIT")],
    ["EN_REVUE_DCM", () => verdict("dcm", caseId, "APPROUVE")],
    ["EN_REVUE_DRC", () => verdict("drc", caseId, "AVIS_FAVORABLE")],
    ["EN_VERIFICATION_DCM", () => act("dcm", caseId, "SEND_TO_COMITE")],
    [
      "PRET_POUR_COMITE",
      async () => {
        await act("exco1", caseId, "APPROVE");
        await act("exco2", caseId, "APPROVE");
      },
    ],
    [
      "APPROUVE",
      async () => {
        // Finalizing the PV opens the signature (APPROUVE → EN_SIGNATURE).
        const dcm = await asActor("dcm");
        const pv = await dcm.post(`credit-cases/${caseId}/pv`, { data: { seanceDate: "2026-12-19" } });
        if (!pv.ok()) throw new Error(`PV failed: ${pv.status()} ${await pv.text()}`);
        const finalized = await dcm.post(`credit-cases/${caseId}/pv/finalize`);
        if (!finalized.ok()) throw new Error(`PV finalize failed: ${finalized.status()} ${await finalized.text()}`);
      },
    ],
  ];
  for (const [from, step] of steps) {
    if (ORDER.indexOf(from) >= ORDER.indexOf(target)) break;
    await step();
  }
  writeState({ ...state, caseId, fallback: true });
  return caseId;
}
