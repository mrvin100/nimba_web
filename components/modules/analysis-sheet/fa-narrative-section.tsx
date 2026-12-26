"use client";

import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { getErrorMessage } from "@/lib/api-error";
import { RichTextEditor, RichTextView } from "@/components/shared/rich-text-editor";
import { SubmitButton } from "@/components/shared/submit-button";
import { Field, FieldError } from "@/components/ui/field";
import { useUpdateFaSection } from "./useAnalysisSheet";
import { faSectionContentSchema, type FaSection, type FaSectionContentInput } from "./schema";

/**
 * A writing zone (proposition de décision, synthèses, points forts…) with
 * Word-like formatting — locked once the FA is published. Starts from the
 * section's usual text when it has one (e.g. the conditions d'acquisition).
 */
export function FaNarrativeSection({
  caseId,
  section,
  locked,
}: Readonly<{ caseId: string; section: FaSection; locked: boolean }>) {
  const update = useUpdateFaSection(caseId);
  const form = useForm<FaSectionContentInput>({
    resolver: zodResolver(faSectionContentSchema),
    values: { contentJson: section.contentJson ?? section.defaultContentJson ?? "" },
  });

  if (locked) {
    return <RichTextView value={section.contentJson ?? section.defaultContentJson} empty="Aucune note." />;
  }

  function onSubmit(values: FaSectionContentInput) {
    update.mutate(
      { key: section.key, contentJson: values.contentJson || null },
      { onError: (error) => form.setError("root", { message: getErrorMessage(error) }) },
    );
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-3">
      <Controller
        control={form.control}
        name="contentJson"
        render={({ field }) => (
          <RichTextEditor value={field.value ?? ""} onChange={field.onChange} ariaLabel={section.label} />
        )}
      />
      {form.formState.errors.contentJson && (
        <Field data-invalid>
          <FieldError errors={[form.formState.errors.contentJson]} />
        </Field>
      )}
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
