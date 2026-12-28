"use client";

import { LineChart, ScrollText } from "lucide-react";
import { useSearchParams } from "next/navigation";
import {
  AmortizationOverview,
  AmortizationPanel,
  useAmortizationOverview,
} from "@/components/modules/amortization-schedule";
import { AnalysisSheetPanel } from "@/components/modules/analysis-sheet";
import { FinancingNoticePanel } from "@/components/modules/financing-notice";
import { FmpPanel } from "@/components/modules/fmp";
import { FollowUpPanel } from "@/components/modules/follow-up";
import { LeasingOrdersPanel } from "@/components/modules/leasing-order";
import { GuaranteePanel } from "@/components/modules/guarantee";
import { PvPanel } from "@/components/modules/pv";
import { DrcScoringCard } from "@/components/modules/scoring";
import { WorkflowReviewPanel } from "@/components/modules/workflow";
import { ClientIdentityCard } from "./client-identity-card";
import { ConditionsDeBanqueCard } from "./conditions-de-banque-card";
import { FinancingDetailsCard } from "./financing-details-card";
import { CreditCaseDetail } from "./credit-case-detail";
import { CreditCaseSettings } from "./credit-case-settings";
import { useCaseTypes, useCreditCase } from "./useCreditCase";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

/**
 * The dossier screen's sections, selected by the `?tab=` search param — the
 * sidebar's contextual sub-navigation (Aperçu du dossier / Fiche d'analyse /
 * Amortissement / PV / FMP) is the only switcher, so no duplicate tab row is
 * rendered here. Every generated or imported document of the dossier — TA,
 * FA, PV, FMP — gets its own dedicated tab (full-page workspace) instead of
 * being stacked on the overview, mirroring how the physical dossier is
 * organized; the overview keeps only the dossier's own data (identity,
 * conditions de banque, garanties) and the cross-directorate workflow. The
 * amortization section keeps its own two sub-tabs (server-computed overview,
 * and the échéancier / traités workflow). The overview query is shared with
 * the content through the cache — presence costs no extra request. Reused
 * as-is by every direction's dossier page ([backHref] points back to the
 * viewer's own workspace); each document panel decides for itself whether the
 * viewer can act.
 */
export function CreditCaseTabs({ caseId, backHref }: Readonly<{ caseId: string; backHref?: string }>) {
  const searchParams = useSearchParams();
  const overview = useAmortizationOverview(caseId, {});
  const { data: creditCase } = useCreditCase(caseId);
  const { data: caseTypes } = useCaseTypes();
  const tab = searchParams.get("tab");
  // A type whose policy produces no traités (MC2/MUFFA) imports its TA but offers
  // no generation; the backend refuses it anyway. Unknown until both queries land,
  // in which case the button stays available as before.
  const generatesTraites =
    caseTypes?.find(
      (type) => type.productType === creditCase?.productType && type.contractType === creditCase?.contractType,
    )?.generatesTraites ?? true;

  if (tab === "fiche-analyse") {
    return <AnalysisSheetPanel caseId={caseId} />;
  }

  if (tab === "pv") {
    return <PvPanel caseId={caseId} />;
  }

  if (tab === "notification") {
    return <FinancingNoticePanel caseId={caseId} />;
  }

  if (tab === "bons") {
    return <LeasingOrdersPanel caseId={caseId} />;
  }

  if (tab === "fmp") {
    return <FmpPanel caseId={caseId} />;
  }

  if (tab === "apres-comite") {
    return <FollowUpPanel caseId={caseId} />;
  }

  if (tab === "parametres") {
    return <CreditCaseSettings caseId={caseId} backHref={backHref} />;
  }

  if (tab !== "amortissement") {
    return (
      <div className="space-y-6">
        <CreditCaseDetail caseId={caseId} backHref={backHref} />
        <ClientIdentityCard caseId={caseId} />
        <ConditionsDeBanqueCard caseId={caseId} />
        <FinancingDetailsCard caseId={caseId} />
        <WorkflowReviewPanel caseId={caseId} />
        <DrcScoringCard caseId={caseId} />
        <GuaranteePanel caseId={caseId} />
      </div>
    );
  }

  return (
    <Tabs defaultValue="overview">
      <TabsList>
        <TabsTrigger value="overview">
          <LineChart />
          Vue d&apos;ensemble
        </TabsTrigger>
        <TabsTrigger value="echeancier">
          <ScrollText />
          Échéancier &amp; traités
        </TabsTrigger>
      </TabsList>

      <TabsContent value="overview" className="pt-4">
        {overview.data === null ? (
          <Empty className="border border-dashed">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <LineChart />
              </EmptyMedia>
              <EmptyTitle>Aucun échéancier importé</EmptyTitle>
              <EmptyDescription>
                Importez l&apos;échéancier depuis le sous-onglet « Échéancier &amp; traités » pour voir la progression
                du financement.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <AmortizationOverview caseId={caseId} />
        )}
      </TabsContent>

      <TabsContent value="echeancier" className="pt-4">
        <AmortizationPanel caseId={caseId} generatesTraites={generatesTraites} />
      </TabsContent>
    </Tabs>
  );
}
