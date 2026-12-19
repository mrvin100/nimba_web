"use client";

import { useState } from "react";
import { ChevronDown, Star } from "lucide-react";
import { formatDateTime, formatScore } from "@/lib/format";
import { useDrcScoring, useScoreDossier } from "./useScoring";
import type { DrcPillar, DrcScore } from "./schema";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

/** The weighted mean of the marks, out of 5 (same formula as the server's). */
function weightedScore(pillars: DrcPillar[], marks: Record<string, number | undefined>): number | null {
  if (pillars.some((pillar) => !marks[pillar.pilier])) return null;
  const weight = pillars.reduce((sum, pillar) => sum + pillar.weightPct, 0);
  return pillars.reduce((sum, pillar) => sum + (marks[pillar.pilier] ?? 0) * pillar.weightPct, 0) / weight;
}

function ScoreDialog({ caseId, pillars, last }: Readonly<{ caseId: string; pillars: DrcPillar[]; last?: DrcScore }>) {
  const [open, setOpen] = useState(false);
  const [marks, setMarks] = useState<Record<string, number | undefined>>({});
  const [comments, setComments] = useState<Record<string, string>>({});
  const [observation, setObservation] = useState("");
  const scoreDossier = useScoreDossier(caseId);
  const preview = weightedScore(pillars, marks);

  function onOpenChange(next: boolean) {
    if (next) {
      // Start from the last scoring, so a new version only changes what moved.
      setMarks(Object.fromEntries((last?.lines ?? []).map((line) => [line.pilier, line.mark])));
      setComments(Object.fromEntries((last?.lines ?? []).map((line) => [line.pilier, line.comment ?? ""])));
      setObservation(last?.observation ?? "");
    }
    setOpen(next);
  }

  function submit() {
    scoreDossier.mutate(
      {
        marks: pillars.map((pillar) => ({
          pilier: pillar.pilier,
          mark: marks[pillar.pilier]!,
          comment: comments[pillar.pilier]?.trim() || undefined,
        })),
        observation: observation.trim() || undefined,
      },
      { onSuccess: () => setOpen(false) },
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Star />
          {last ? "Noter à nouveau" : "Noter le dossier"}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Notation DRC</DialogTitle>
          <DialogDescription>
            Une note de 1 à 5 par pilier de la fiche d&apos;analyse, chacun pesant le même poids. La notation est
            enregistrée comme une nouvelle version, les précédentes restent consultables.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {pillars.map((pillar) => (
            <div key={pillar.pilier} className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_7rem]">
              <Field>
                <FieldLabel htmlFor={`comment-${pillar.pilier}`}>
                  {pillar.label} ({pillar.weightPct} %)
                </FieldLabel>
                <Input
                  id={`comment-${pillar.pilier}`}
                  placeholder="Commentaire (optionnel)"
                  value={comments[pillar.pilier] ?? ""}
                  onChange={(event) => setComments((current) => ({ ...current, [pillar.pilier]: event.target.value }))}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor={`mark-${pillar.pilier}`}>Note</FieldLabel>
                <Select
                  value={marks[pillar.pilier] ? String(marks[pillar.pilier]) : undefined}
                  onValueChange={(value) => setMarks((current) => ({ ...current, [pillar.pilier]: Number(value) }))}
                >
                  <SelectTrigger id={`mark-${pillar.pilier}`} className="w-full" aria-label={`Note ${pillar.label}`}>
                    <SelectValue placeholder="—" />
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3, 4, 5].map((value) => (
                      <SelectItem key={value} value={String(value)}>
                        {value} / 5
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
          ))}
          <Field>
            <FieldLabel htmlFor="drc-observation">Observations</FieldLabel>
            <Textarea id="drc-observation" rows={3} value={observation} onChange={(event) => setObservation(event.target.value)} />
          </Field>
          <p className="text-sm">
            Note finale : <span className="font-semibold tabular-nums">{preview === null ? "—" : formatScore(preview)}</span>
          </p>
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="outline">
              Annuler
            </Button>
          </DialogClose>
          <Button onClick={submit} disabled={preview === null || scoreDossier.isPending}>
            {scoreDossier.isPending ? "Enregistrement…" : "Enregistrer la notation"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The DRC's scoring of the dossier: the latest version (a mark out of 5 per
 * pillar and the weighted final score, with its author and observations), the
 * earlier versions behind a toggle, and the scoring dialog for a DRC member
 * during the analysis. Hidden while the dossier has no score and nobody may
 * score it yet.
 */
export function DrcScoringCard({ caseId }: Readonly<{ caseId: string }>) {
  const { data } = useDrcScoring(caseId);
  const [historyOpen, setHistoryOpen] = useState(false);
  if (!data || (data.versions.length === 0 && !data.canScore)) return null;

  const [latest, ...earlier] = data.versions;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <CardTitle className="text-base">Notation DRC</CardTitle>
            <CardDescription>Une note sur 5 par pilier de la fiche d&apos;analyse, poids égaux.</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            {latest && <Badge variant="secondary">{formatScore(latest.finalScore)}</Badge>}
            {data.canScore && <ScoreDialog caseId={caseId} pillars={data.pillars} last={latest} />}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {!latest ? (
          <p className="text-sm text-muted-foreground">Pas encore notée.</p>
        ) : (
          <>
            <div className="divide-y rounded-md border">
              {latest.lines.map((line) => (
                <div key={line.pilier} className="flex items-start justify-between gap-4 px-3 py-2 text-sm">
                  <div>
                    <p>{line.label}</p>
                    {line.comment && <p className="text-muted-foreground">{line.comment}</p>}
                  </div>
                  <span className="shrink-0 font-medium tabular-nums">{line.mark} / 5</span>
                </div>
              ))}
              <div className="flex items-center justify-between gap-4 px-3 py-2 text-sm font-semibold">
                <span>Note finale</span>
                <span className="tabular-nums">{formatScore(latest.finalScore)}</span>
              </div>
            </div>
            {latest.observation && <p className="text-sm">{latest.observation}</p>}
            <p className="text-xs text-muted-foreground">
              Version {latest.version}, par {latest.scoredBy} le {formatDateTime(latest.scoredAt, "long")}
            </p>
            {earlier.length > 0 && (
              <Collapsible open={historyOpen} onOpenChange={setHistoryOpen}>
                <CollapsibleTrigger asChild>
                  <Button variant="ghost" size="sm" className="px-0">
                    <ChevronDown className={historyOpen ? "rotate-180 transition-transform" : "transition-transform"} />
                    Versions précédentes ({earlier.length})
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <ul className="space-y-1 text-sm">
                    {earlier.map((version) => (
                      <li key={version.version} className="flex justify-between gap-4">
                        <span className="text-muted-foreground">
                          Version {version.version}, par {version.scoredBy} le {formatDateTime(version.scoredAt, "long")}
                        </span>
                        <span className="tabular-nums">{formatScore(version.finalScore)}</span>
                      </li>
                    ))}
                  </ul>
                </CollapsibleContent>
              </Collapsible>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
