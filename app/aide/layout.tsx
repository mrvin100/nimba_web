import Image from "next/image";
import { DocsLayout } from "fumadocs-ui/layouts/docs";
import { RootProvider } from "fumadocs-ui/provider/next";
import { aideSource } from "@/lib/aide/source";
import { AIDE_SEARCH_PATH, aideTranslations } from "@/lib/aide/ui";

/**
 * The help area, open without signing in so it also explains how to sign in.
 * The app's own theme provider already wraps it; Fumadocs only adds its search
 * (served by /aide-recherche) and its French labels.
 */
export default function AideLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <RootProvider
      theme={{ enabled: false }}
      search={{ options: { api: AIDE_SEARCH_PATH }, hotKey: [{ key: "k", display: "K" }] }}
      i18n={{ locale: "fr", translations: aideTranslations }}
    >
      <DocsLayout
        tree={aideSource.getPageTree()}
        nav={{
          title: (
            <span className="flex items-center gap-2 font-semibold">
              <Image src="/logo.svg" alt="" width={24} height={24} />
              Aide Nimba
            </span>
          ),
          url: "/aide",
        }}
        links={[{ text: "Retour à Nimba", url: "/" }]}
      >
        {children}
      </DocsLayout>
    </RootProvider>
  );
}
