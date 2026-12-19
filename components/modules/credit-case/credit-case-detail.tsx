"use client";

import Link from "next/link";
import { FolderArchive } from "lucide-react";
import { useSession } from "@/components/modules/identity";
import { isDriEditable, useWorkflowState } from "@/components/modules/workflow";
import { ROUTES } from "@/lib/constants";
import { formatDate, orDash } from "@/lib/format";
import { CONTRACT_TYPE_LABELS, PRODUCT_TYPE_LABELS } from "./schema";
import { useCreditCase } from "./useCreditCase";
import { EditCaseDialog } from "./edit-case-dialog";
import { dossierZipExportPath } from "./credit-case.service";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b py-2 last:border-b-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-medium">{orDash(children)}</span>
    </div>
  );
}

/**
 * [backHref] and the edit action are DRI-specific, and only while the dossier
 * is still in the DRI's hands; reviewers, and the DRI once it's out for
 * review, see the same card read-only.
 */
export function CreditCaseDetail({ caseId, backHref = ROUTES.DRI }: Readonly<{ caseId: string; backHref?: string }>) {
  const { data, isPending, isError } = useCreditCase(caseId);
  const { data: workflowState } = useWorkflowState(caseId);
  const session = useSession();
  const canEdit = session.hasDepartment("DRI") && isDriEditable(workflowState?.status);

  if (isPending) {
    // Mirror the loaded card's structure (header + four rows) so nothing shifts or
    // reflows when the data arrives — same chrome, same paddings, same row spacing.
    return (
      <Card>
        <CardHeader className="space-y-2">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-4 w-56" />
        </CardHeader>
        <CardContent>
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="flex items-center justify-between gap-4 border-b py-2 last:border-b-0">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 w-24" />
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  if (isError || !data) {
    return (
      <p className="text-sm text-muted-foreground">
        Dossier introuvable.{" "}
        <Link href={backHref} className="underline underline-offset-4">
          Retour au tableau de bord
        </Link>
      </p>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <CardTitle>{data.caseNumber}</CardTitle>
            <CardDescription>{data.clientName}</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" asChild>
              <a href={dossierZipExportPath(data.id)} download title="Bordereau des pièces et chaque pièce du dossier">
                <FolderArchive />
                Télécharger le dossier (.zip)
              </a>
            </Button>
            {canEdit && <EditCaseDialog creditCase={data} />}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <DetailRow label="Type de produit">{PRODUCT_TYPE_LABELS[data.productType]}</DetailRow>
        {data.contractType && <DetailRow label="Type de contrat">{CONTRACT_TYPE_LABELS[data.contractType]}</DetailRow>}
        <DetailRow label="Devise">{data.currency}</DetailRow>
        <DetailRow label="N° de compte">{data.accountNumber ?? "—"}</DetailRow>
        <DetailRow label="Créé le">{formatDate(data.createdAt, "long")}</DetailRow>
      </CardContent>
    </Card>
  );
}
