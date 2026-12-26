"use client";

import { useForm } from "react-hook-form";
import { SubmitButton } from "@/components/shared/submit-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useFaRatioNorms, useUpdateFaRatioNorms } from "./useAnalysisSheet";
import type { FaRatioCode } from "./schema";

const COMPARATOR_LABELS = { SUPERIEUR: "Supérieur à", INFERIEUR: "Inférieur à" } as const;

/**
 * The thresholds the FA's ratio synthesis judges against: the bank's usual
 * values by default. A change applies to every fiche computed afterwards; a
 * published fiche keeps the norms it was published with.
 */
export function FaRatioNormsCard() {
  const { data: norms, isPending } = useFaRatioNorms();
  const update = useUpdateFaRatioNorms();
  const form = useForm<Record<string, string>>({
    values: Object.fromEntries((norms ?? []).map((norm) => [norm.code, String(norm.threshold)])),
  });

  function onSubmit(values: Record<string, string>) {
    const thresholds = Object.fromEntries(
      Object.entries(values)
        .map(([code, value]) => [code, Number(value.replace(",", "."))] as const)
        .filter(([, value]) => Number.isFinite(value) && value >= 0),
    ) as Partial<Record<FaRatioCode, number>>;
    update.mutate(thresholds);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Seuils des ratios</CardTitle>
        <CardDescription>
          Une modification s&apos;applique aux fiches calculées ensuite. Une fiche publiée garde les normes de sa
          publication.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <Skeleton className="h-48 w-full" />
        ) : (
          <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-4">
            {(norms ?? []).map((norm) => (
              <Field key={norm.code}>
                <FieldLabel htmlFor={`norm-${norm.code}`}>{norm.designation}</FieldLabel>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">{COMPARATOR_LABELS[norm.comparator]}</span>
                  <Input
                    id={`norm-${norm.code}`}
                    inputMode="decimal"
                    className="w-28"
                    {...form.register(norm.code, { required: true })}
                  />
                  <span className="text-sm text-muted-foreground">%</span>
                </div>
                <FieldDescription>Valeur habituelle de la banque : {norm.defaultThreshold} %</FieldDescription>
              </Field>
            ))}
            <div className="flex justify-end">
              <SubmitButton
                formState={{ isSubmitting: update.isPending, isDirty: form.formState.isDirty }}
                requireDirty
                pendingLabel="Enregistrement…"
              >
                Enregistrer
              </SubmitButton>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
