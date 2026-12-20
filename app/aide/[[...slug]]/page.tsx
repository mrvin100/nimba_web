import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DocsBody, DocsDescription, DocsPage, DocsTitle } from "fumadocs-ui/layouts/docs/page";
import { createRelativeLink } from "fumadocs-ui/mdx";
import { aideSource } from "@/lib/aide/source";
import { getAideComponents } from "@/components/aide/mdx";

export default async function AidePage(props: Readonly<{ params: Promise<{ slug?: string[] }> }>) {
  const params = await props.params;
  const page = aideSource.getPage(params.slug);
  if (!page) notFound();
  const { body: MDX, toc } = await page.data.load();

  return (
    <DocsPage toc={toc}>
      <DocsTitle>{page.data.title}</DocsTitle>
      <DocsDescription>{page.data.description}</DocsDescription>
      {page.data.roles?.length ? (
        <p className="-mt-4 mb-6 text-sm text-fd-muted-foreground">Pour : {page.data.roles.join(", ")}</p>
      ) : null}
      <DocsBody>
        <MDX components={getAideComponents({ a: createRelativeLink(aideSource, page) })} />
      </DocsBody>
    </DocsPage>
  );
}

export function generateStaticParams() {
  return aideSource.generateParams();
}

export async function generateMetadata(props: Readonly<{ params: Promise<{ slug?: string[] }> }>): Promise<Metadata> {
  const params = await props.params;
  const page = aideSource.getPage(params.slug);
  if (!page) notFound();
  return { title: `${page.data.title} · Aide Nimba`, description: page.data.description };
}
