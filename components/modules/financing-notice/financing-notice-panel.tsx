"use client";

import { useState } from "react";
import { FileText, Pencil } from "lucide-react";
import { useCreditCase } from "@/components/modules/credit-case";
import { useSession } from "@/components/modules/identity";
import { usePv } from "@/components/modules/pv";
import { FinancingNoticeForm } from "./financing-notice-form";
import { FinancingNoticeView } from "./financing-notice-view";
import { financingNoticeDocxExportPath } from "./financing-notice.service";
import { useFinancingNotice } from "./useFinancingNotice";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * The dossier's notification de financement: available once the PV is
 * finalized, generated and edited by the DCM like the PV and the FMP. Every
 * other direction reads it.
 */
export function FinancingNoticePanel({ caseId }: Readonly<{ caseId: string }>) {
  const session = useSession();
  const { data: pv, isPending: pvPending } = usePv(caseId);
  const { data: notice, isPending: noticePending } = useFinancingNotice(caseId);
  const { data: creditCase } = useCreditCase(caseId);
  const [editing, setEditing] = useState(false);
  const canEdit = session.hasDepartment("DCM");

  if (pvPending || noticePending) {
    return (
      <Card>
        <CardContent className="pt-6">
          <Skeleton className="h-24 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!notice && pv?.status !== "FINAL") {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Notification de financement</CardTitle>
        </CardHeader>
        <CardContent>
          <Alert>
            <AlertTitle>Pas encore disponible</AlertTitle>
            <AlertDescription>
              La notification ne peut être générée qu&apos;une fois le PV finalisé par la DCM.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  const description = !notice
    ? canEdit
      ? "Le PV est finalisé : la décision du comité est reprise, il reste la référence, le destinataire et les signataires."
      : "Le PV est finalisé, en attente de génération de la notification par la DCM."
    : "Décision reprise du PV finalisé.";

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <CardTitle className="text-base">Notification de financement</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
          {notice && !editing && (
            <div className="flex gap-2">
              {canEdit && (
                <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
                  <Pencil />
                  Modifier
                </Button>
              )}
              <Button variant="outline" size="sm" asChild>
                <a href={financingNoticeDocxExportPath(caseId)} download>
                  <FileText />
                  Exporter (.docx)
                </a>
              </Button>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {!notice && canEdit && <FinancingNoticeForm caseId={caseId} creditCase={creditCase} notice={null} />}
        {notice && editing && (
          <FinancingNoticeForm caseId={caseId} creditCase={creditCase} notice={notice} onDone={() => setEditing(false)} />
        )}
        {notice && !editing && <FinancingNoticeView notice={notice} />}
      </CardContent>
    </Card>
  );
}
