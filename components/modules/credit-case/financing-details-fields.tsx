"use client";

import { Controller, type Control, type FieldValues, type Path } from "react-hook-form";
import { GUARANTEE_CONVENTION_LABELS, type GuaranteeConvention } from "./schema";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const NO_CONVENTION = "AUCUNE";

/**
 * The dossier's objet du financement and convention des garanties: one entry,
 * reused by the fiche d'analyse, the notification de financement and the FMP.
 * Shared by the overview card's dialog and the notification form, so the two
 * entry screens never drift apart.
 */
export function FinancingDetailsFields<T extends FieldValues>({
  control,
  objetName,
  conventionName,
}: Readonly<{ control: Control<T>; objetName: Path<T>; conventionName: Path<T> }>) {
  return (
    <>
      <Controller
        control={control}
        name={objetName}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Objet du financement</FieldLabel>
            <Textarea
              {...field}
              value={field.value ?? ""}
              id={field.name}
              rows={2}
              placeholder="l'acquisition de deux (02) véhicules utilitaires"
              aria-invalid={fieldState.invalid}
            />
            <FieldDescription>
              Imprimé dans la décision : « … un crédit-bail de GNF … pour l&apos;acquisition de … sur une durée de 24 mois ».
            </FieldDescription>
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />
      <Controller
        control={control}
        name={conventionName}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={field.name}>Convention des garanties à recueillir</FieldLabel>
            <Select
              value={(field.value as GuaranteeConvention | null | undefined) ?? NO_CONVENTION}
              onValueChange={(value) => field.onChange(value === NO_CONVENTION ? null : value)}
            >
              <SelectTrigger id={field.name} className="w-full" aria-invalid={fieldState.invalid}>
                <SelectValue placeholder="Choisir" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_CONVENTION}>Non précisée</SelectItem>
                {(Object.keys(GUARANTEE_CONVENTION_LABELS) as GuaranteeConvention[]).map((convention) => (
                  <SelectItem key={convention} value={convention}>
                    {GUARANTEE_CONVENTION_LABELS[convention]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldDescription>Imprimée avant la liste : « Convention sous seing privé avec : ».</FieldDescription>
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />
    </>
  );
}
