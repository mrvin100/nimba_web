"use client";

import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FileText } from "lucide-react";
import { FinancingDetailsFields } from "@/components/modules/credit-case/financing-details-fields";
import type { CreditCase } from "@/components/modules/credit-case";
import { SignatoryFieldsGroup } from "@/components/modules/signatory";
import { getErrorMessage } from "@/lib/api-error";
import { SubmitButton } from "@/components/shared/submit-button";
import { useSaveFinancingNotice } from "./useFinancingNotice";
import { financingNoticeSchema, type FinancingNotice, type FinancingNoticeInput } from "./schema";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const CIVILITY_OPTIONS = ["Monsieur", "Madame"] as const;

function today(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function toFormValues(creditCase: CreditCase | undefined, notice: FinancingNotice | null): FinancingNoticeInput {
  const signatory = (value: FinancingNotice["signataire1"] | undefined) => ({
    nom: value?.nom ?? "",
    titre: value?.titre ?? "",
    civilite: value?.civilite ?? "",
  });
  return {
    reference: notice?.reference ?? "",
    noticeDate: notice?.noticeDate ?? today(),
    destinataireFonction: notice?.destinataireFonction ?? "Gérant",
    destinataireCivilite: notice?.destinataireCivilite ?? "Monsieur",
    // The dossier's own values: entered once, prefilled everywhere.
    objetFinancement: creditCase?.objetFinancement ?? notice?.objetFinancement ?? "",
    conventionGaranties: creditCase?.conventionGaranties ?? notice?.conventionGaranties ?? null,
    signataire1: signatory(notice?.signataire1),
    signataire2: signatory(notice?.signataire2),
  };
}

/**
 * Generates or edits the notification de financement. The decision itself
 * comes from the finalized PV and is not entered here; the form only holds
 * the letter's own data. The objet and the convention are the dossier's
 * values: prefilled, and saved back to the dossier when changed here.
 */
export function FinancingNoticeForm({
  caseId,
  creditCase,
  notice,
  onDone,
}: Readonly<{ caseId: string; creditCase: CreditCase | undefined; notice: FinancingNotice | null; onDone?: () => void }>) {
  const save = useSaveFinancingNotice(caseId, notice ? "update" : "create");
  const form = useForm<FinancingNoticeInput>({
    resolver: zodResolver(financingNoticeSchema),
    defaultValues: toFormValues(creditCase, notice),
  });

  function onSubmit(values: FinancingNoticeInput) {
    save.mutate(values, {
      onSuccess: () => onDone?.(),
      onError: (error) => form.setError("root", { message: getErrorMessage(error) }),
    });
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-6">
      <FieldGroup className="grid gap-4 sm:grid-cols-2">
        <Controller
          control={form.control}
          name="reference"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={field.name}>Référence</FieldLabel>
              <Input {...field} value={field.value ?? ""} id={field.name} placeholder="N°/…/AFBG/EXCO/DRI/26" />
              <FieldDescription>Laissée vide, le modèle à compléter à la main est imprimé.</FieldDescription>
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
        <Controller
          control={form.control}
          name="noticeDate"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={field.name}>Date</FieldLabel>
              <Input {...field} type="date" id={field.name} aria-invalid={fieldState.invalid} />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
        <Controller
          control={form.control}
          name="destinataireCivilite"
          render={({ field }) => (
            <Field>
              <FieldLabel htmlFor={field.name}>Civilité du destinataire</FieldLabel>
              <Select value={field.value || "Monsieur"} onValueChange={field.onChange}>
                <SelectTrigger id={field.name} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CIVILITY_OPTIONS.map((civility) => (
                    <SelectItem key={civility} value={civility}>
                      {civility}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
        />
        <Controller
          control={form.control}
          name="destinataireFonction"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={field.name}>Fonction du destinataire</FieldLabel>
              <Input {...field} id={field.name} placeholder="Gérant" aria-invalid={fieldState.invalid} />
              <FieldDescription>Imprimée « ATTN : Le Gérant » et dans la formule de politesse.</FieldDescription>
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
      </FieldGroup>

      <FieldGroup>
        <FinancingDetailsFields control={form.control} objetName="objetFinancement" conventionName="conventionGaranties" />
      </FieldGroup>

      <div className="grid gap-4 sm:grid-cols-2">
        <SignatoryFieldsGroup
          label="Signataire de gauche"
          control={form.control}
          setValue={form.setValue}
          nomName="signataire1.nom"
          titreName="signataire1.titre"
          civiliteName="signataire1.civilite"
        />
        <SignatoryFieldsGroup
          label="Signataire de droite"
          control={form.control}
          setValue={form.setValue}
          nomName="signataire2.nom"
          titreName="signataire2.titre"
          civiliteName="signataire2.civilite"
        />
      </div>

      {form.formState.errors.root && (
        <Field data-invalid>
          <FieldError errors={[form.formState.errors.root]} />
        </Field>
      )}
      <div className="flex gap-2">
        <SubmitButton formState={{ isSubmitting: save.isPending }} pendingLabel="Enregistrement…">
          <FileText />
          {notice ? "Enregistrer" : "Générer la notification"}
        </SubmitButton>
        {notice && onDone && (
          <Button type="button" variant="outline" onClick={onDone}>
            Annuler
          </Button>
        )}
      </div>
    </form>
  );
}
