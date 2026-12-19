/** Where the stack under test lives, and the accounts every spec uses. */
export const API_URL = process.env.E2E_API_URL ?? "http://localhost:8080/api/v1";
export const MAILPIT_URL = process.env.E2E_MAILPIT_URL ?? "http://localhost:8025";
export const WEB_ORIGIN = new URL(process.env.E2E_BASE_URL ?? "http://localhost:3000").origin;

/**
 * The accounts' passwords come from the environment, never from the code: the CI
 * derives fresh ones for each run, and a local run sets its own.
 */
function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Set ${name} before running the end-to-end flows (see playwright.config.ts).`);
  return value;
}

export const ADMIN = { fullName: "Administrateur Nimba", email: "admin@nimba.test", password: requiredEnv("E2E_ADMIN_PASSWORD") };
export const PASSWORD = requiredEnv("E2E_PASSWORD");

export type Actor = { key: string; fullName: string; email: string; department: "DRI" | "DCM" | "DRC" | "COMITE"; role: "MANAGER" | "MEMBER" };

/** One account per actor, in the order the dossier reaches them. The comité needs two distinct approvals. */
export const ACTORS: Actor[] = [
  { key: "dri", fullName: "Emmanuel Doré", email: "dri@nimba.test", department: "DRI", role: "MEMBER" },
  { key: "dcm", fullName: "Aïssatou Bah", email: "dcm@nimba.test", department: "DCM", role: "MANAGER" },
  { key: "drc", fullName: "Mamadou Sow", email: "drc@nimba.test", department: "DRC", role: "MANAGER" },
  { key: "exco1", fullName: "Fatoumata Camara", email: "exco1@nimba.test", department: "COMITE", role: "MEMBER" },
  { key: "exco2", fullName: "Ibrahima Diallo", email: "exco2@nimba.test", department: "COMITE", role: "MEMBER" },
];

export function actor(key: string): Actor {
  const found = ACTORS.find((a) => a.key === key);
  if (!found) throw new Error(`Unknown actor ${key}`);
  return found;
}

/** The client every dossier in the flows belongs to (taken from the reference TA OC ET FRERES). */
export const CLIENT = { matricule: "0102386501", raisonSociale: "ETS OC ET FRERES", agence: "KALOUM", account: "0102386501-90" };
