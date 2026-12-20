import { loader } from "fumadocs-core/source";
import { defineDocs } from "fumadocs-mdx/macro";
import { z } from "zod/v4";
import { ROUTES } from "@/lib/constants";

/**
 * The in-app help (« Aide »): French guides in content/aide, compiled at build
 * time so they work without Internet, in the browser and in the Windows app.
 */
const docs = defineDocs({
  dir: "content/aide",
  docs: {
    schema: z.object({
      title: z.string(),
      description: z.string().optional(),
      /** Who does what the page describes (« Administrateur », « DRI »…). */
      roles: z.array(z.string()).optional(),
    }),
  },
  meta: {
    schema: z.object({
      title: z.string().optional(),
      pages: z.array(z.string()).optional(),
      defaultOpen: z.boolean().optional(),
    }),
  },
});

export const aideSource = loader(docs.toFumadocsSource(), { baseUrl: ROUTES.AIDE });
