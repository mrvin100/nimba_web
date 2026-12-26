"use client";

import Link from "next/link";
import { useClientDossiers, DOSSIER_STATUS_LABELS } from "@/components/modules/caution";
import { CLIENT_TYPE_LABELS, ClientAccountsCard, EditClientDialog, useClient } from "@/components/modules/client";
import { useSession } from "@/components/modules/identity";
import { caseTypeLabel, CREDIT_CASE_STATUS_LABELS, useClientCreditCases } from "@/components/modules/credit-case";
import { useBreadcrumbRecord } from "@/components/shared/breadcrumb-record";
import { caseDetailPath, ROUTES } from "@/lib/constants";
import { formatDate, orDash } from "@/lib/format";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

/** One label/value row of the client's identity. */
function Row({ label, children }: Readonly<{ label: string; children: React.ReactNode }>) {
  return (
    <div className="flex justify-between gap-4 border-b py-2 text-sm last:border-b-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{orDash(children)}</span>
    </div>
  );
}

/** One label/value row's skeleton, same footprint as {@link Row}. */
function RowSkeleton() {
  return (
    <div className="flex justify-between gap-4 border-b py-2 last:border-b-0">
      <Skeleton className="h-4 w-28" />
      <Skeleton className="h-4 w-40" />
    </div>
  );
}

/** A products table's skeleton, same footprint as its real header + a couple of rows. */
function TableSkeleton({ columns }: Readonly<{ columns: number }>) {
  return (
    <div className="space-y-3 py-1">
      <div className="flex gap-4 border-b pb-2">
        {Array.from({ length: columns }).map((_, index) => (
          <Skeleton key={index} className="h-3 w-24" />
        ))}
      </div>
      {Array.from({ length: 2 }).map((_, row) => (
        <div key={row} className="flex gap-4">
          {Array.from({ length: columns }).map((_, col) => (
            <Skeleton key={col} className="h-4 w-24" />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Matches the real page's shape (identity card + two product cards) instead of one generic block. */
function ClientFileSkeleton() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-6 py-8" aria-busy>
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2">
              <Skeleton className="h-6 w-56" />
              <Skeleton className="h-4 w-40" />
            </div>
            <Skeleton className="h-8 w-32" />
          </div>
        </CardHeader>
        <CardContent>
          {Array.from({ length: 9 }).map((_, index) => (
            <RowSkeleton key={index} />
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3 w-56" />
        </CardHeader>
        <CardContent>
          <TableSkeleton columns={4} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3 w-56" />
        </CardHeader>
        <CardContent>
          <TableSkeleton columns={3} />
        </CardContent>
      </Card>
    </div>
  );
}

/**
 * A client's 360 view: their identity plus every product they hold — credit
 * dossiers (financement) and caution dossiers (engagement par signature) — the
 * concrete payoff of the unified Client. [workspaceBase] scopes the credit-dossier
 * links to the current workspace; caution links only render in the DCM workspace,
 * which is the only one that may open them.
 */
export function ClientFileView({ clientId, workspaceBase }: Readonly<{ clientId: string; workspaceBase: string }>) {
  const { data: client, isPending } = useClient(clientId);
  const cases = useClientCreditCases(clientId);
  const cautions = useClientDossiers(clientId);
  const canOpenCautions = workspaceBase === ROUTES.DCM;
  const session = useSession();
  const canEditAccounts = session.hasDepartment("DRI") || session.hasDepartment("DCM");
  useBreadcrumbRecord(client?.raisonSociale);

  if (isPending) return <ClientFileSkeleton />;
  if (!client) return null;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-6 py-8">
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <CardTitle>{client.raisonSociale}</CardTitle>
              <CardDescription>{client.matricule ? `Matricule ${client.matricule}` : "Matricule non renseigné"}</CardDescription>
            </div>
            <EditClientDialog client={client} />
          </div>
        </CardHeader>
        <CardContent>
          <Row label="Nature">{CLIENT_TYPE_LABELS[client.type]}</Row>
          <Row label="Forme juridique">{client.formeJuridique ?? "—"}</Row>
          <Row label="Sigle">{client.sigle ?? "—"}</Row>
          <Row label="Code NIF">{client.codeNif ?? "—"}</Row>
          <Row label="RCCM">{client.rccm ?? "—"}</Row>
          <Row label="Capital social">{client.capitalSocial ?? "—"}</Row>
          <Row label="Fonction du dirigeant">{client.fonctionDirigeant ?? "—"}</Row>
          <Row label="Principal dirigeant">{client.principalDirigeant ?? "—"}</Row>
          <Row label="Adresse physique">{client.adressePhysique ?? "—"}</Row>
          <Row label="Agence">{client.agence ?? "—"}</Row>
          <Row label="Gestionnaire">{client.gestionnaire ?? "—"}</Row>
        </CardContent>
      </Card>

      <ClientAccountsCard clientId={client.id} canEdit={canEditAccounts} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Dossiers de crédit</CardTitle>
          <CardDescription>Leasing et MC2/MUFFA de ce client.</CardDescription>
        </CardHeader>
        <CardContent>
          {cases.isPending ? (
            <Skeleton className="h-20 w-full" />
          ) : (cases.data?.content.length ?? 0) === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">Aucun dossier de crédit.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>N° dossier</TableHead>
                  <TableHead>Produit</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead>Créé le</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cases.data?.content.map((dossier) => (
                  <TableRow key={dossier.id}>
                    <TableCell>
                      <Link className="font-medium underline-offset-4 hover:underline" href={caseDetailPath(dossier.id, workspaceBase)}>
                        {dossier.caseNumber}
                      </Link>
                    </TableCell>
                    <TableCell>{caseTypeLabel(dossier.productType, dossier.contractType)}</TableCell>
                    <TableCell>{CREDIT_CASE_STATUS_LABELS[dossier.status]}</TableCell>
                    <TableCell>{formatDate(dossier.createdAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Dossiers de caution</CardTitle>
          <CardDescription>Engagements par signature (SMS, ACF…).</CardDescription>
        </CardHeader>
        <CardContent>
          {cautions.isPending ? (
            <Skeleton className="h-20 w-full" />
          ) : (cautions.data?.content.length ?? 0) === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">Aucun dossier de caution.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Référence</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead>Créé le</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cautions.data?.content.map((dossier) => (
                  <TableRow key={dossier.id}>
                    <TableCell className="font-medium">
                      {canOpenCautions ? (
                        <Link className="underline-offset-4 hover:underline" href={`${ROUTES.DCM}/cautions/${dossier.id}`}>
                          {dossier.referenceNumber}
                        </Link>
                      ) : (
                        dossier.referenceNumber
                      )}
                    </TableCell>
                    <TableCell>{DOSSIER_STATUS_LABELS[dossier.status]}</TableCell>
                    <TableCell>{formatDate(dossier.createdAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
