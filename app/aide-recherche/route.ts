import { createFromSource } from "fumadocs-core/search/server";
import { aideSource } from "@/lib/aide/source";

/**
 * Full-text search of the help, built from the pages at start-up: no external
 * service, so it works offline. Outside /api, which goes to the backend.
 */
export const { GET } = createFromSource(aideSource, { language: "french" });
