"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus } from "lucide-react";
import { getErrorMessage } from "@/lib/api-error";
import { SubmitButton } from "@/components/shared/submit-button";
import { useSaveSupplier } from "./useSupplier";
import { supplierSchema, type Supplier, type SupplierInput } from "./schema";
import { Button } from "@/components/ui/button";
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

const FIELDS: ReadonlyArray<{ name: keyof SupplierInput; label: string; placeholder?: string }> = [
  { name: "raisonSociale", label: "Raison sociale" },
  { name: "formeJuridique", label: "Forme juridique", placeholder: "SARL" },
  { name: "capitalSocial", label: "Capital social", placeholder: "GNF 1 000 000" },
  { name: "siegeSocial", label: "Siège social" },
  { name: "rccm", label: "RCCM (numéro et date)" },
  { name: "representantNom", label: "Représentant" },
  { name: "representantFonction", label: "Fonction du représentant", placeholder: "Gérant statutaire" },
];

function toFormValues(supplier?: Supplier): SupplierInput {
  return Object.fromEntries(FIELDS.map(({ name }) => [name, supplier?.[name] ?? ""])) as SupplierInput;
}

/**
 * Adds a supplier to the referential, or edits one. An edit shows on every
 * dossier that uses the supplier: that is the point of entering it once.
 */
export function SupplierDialog({
  supplier,
  onSaved,
}: Readonly<{ supplier?: Supplier; onSaved?: (supplier: Supplier) => void }>) {
  const [open, setOpen] = useState(false);
  const save = useSaveSupplier(supplier?.id);
  const form = useForm<SupplierInput>({ resolver: zodResolver(supplierSchema), defaultValues: toFormValues(supplier) });

  function onOpenChange(next: boolean) {
    if (next) form.reset(toFormValues(supplier));
    setOpen(next);
  }

  function onSubmit(values: SupplierInput) {
    save.mutate(values, {
      onSuccess: (saved) => {
        onSaved?.(saved);
        setOpen(false);
      },
      onError: (error) => form.setError("root", { message: getErrorMessage(error) }),
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          {supplier ? <Pencil /> : <Plus />}
          {supplier ? "Modifier le fournisseur" : "Nouveau fournisseur"}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{supplier ? "Modifier le fournisseur" : "Nouveau fournisseur"}</DialogTitle>
          <DialogDescription>Saisi une fois, repris sur la fiche d&apos;analyse, le bon de commande et le bon à livrer.</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(event) => {
            event.stopPropagation();
            void form.handleSubmit(onSubmit)(event);
          }}
          noValidate
        >
          <FieldGroup className="grid gap-4 sm:grid-cols-2">
            {FIELDS.map(({ name, label, placeholder }) => (
              <Controller
                key={name}
                control={form.control}
                name={name}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor={`supplier-${name}`}>{label}</FieldLabel>
                    <Input
                      {...field}
                      value={field.value ?? ""}
                      id={`supplier-${name}`}
                      placeholder={placeholder}
                      aria-invalid={fieldState.invalid}
                    />
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />
            ))}
          </FieldGroup>
          {form.formState.errors.root && (
            <Field data-invalid className="mt-4">
              <FieldError errors={[form.formState.errors.root]} />
            </Field>
          )}
          <DialogFooter className="mt-6">
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Annuler
              </Button>
            </DialogClose>
            <SubmitButton formState={{ isSubmitting: save.isPending }} pendingLabel="Enregistrement…">
              Enregistrer
            </SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
