"use client";

import { useSuppliers } from "./useSupplier";
import { SupplierDialog } from "./supplier-dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const NONE = "AUCUN";

/**
 * Picks the dossier's supplier from the referential, with a shortcut to add
 * a new one or correct the chosen one without leaving the form.
 */
export function SupplierField({
  id,
  value,
  onChange,
}: Readonly<{ id: string; value: string | null | undefined; onChange: (supplierId: string | null) => void }>) {
  const { data: suppliers } = useSuppliers();
  const selected = suppliers?.find((supplier) => supplier.id === value);

  return (
    <Field>
      <FieldLabel htmlFor={id}>Fournisseur</FieldLabel>
      <div className="flex flex-wrap gap-2">
        <Select value={value ?? NONE} onValueChange={(next) => onChange(next === NONE ? null : next)}>
          <SelectTrigger id={id} className="min-w-56 flex-1">
            <SelectValue placeholder="Choisir" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE}>Non choisi</SelectItem>
            {suppliers?.map((supplier) => (
              <SelectItem key={supplier.id} value={supplier.id}>
                {supplier.raisonSociale}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {selected && <SupplierDialog supplier={selected} />}
        <SupplierDialog onSaved={(saved) => onChange(saved.id)} />
      </div>
      <FieldDescription>Repris sur la fiche d&apos;analyse (concessionnaire) et sur les bons de commande et à livrer.</FieldDescription>
    </Field>
  );
}
