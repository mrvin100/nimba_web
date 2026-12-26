"use client";

import { useForm } from "react-hook-form";
import { getErrorMessage } from "@/lib/api-error";
import { formatDate } from "@/lib/format";
import { SubmitButton } from "@/components/shared/submit-button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useFaObservations, useUpdateFaSection } from "./useAnalysisSheet";
import type { FaObservation, FaObservationsContent, FaSection } from "./schema";

const SOURCES: { source: FaObservation["source"]; title: string }[] = [
  { source: "DCM", title: "Observations de la DCM" },
  { source: "COMITE", title: "Observations du comité de crédit" },
];

/** A, B, … Z, AA … — the models' numbering of observations. */
function letter(index: number): string {
  return index < 26 ? String.fromCharCode(65 + index) : letter(Math.floor(index / 26) - 1) + String.fromCharCode(65 + (index % 26));
}

/**
 * The observations the DCM and the comité made when returning the dossier, read
 * from the workflow and never retyped: the analyst only writes the answer to
 * each, printed in the « éléments de réponse » column of the export.
 */
export function FaObservationsSection({
  caseId,
  section,
  locked,
}: Readonly<{ caseId: string; section: FaSection; locked: boolean }>) {
  const { data: observations, isPending } = useFaObservations(caseId);
  const update = useUpdateFaSection(caseId);
  const form = useForm<Record<string, string>>({
    values: Object.fromEntries((observations ?? []).map((item) => [item.id, item.reponse ?? ""])),
  });

  if (isPending) return <Skeleton className="h-32 w-full" />;
  if (!observations?.length) {
    return (
      <p className="text-sm text-muted-foreground">
        Aucune observation pour l&apos;instant. Celles de la DCM et du comité apparaîtront ici quand le dossier vous sera
        renvoyé.
      </p>
    );
  }

  function onSubmit(values: Record<string, string>) {
    const content: FaObservationsContent = {
      reponses: Object.fromEntries(Object.entries(values).filter(([, text]) => text.trim() !== "")),
    };
    update.mutate(
      { key: section.key, contentJson: JSON.stringify(content) },
      { onError: (error) => form.setError("root", { message: getErrorMessage(error) }) },
    );
  }

  const groups = SOURCES.map(({ source, title }) => ({
    title,
    items: observations.filter((item) => item.source === source),
  })).filter((group) => group.items.length > 0);

  const body = groups.map((group) => (
    <div key={group.title} className="space-y-3">
      <p className="text-sm font-medium">{group.title}</p>
      {group.items.map((item, index) => (
        <Field key={item.id}>
          <FieldLabel htmlFor={`observation-${item.id}`}>
            {letter(index)}. {item.observation}
            <span className="ml-2 font-normal text-muted-foreground">({formatDate(item.occurredAt)})</span>
          </FieldLabel>
          {locked ? (
            <p className="whitespace-pre-wrap text-sm">{item.reponse || "Pas encore de réponse."}</p>
          ) : (
            <Textarea id={`observation-${item.id}`} rows={2} placeholder="Élément de réponse…" {...form.register(item.id)} />
          )}
        </Field>
      ))}
    </div>
  ));

  if (locked) return <div className="space-y-6">{body}</div>;

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-6">
      {body}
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
