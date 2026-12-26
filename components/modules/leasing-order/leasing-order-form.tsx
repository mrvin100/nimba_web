"use client";

import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FileText } from "lucide-react";
import type { CreditCase } from "@/components/modules/credit-case";
import { SignatoryFieldsGroup } from "@/components/modules/signatory";
import { SupplierField } from "@/components/modules/supplier";
import { getErrorMessage } from "@/lib/api-error";
import { SubmitButton } from "@/components/shared/submit-button";
import { useSaveLeasingOrder } from "./useLeasingOrder";
import { LEASING_ORDER_KINDS, leasingOrderSchema, type LeasingOrder, type LeasingOrderInput, type LeasingOrderKind } from "./schema";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

function today(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * The form's starting values: the bon itself when it exists; otherwise the
 * other bon of the dossier (the bon à livrer repeats the bon de commande's
 * equipment line and signatories), with the dossier's own contract number
 * and supplier in every case.
 */
function toFormValues(creditCase: CreditCase | undefined, order: LeasingOrder | null, sibling: LeasingOrder | null): LeasingOrderInput {
  const source = order ?? sibling;
  const signatory = (value: LeasingOrder["signataire1"] | undefined) => ({
    nom: value?.nom ?? "",
    titre: value?.titre ?? "",
    civilite: value?.civilite ?? "",
  });
  return {
    numeroContratLeasing: creditCase?.numeroContratLeasing ?? "",
    supplierId: creditCase?.supplierId ?? null,
    materiel: source?.materiel ?? "",
    dateLivraison: source?.dateLivraison ?? "",
    prixTtc: source?.prixTtc ?? undefined,
    conditionsReglement: order?.conditionsReglement ?? "",
    documentDate: order?.documentDate ?? today(),
    signataire1: signatory(source?.signataire1),
    signataire2: signatory(source?.signataire2),
  };
}

export function LeasingOrderForm({
  caseId,
  kind,
  creditCase,
  order,
  sibling,
  onDone,
}: Readonly<{
  caseId: string;
  kind: LeasingOrderKind;
  creditCase: CreditCase | undefined;
  order: LeasingOrder | null;
  sibling: LeasingOrder | null;
  onDone?: () => void;
}>) {
  const save = useSaveLeasingOrder(caseId, kind);
  const form = useForm<LeasingOrderInput>({
    resolver: zodResolver(leasingOrderSchema),
    defaultValues: toFormValues(creditCase, order, sibling),
  });
  const prefix = LEASING_ORDER_KINDS[kind].path;

  function onSubmit(values: LeasingOrderInput) {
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
          name="numeroContratLeasing"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={`${prefix}-numero`}>N° du contrat de leasing</FieldLabel>
              <Input {...field} value={field.value ?? ""} id={`${prefix}-numero`} aria-invalid={fieldState.invalid} />
              <FieldDescription>Valeur du dossier, commune aux deux bons.</FieldDescription>
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
        <Controller
          control={form.control}
          name="documentDate"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={`${prefix}-date`}>Date du bon</FieldLabel>
              <Input {...field} type="date" id={`${prefix}-date`} aria-invalid={fieldState.invalid} />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
      </FieldGroup>

      <Controller
        control={form.control}
        name="supplierId"
        render={({ field }) => <SupplierField id={`${prefix}-supplier`} value={field.value} onChange={field.onChange} />}
      />

      <FieldGroup className="grid gap-4 sm:grid-cols-3">
        <Controller
          control={form.control}
          name="materiel"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid} className="sm:col-span-3">
              <FieldLabel htmlFor={`${prefix}-materiel`}>Matériel</FieldLabel>
              <Input {...field} id={`${prefix}-materiel`} placeholder="02 véhicules utilitaires" aria-invalid={fieldState.invalid} />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
        <Controller
          control={form.control}
          name="dateLivraison"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={`${prefix}-livraison`}>Date prévisionnelle de livraison</FieldLabel>
              <Input {...field} value={field.value ?? ""} type="date" id={`${prefix}-livraison`} aria-invalid={fieldState.invalid} />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
        <Controller
          control={form.control}
          name="prixTtc"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={`${prefix}-prix`}>Prix TTC</FieldLabel>
              <Input
                id={`${prefix}-prix`}
                inputMode="numeric"
                value={field.value ?? ""}
                onChange={(event) => field.onChange(event.target.value === "" ? undefined : event.target.value)}
                onBlur={field.onBlur}
                aria-invalid={fieldState.invalid}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
      </FieldGroup>

      {kind === "BON_COMMANDE" && (
        <Controller
          control={form.control}
          name="conditionsReglement"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={`${prefix}-conditions`}>Conditions de règlement</FieldLabel>
              <Textarea
                {...field}
                value={field.value ?? ""}
                id={`${prefix}-conditions`}
                rows={3}
                placeholder={"40% à la livraison\n60% via 2 traites avalisées"}
                aria-invalid={fieldState.invalid}
              />
              <FieldDescription>Une ligne par échéance.</FieldDescription>
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
      )}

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
          {order ? "Enregistrer" : `Générer le ${LEASING_ORDER_KINDS[kind].title.toLowerCase()}`}
        </SubmitButton>
        {order && onDone && (
          <Button type="button" variant="outline" onClick={onDone}>
            Annuler
          </Button>
        )}
      </div>
    </form>
  );
}
