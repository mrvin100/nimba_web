"use client";

import { useState } from "react";
import { Controller, useWatch, type Control, type FieldValues, type Path, type PathValue, type UseFormSetValue } from "react-hook-form";
import { CIVILITY_LABELS } from "@/components/modules/identity";
import { SignatoryCombobox } from "./signatory-combobox";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

/**
 * One signatory of a generated letter, chosen like a caution's: a known
 * signatory fills nom, titre and civilité in one pick; « Modifier » reopens
 * the fields for a manual correction. Shared by every document form that
 * prints two signatories (notification, bons de commande et à livrer).
 */
export function SignatoryFieldsGroup<T extends FieldValues>({
  label,
  control,
  setValue,
  nomName,
  titreName,
  civiliteName,
}: Readonly<{
  label: string;
  control: Control<T>;
  setValue: UseFormSetValue<T>;
  nomName: Path<T>;
  titreName: Path<T>;
  civiliteName: Path<T>;
}>) {
  const [locked, setLocked] = useState(false);
  const civilite = useWatch({ control, name: civiliteName }) as string | undefined;

  return (
    <div className="space-y-3 rounded-md border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">
          {label}
          {civilite && ` (${civilite})`}
        </p>
        <SignatoryCombobox
          onSelect={(nom, titre, civility) => {
            const options = { shouldDirty: true, shouldValidate: true };
            setValue(nomName, nom as PathValue<T, Path<T>>, options);
            setValue(titreName, titre as PathValue<T, Path<T>>, options);
            setValue(civiliteName, (civility ? CIVILITY_LABELS[civility] : "") as PathValue<T, Path<T>>, { shouldDirty: true });
            setLocked(true);
          }}
        />
      </div>
      <Controller
        control={control}
        name={nomName}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Nom complet</FieldLabel>
            <Input {...field} value={field.value ?? ""} id={field.name} disabled={locked} aria-invalid={fieldState.invalid} />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />
      <Controller
        control={control}
        name={titreName}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Titre</FieldLabel>
            <Input {...field} value={field.value ?? ""} id={field.name} disabled={locked} aria-invalid={fieldState.invalid} />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />
      {locked && (
        <Button type="button" variant="ghost" size="sm" onClick={() => setLocked(false)}>
          Modifier
        </Button>
      )}
    </div>
  );
}
