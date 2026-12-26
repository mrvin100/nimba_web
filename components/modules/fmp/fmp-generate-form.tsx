"use client";

import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FileText } from "lucide-react";
import { useCreditCase } from "@/components/modules/credit-case";
import { getErrorMessage } from "@/lib/api-error";
import { SubmitButton } from "@/components/shared/submit-button";
import { useCreateFmp } from "./useFmp";
import { createFmpSchema, type CreateFmpInput } from "./schema";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

/** The DCM's one-step FMP generation form — a pure extract, so there is nothing to draft or edit afterward. */
export function FmpGenerateForm({ caseId }: Readonly<{ caseId: string }>) {
  const create = useCreateFmp(caseId);
  const { data: creditCase } = useCreditCase(caseId);
  const form = useForm<CreateFmpInput>({
    resolver: zodResolver(createFmpSchema),
    defaultValues: { numeroPret: "", garantieRef: "", objetFinancement: creditCase?.objetFinancement ?? "" },
  });

  // The objet is the dossier's own entry: prefilled once the dossier is loaded, unless already typed here.
  const dossierObjet = creditCase?.objetFinancement;
  useEffect(() => {
    if (dossierObjet && !form.getFieldState("objetFinancement").isDirty) form.setValue("objetFinancement", dossierObjet);
  }, [dossierObjet, form]);

  function onSubmit(values: CreateFmpInput) {
    create.mutate(values, { onError: (error) => form.setError("root", { message: getErrorMessage(error) }) });
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="flex flex-col gap-3">
      <FieldGroup className="flex flex-row gap-3">
        <Controller
          control={form.control}
          name="numeroPret"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid} className="flex-1">
              <FieldLabel htmlFor={field.name}>N° de prêt</FieldLabel>
              <Input {...field} id={field.name} aria-invalid={fieldState.invalid} />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
        <Controller
          control={form.control}
          name="garantieRef"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid} className="flex-1">
              <FieldLabel htmlFor={field.name}>Référence garantie (optionnel)</FieldLabel>
              <Input {...field} value={field.value ?? ""} id={field.name} aria-invalid={fieldState.invalid} />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
      </FieldGroup>
      <Controller
        control={form.control}
        name="objetFinancement"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Objet du financement</FieldLabel>
            <Input
              {...field}
              value={field.value ?? ""}
              id={field.name}
              placeholder="l’acquisition de 02 camions citernes pour le transport de carburant"
              aria-invalid={fieldState.invalid}
            />
            <FieldDescription>
              Repris du dossier ; une modification ici met aussi à jour le dossier (fiche d&apos;analyse, notification).
            </FieldDescription>
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />
      {form.formState.errors.root && (
        <Field data-invalid>
          <FieldError errors={[form.formState.errors.root]} />
        </Field>
      )}
      <div>
        <SubmitButton formState={{ isSubmitting: create.isPending }} pendingLabel="Génération…">
          <FileText />
          Générer la FMP
        </SubmitButton>
      </div>
    </form>
  );
}
