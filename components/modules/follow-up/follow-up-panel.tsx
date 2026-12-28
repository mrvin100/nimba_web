"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CheckCircle2, Circle } from "lucide-react";
import { useCreditCase } from "@/components/modules/credit-case";
import { WorkflowStatusBadge } from "@/components/modules/workflow";
import { formatAmount, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { SignedPiecesCard } from "./signed-pieces-card";
import { useCloseDossier, useConfirmSetup, useFollowUp, useOpenSignature, useReturnSignedPieces } from "./useFollowUp";
import { FOLLOW_UP_STAGES, type FollowUpState, type Repayment } from "./schema";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";

/** Today as an ISO date in the viewer's own time zone (the value a date input expects). */
function todayIso(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

/**
 * The dossier after the comité: the client's signed pieces (DRI), the DCM's
 * check and mise en place, the planned repayment, then the closing. Every
 * direction reads it; the buttons follow what the server says the viewer may do.
 */
export function FollowUpPanel({ caseId }: Readonly<{ caseId: string }>) {
  const { data: state, isPending } = useFollowUp(caseId);

  if (isPending) {
    return (
      <Card>
        <CardContent className="pt-6">
          <Skeleton className="h-24 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!state) return null;

  const started = FOLLOW_UP_STAGES.some((stage) => stage.status === state.status);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-4">
            <CardTitle className="text-base">Après le comité</CardTitle>
            <WorkflowStatusBadge status={state.status} />
          </div>
          <CardDescription>
            La DRI recueille les pièces signées du client, la DCM les vérifie et confirme la mise en place, puis clôture
            le dossier une fois le crédit remboursé.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {started ? <StageLine state={state} /> : <NotStarted caseId={caseId} state={state} />}
        </CardContent>
      </Card>

      {started && <SignedPiecesCard caseId={caseId} state={state} />}
      {state.status === "SIGNE" && <DcmVerificationCard caseId={caseId} state={state} />}
      {state.repayment && <RepaymentCard caseId={caseId} state={state} repayment={state.repayment} />}
      {(state.canClose || state.cloture) && <ClosingCard caseId={caseId} state={state} />}
    </div>
  );
}

function StageLine({ state }: Readonly<{ state: FollowUpState }>) {
  const current = FOLLOW_UP_STAGES.findIndex((stage) => stage.status === state.status);
  return (
    <ol className="grid gap-2 sm:grid-cols-4">
      {FOLLOW_UP_STAGES.map((stage, index) => {
        const done = index < current || state.status === "CLOTURE";
        const active = index === current && state.status !== "CLOTURE";
        return (
          <li
            key={stage.status}
            className={cn(
              "flex items-center gap-2 rounded-md border p-2 text-sm",
              active && "border-primary font-medium",
              !done && !active && "text-muted-foreground",
            )}
          >
            {done ? <CheckCircle2 className="size-4 text-primary" /> : <Circle className="size-4" />}
            {stage.label}
          </li>
        );
      })}
    </ol>
  );
}

function NotStarted({ caseId, state }: Readonly<{ caseId: string; state: FollowUpState }>) {
  const open = useOpenSignature(caseId);
  if (state.canOpenSignature) {
    return (
      <Alert>
        <AlertTitle>Le PV est finalisé</AlertTitle>
        <AlertDescription className="space-y-3">
          <p>Ouvrez la signature pour que la DRI recueille les pièces signées du client.</p>
          <Button size="sm" onClick={() => open.mutate()} disabled={open.isPending}>
            {open.isPending && <Spinner className="size-4" />}
            Ouvrir la signature
          </Button>
        </AlertDescription>
      </Alert>
    );
  }
  return (
    <Alert>
      <AlertTitle>Pas encore commencé</AlertTitle>
      <AlertDescription>
        {state.status === "APPROUVE"
          ? "Le suivi commence dès que la DCM finalise le PV."
          : "Le suivi commence une fois le dossier approuvé par le comité et son PV finalisé."}
      </AlertDescription>
    </Alert>
  );
}

function DcmVerificationCard({ caseId, state }: Readonly<{ caseId: string; state: FollowUpState }>) {
  const pathname = usePathname();
  const [date, setDate] = useState(todayIso);
  const [comment, setComment] = useState("");
  const confirm = useConfirmSetup(caseId);
  const sendBack = useReturnSignedPieces(caseId);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Vérification et mise en place</CardTitle>
        <CardDescription>
          {state.canReview
            ? "Vérifiez les scans ci-dessus, puis confirmez la mise en place ou renvoyez les pièces à la DRI."
            : "La DCM vérifie les pièces signées avant de confirmer la mise en place."}
        </CardDescription>
      </CardHeader>
      {state.canReview && (
        <CardContent className="grid gap-6 md:grid-cols-2">
          <div className="space-y-3">
            <Field>
              <FieldLabel htmlFor="mise-en-place-date">Date de mise en place</FieldLabel>
              <Input
                id="mise-en-place-date"
                type="date"
                value={date}
                max={todayIso()}
                onChange={(event) => setDate(event.target.value)}
                className="max-w-48"
              />
              {!state.fmpGenerated && (
                <FieldDescription>
                  Générez d&apos;abord la{" "}
                  <Link href={`${pathname}?tab=fmp`} className="underline">
                    fiche de mise en place
                  </Link>
                  .
                </FieldDescription>
              )}
            </Field>
            <Button onClick={() => confirm.mutate(date)} disabled={!state.canConfirmSetup || !date || confirm.isPending}>
              {confirm.isPending && <Spinner className="size-4" />}
              Confirmer la mise en place
            </Button>
          </div>
          <div className="space-y-3">
            <Field>
              <FieldLabel htmlFor="retour-commentaire">Pièce à reprendre</FieldLabel>
              <Textarea
                id="retour-commentaire"
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                placeholder="Ce qui manque ou doit être refait"
              />
            </Field>
            <Button
              variant="outline"
              onClick={() => sendBack.mutate(comment.trim(), { onSuccess: () => setComment("") })}
              disabled={!comment.trim() || sendBack.isPending}
            >
              Renvoyer les pièces à la DRI
            </Button>
          </div>
        </CardContent>
      )}
    </Card>
  );
}

function RepaymentCard({
  caseId,
  state,
  repayment,
}: Readonly<{ caseId: string; state: FollowUpState; repayment: Repayment }>) {
  const { data: creditCase } = useCreditCase(caseId);
  const currency = creditCase?.currency;
  const next = repayment.prochaineEcheance;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Remboursement</CardTitle>
        <CardDescription>
          Échéancier prévu au tableau d&apos;amortissement. Les paiements réels se suivent dans le logiciel bancaire.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <dl className="grid gap-4 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-muted-foreground">Mise en place</dt>
            <dd className="font-medium">{formatDate(state.miseEnPlace?.date)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Échéances échues</dt>
            <dd className="font-medium">
              {repayment.echeancesEchues} sur {repayment.echeancesTotal}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Prochaine échéance</dt>
            <dd className="font-medium">
              {next ? `${formatDate(next.date)} · ${formatAmount(next.loyerTtc, currency)}` : "Aucune"}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Capital restant dû</dt>
            <dd className="font-medium">{formatAmount(repayment.capitalRestantDu, currency)}</dd>
          </div>
        </dl>
        <div className="max-h-96 overflow-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>N°</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Loyer TTC</TableHead>
                <TableHead className="text-right">Capital</TableHead>
                <TableHead className="text-right">Capital restant dû</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {repayment.lignes.map((line) => (
                <TableRow key={line.numero} className={cn(line.echue && "text-muted-foreground")}>
                  <TableCell>{line.numero}</TableCell>
                  <TableCell>{formatDate(line.date)}</TableCell>
                  <TableCell className="text-right">{formatAmount(line.loyerTtc)}</TableCell>
                  <TableCell className="text-right">{formatAmount(line.capital)}</TableCell>
                  <TableCell className="text-right">{formatAmount(line.capitalRestantDu)}</TableCell>
                  <TableCell>{line.echue && <Badge variant="secondary">Échue</Badge>}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

function ClosingCard({ caseId, state }: Readonly<{ caseId: string; state: FollowUpState }>) {
  const [date, setDate] = useState(todayIso);
  const [note, setNote] = useState("");
  const close = useCloseDossier(caseId);

  if (state.cloture) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Clôture</CardTitle>
          <CardDescription>
            Clôturé le {formatDate(state.cloture.date)}
            {state.cloture.byName && ` par ${state.cloture.byName}`}.
          </CardDescription>
        </CardHeader>
        {state.cloture.note && (
          <CardContent>
            <p className="whitespace-pre-line text-sm">{state.cloture.note}</p>
          </CardContent>
        )}
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Clôturer le dossier</CardTitle>
        <CardDescription>À faire une fois le crédit entièrement remboursé.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Field>
          <FieldLabel htmlFor="cloture-date">Date de clôture</FieldLabel>
          <Input
            id="cloture-date"
            type="date"
            value={date}
            min={state.miseEnPlace?.date}
            max={todayIso()}
            onChange={(event) => setDate(event.target.value)}
            className="max-w-48"
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="cloture-note">Note de clôture</FieldLabel>
          <Textarea
            id="cloture-note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Crédit soldé, valeur résiduelle levée…"
          />
        </Field>
        <Button onClick={() => close.mutate({ date, note: note.trim() })} disabled={!date || !note.trim() || close.isPending}>
          {close.isPending && <Spinner className="size-4" />}
          Clôturer le dossier
        </Button>
      </CardContent>
    </Card>
  );
}
