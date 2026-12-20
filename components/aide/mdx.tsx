import defaultMdxComponents from "fumadocs-ui/mdx";
import { Step, Steps } from "fumadocs-ui/components/steps";
import type { MDXComponents } from "mdx/types";
import { Capture } from "./capture";

/** The components every help page can use: Fumadocs' own, steps and screen captures. */
export function getAideComponents(components?: MDXComponents) {
  return {
    ...defaultMdxComponents,
    Steps,
    Step,
    Capture,
    ...components,
  } satisfies MDXComponents;
}
