"use client";

import { useForm } from "react-hook-form";
import { getErrorMessage } from "@/lib/api-error";
import { SubmitButton } from "@/components/shared/submit-button";
import { Badge } from "@/components/ui/badge";
import { Field, FieldError } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useFaRatios, useUpdateFaSection } from "./useAnalysisSheet";
import type { FaRatio, FaRatiosContent, FaSection } from "./schema";

function parseContent(json: string | null): FaRatiosContent {
  if (!json) return { observations: {} };
  try {
    const parsed = JSON.parse(json) as FaRatiosContent;
    return { observations: parsed.observations ?? {} };
  } catch {
    return { observations: {} };
  }
}

function Value({ ratio }: Readonly<{ ratio: FaRatio }>) {
  if (ratio.valeurPct === null) return <span className="text-muted-foreground">À calculer</span>;
  return (
    <Badge variant={ratio.conforme ? "secondary" : "destructive"} className="tabular-nums">
      {ratio.valeurPct} %
    </Badge>
  );
}

/**
 * The ratio synthesis: Nimba computes the five ratios from the bilan (1.14.1)
 * and the compte de résultat (1.14.2) against the bank's norms, the analyst
 * only writes an observation per ratio. A ratio stays « À calculer » until the
 * figures it needs are captured.
 */
export function FaRatiosSection({
  caseId,
  section,
  locked,
}: Readonly<{ caseId: string; section: FaSection; locked: boolean }>) {
  const { data: ratios, isPending } = useFaRatios(caseId);
  const update = useUpdateFaSection(caseId);
  const saved = parseContent(section.contentJson);
  const form = useForm<Record<string, string>>({
    values: Object.fromEntries((ratios ?? []).map((ratio) => [ratio.code, saved.observations[ratio.code] ?? ""])),
  });

  if (isPending) return <Skeleton className="h-40 w-full" />;

  function onSubmit(values: Record<string, string>) {
    const content: FaRatiosContent = {
      observations: Object.fromEntries(Object.entries(values).filter(([, text]) => text.trim() !== "")),
    };
    update.mutate(
      { key: section.key, contentJson: JSON.stringify(content) },
      { onError: (error) => form.setError("root", { message: getErrorMessage(error) }) },
    );
  }

  const table = (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Désignation</TableHead>
            <TableHead>Méthode de calcul</TableHead>
            <TableHead>Norme</TableHead>
            <TableHead>Valeur obtenue</TableHead>
            <TableHead className="min-w-64">Observations</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {(ratios ?? []).map((ratio) => (
            <TableRow key={ratio.code}>
              <TableCell className="align-top font-medium">{ratio.designation}</TableCell>
              <TableCell className="align-top text-muted-foreground">{ratio.methode}</TableCell>
              <TableCell className="align-top">{ratio.norme}</TableCell>
              <TableCell className="align-top">
                <Value ratio={ratio} />
              </TableCell>
              <TableCell className="align-top">
                {locked ? (
                  <p className="whitespace-pre-wrap text-sm">{saved.observations[ratio.code] || "—"}</p>
                ) : (
                  <Textarea {...form.register(ratio.code)} rows={2} aria-label={`Observation : ${ratio.designation}`} />
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );

  if (locked) return table;

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Les valeurs sont calculées à partir du bilan et du compte de résultat saisis en 1.14, sur le dernier exercice.
      </p>
      {table}
      {form.formState.errors.root && (
        <Field data-invalid>
          <FieldError errors={[form.formState.errors.root]} />
        </Field>
      )}
      <div className="flex justify-end">
        <SubmitButton
          formState={{ isSubmitting: update.isPending, isDirty: form.formState.isDirty }}
          requireDirty
          pendingLabel="Enregistrement…"
          variant="outline"
        >
          Enregistrer
        </SubmitButton>
      </div>
    </form>
  );
}
