import { api } from "@/lib/api-client";
import type { InstallLicenceInput, LicenceStatus } from "./schema";

/** The installation's licence status (any signed-in user). */
export function getLicence(): Promise<LicenceStatus> {
  return api.get("licence").json<LicenceStatus>();
}

/** Installs a licence sent by the vendor (administrator only). */
export function installLicence(input: InstallLicenceInput): Promise<LicenceStatus> {
  return api.put("admin/licence", { json: input }).json<LicenceStatus>();
}
