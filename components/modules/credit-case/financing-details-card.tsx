"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil } from "lucide-react";
import { useSession } from "@/components/modules/identity";
import { SupplierField, useSuppliers } from "@/components/modules/supplier";
import { isDriEditable, useWorkflowState } from "@/components/modules/workflow";
import { getErrorMessage } from "@/lib/api-error";
import { SubmitButton } from "@/components/shared/submit-button";
import { DetailRow } from "./credit-case-detail";
import { FinancingDetailsFields } from "./financing-details-fields";
import { useCreditCase, useUpdateFinancingDetails } from "./useCreditCase";
import {
  financingDetailsSchema,
  GUARANTEE_CONVENTION_LABELS,
  type CreditCase,
  type FinancingDetailsInput,
} from "./schema";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

function toFormValues(creditCase: CreditCase): FinancingDetailsInput {
  return {
    objetFinancement: creditCase.objetFinancement ?? "",
    conventionGaranties: creditCase.conventionGaranties,
    supplierId: creditCase.supplierId,
    numeroContratLeasing: creditCase.numeroContratLeasing ?? "",
  };
}

/**
 * The dossier's objet du financement and convention des garanties, entered
 * once here (or when the DCM generates the notification) and printed by the
 * fiche d'analyse, the notification de financement and the FMP. DRI-only
 * edit while the dossier is still theirs, like the conditions de banque.
 */
export function FinancingDetailsCard({ caseId }: Readonly<{ caseId: string }>) {
  const { data, isPending, isError } = useCreditCase(caseId);
  const { data: workflowState } = useWorkflowState(caseId);
  const session = useSession();
  const canEdit = session.hasDepartment("DRI") && isDriEditable(workflowState?.status);
  const { data: suppliers } = useSuppliers();

  if (isPending) {
    return (
      <Card>
        <CardContent className="space-y-2 pt-6">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
        </CardContent>
      </Card>
    );
  }
  if (isError || !data) return null;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <CardTitle className="text-base">Détails du financement</CardTitle>
            <CardDescription>Saisis une fois, repris sur la fiche d&apos;analyse, la notification, les bons et la FMP.</CardDescription>
          </div>
          {canEdit && <EditFinancingDetailsDialog caseId={caseId} creditCase={data} />}
        </div>
      </CardHeader>
      <CardContent>
        <DetailRow label="Objet du financement">{data.objetFinancement ?? "—"}</DetailRow>
        <DetailRow label="Convention des garanties">
          {data.conventionGaranties ? GUARANTEE_CONVENTION_LABELS[data.conventionGaranties] : "—"}
        </DetailRow>
        <DetailRow label="Fournisseur">
          {suppliers?.find((supplier) => supplier.id === data.supplierId)?.raisonSociale ?? "—"}
        </DetailRow>
        <DetailRow label="N° du contrat de leasing">{data.numeroContratLeasing ?? "—"}</DetailRow>
      </CardContent>
    </Card>
  );
}

function EditFinancingDetailsDialog({ caseId, creditCase }: Readonly<{ caseId: string; creditCase: CreditCase }>) {
  const [open, setOpen] = useState(false);
  const update = useUpdateFinancingDetails(caseId);
  const form = useForm<FinancingDetailsInput>({
    resolver: zodResolver(financingDetailsSchema),
    defaultValues: toFormValues(creditCase),
  });

  function onOpenChange(next: boolean) {
    if (next) form.reset(toFormValues(creditCase));
    setOpen(next);
  }

  function onSubmit(values: FinancingDetailsInput) {
    update.mutate(values, {
      onSuccess: () => setOpen(false),
      onError: (error) => form.setError("root", { message: getErrorMessage(error) }),
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Pencil />
          Modifier
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Détails du financement</DialogTitle>
          <DialogDescription>Repris sur la fiche d&apos;analyse, la notification de financement et la FMP.</DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <FieldGroup>
            <FinancingDetailsFields control={form.control} objetName="objetFinancement" conventionName="conventionGaranties" />
            <Controller
              control={form.control}
              name="supplierId"
              render={({ field }) => <SupplierField id="supplierId" value={field.value} onChange={field.onChange} />}
            />
            <Controller
              control={form.control}
              name="numeroContratLeasing"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={field.name}>N° du contrat de leasing</FieldLabel>
                  <Input {...field} value={field.value ?? ""} id={field.name} aria-invalid={fieldState.invalid} />
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />
            {form.formState.errors.root && (
              <Field data-invalid>
                <FieldError errors={[form.formState.errors.root]} />
              </Field>
            )}
          </FieldGroup>
          <DialogFooter className="mt-6">
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Annuler
              </Button>
            </DialogClose>
            <SubmitButton
              formState={{ isSubmitting: update.isPending, isDirty: form.formState.isDirty }}
              requireDirty
              pendingLabel="Enregistrement…"
            >
              Enregistrer
            </SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
