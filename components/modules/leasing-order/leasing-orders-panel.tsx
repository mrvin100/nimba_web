"use client";

import { useState } from "react";
import { FileText, Pencil } from "lucide-react";
import { useCreditCase } from "@/components/modules/credit-case";
import { useSession } from "@/components/modules/identity";
import { usePv } from "@/components/modules/pv";
import { formatAmount, formatDate } from "@/lib/format";
import { LeasingOrderForm } from "./leasing-order-form";
import { leasingOrderDocxExportPath } from "./leasing-order.service";
import { useLeasingOrder } from "./useLeasingOrder";
import { LEASING_ORDER_KINDS, type LeasingOrder, type LeasingOrderKind } from "./schema";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * The dossier's bon de commande and bon à livrer: available once the PV is
 * finalized, generated and edited by the DCM, read by every other direction.
 */
export function LeasingOrdersPanel({ caseId }: Readonly<{ caseId: string }>) {
  const { data: pv, isPending } = usePv(caseId);
  const commande = useLeasingOrder(caseId, "BON_COMMANDE");
  const livraison = useLeasingOrder(caseId, "BON_A_LIVRER");

  if (isPending || commande.isPending || livraison.isPending) {
    return (
      <Card>
        <CardContent className="pt-6">
          <Skeleton className="h-24 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (pv?.status !== "FINAL" && !commande.data && !livraison.data) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Bons de commande et à livrer</CardTitle>
        </CardHeader>
        <CardContent>
          <Alert>
            <AlertTitle>Pas encore disponibles</AlertTitle>
            <AlertDescription>Les bons ne peuvent être générés qu&apos;une fois le PV finalisé par la DCM.</AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <LeasingOrderCard caseId={caseId} kind="BON_COMMANDE" order={commande.data ?? null} sibling={livraison.data ?? null} />
      <LeasingOrderCard caseId={caseId} kind="BON_A_LIVRER" order={livraison.data ?? null} sibling={commande.data ?? null} />
    </div>
  );
}

function LeasingOrderCard({
  caseId,
  kind,
  order,
  sibling,
}: Readonly<{ caseId: string; kind: LeasingOrderKind; order: LeasingOrder | null; sibling: LeasingOrder | null }>) {
  const session = useSession();
  const { data: creditCase } = useCreditCase(caseId);
  const [editing, setEditing] = useState(false);
  const canEdit = session.hasDepartment("DCM");
  const title = LEASING_ORDER_KINDS[kind].title;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <CardTitle className="text-base">{title}</CardTitle>
            <CardDescription>
              {order
                ? `Daté du ${formatDate(order.documentDate, "long")}.`
                : canEdit
                  ? "Le locataire et le fournisseur sont repris de leur fiche ; il reste le matériel, la date, le prix et les signataires."
                  : "En attente de génération par la DCM."}
            </CardDescription>
          </div>
          {order && !editing && (
            <div className="flex gap-2">
              {canEdit && (
                <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
                  <Pencil />
                  Modifier
                </Button>
              )}
              <Button variant="outline" size="sm" asChild>
                <a href={leasingOrderDocxExportPath(caseId, kind)} download>
                  <FileText />
                  Exporter (.docx)
                </a>
              </Button>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {!order && canEdit && <LeasingOrderForm caseId={caseId} kind={kind} creditCase={creditCase} order={null} sibling={sibling} />}
        {order && editing && (
          <LeasingOrderForm
            caseId={caseId}
            kind={kind}
            creditCase={creditCase}
            order={order}
            sibling={sibling}
            onDone={() => setEditing(false)}
          />
        )}
        {order && !editing && <LeasingOrderSummary order={order} />}
      </CardContent>
    </Card>
  );
}

function Row({ label, children }: Readonly<{ label: string; children: React.ReactNode }>) {
  return (
    <div className="flex items-center justify-between gap-4 border-b py-2 last:border-b-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-right text-sm font-medium">{children}</span>
    </div>
  );
}

function LeasingOrderSummary({ order }: Readonly<{ order: LeasingOrder }>) {
  return (
    <div>
      <Row label="Contrat de leasing">{order.numeroContratLeasing ?? "À compléter à la main"}</Row>
      <Row label="Fournisseur">{order.supplier?.raisonSociale ?? "Non choisi"}</Row>
      <Row label="Locataire">{order.client.raisonSociale}</Row>
      <Row label="Matériel">{order.materiel}</Row>
      <Row label="Livraison prévue">{order.dateLivraison ? formatDate(order.dateLivraison, "long") : "—"}</Row>
      <Row label="Prix TTC">{formatAmount(order.prixTtc, order.currency)}</Row>
      {order.conditionsReglement && <Row label="Conditions de règlement">{order.conditionsReglement}</Row>}
      <Row label={order.signataire1.titre}>{order.signataire1.nom}</Row>
      <Row label={order.signataire2.titre}>{order.signataire2.nom}</Row>
    </div>
  );
}
