"use client";

import { useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FileUp } from "lucide-react";
import { formatDate } from "@/lib/format";
import { useUserStats } from "@/components/modules/admin";
import { useInstallLicence, useLicence } from "./useLicence";
import { installLicenceSchema, type InstallLicenceInput, type LicenceStatus } from "./schema";
import { LICENCE_MODE_LABELS, licenceNotice } from "./licence-text";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";

function modeVariant(mode: LicenceStatus["mode"]) {
  if (mode === "ACTIVE") return "default" as const;
  if (mode === "GRACE" || mode === "READ_ONLY") return "destructive" as const;
  return "secondary" as const;
}

/**
 * The licence screen: what the installed licence grants and how many accounts
 * it counts, and the form to install the licence file the vendor sends.
 */
export function LicenceCard() {
  const { data, isPending, isError } = useLicence();
  const stats = useUserStats();
  const install = useInstallLicence();
  const fileRef = useRef<HTMLInputElement>(null);
  const form = useForm<InstallLicenceInput>({ resolver: zodResolver(installLicenceSchema), defaultValues: { token: "" } });

  if (isPending) return <Skeleton className="h-72 w-full" />;
  if (isError || !data) return <p className="text-sm text-destructive">Impossible de lire la licence. Veuillez réessayer.</p>;

  const notice = licenceNotice(data);
  const counted = stats.data?.licensed;

  async function readFile(file: File | undefined) {
    if (!file) return;
    form.setValue("token", (await file.text()).trim(), { shouldValidate: true });
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Licence
          <Badge variant={modeVariant(data.mode)} data-testid="licence-mode">
            {LICENCE_MODE_LABELS[data.mode]}
          </Badge>
        </CardTitle>
        <CardDescription>
          Abonnement de l’établissement, vérifié sur cette installation sans connexion à Internet.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {data.mode === "UNMANAGED" ? (
          <p className="text-sm text-muted-foreground">Les licences ne sont pas gérées sur cette installation.</p>
        ) : (
          <>
            {notice ? (
              <p className={notice.tone === "danger" ? "text-sm text-destructive" : "text-sm"}>{notice.text}</p>
            ) : null}
            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              <Fact label="Titulaire" value={data.holder ?? "Aucune licence installée"} />
              <Fact
                label="Validité"
                value={
                  data.validFrom && data.validUntil
                    ? `du ${formatDate(data.validFrom)} au ${formatDate(data.validUntil)} (${licenceLength(data.validFrom, data.validUntil)})`
                    : "—"
                }
              />
              <Fact
                label="Comptes actifs"
                value={
                  counted === undefined
                    ? "—"
                    : data.maxUsers
                      ? `${counted} sur ${data.maxUsers} autorisés`
                      : `${counted}, sans plafond pendant l’essai`
                }
              />
              <Fact label="Numéro de licence" value={data.licenceId ?? "—"} />
            </dl>
            <form
              className="space-y-3"
              onSubmit={form.handleSubmit((values) =>
                install.mutate(values, { onSuccess: () => form.reset({ token: "" }) }),
              )}
            >
              <label htmlFor="licence-token" className="text-sm font-medium">
                Installer une licence
              </label>
              <Textarea
                id="licence-token"
                rows={4}
                className="font-mono text-xs"
                placeholder="Collez ici le texte du fichier .nimba-licence"
                aria-invalid={Boolean(form.formState.errors.token)}
                {...form.register("token")}
              />
              {form.formState.errors.token ? (
                <p className="text-sm text-destructive">{form.formState.errors.token.message}</p>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept=".nimba-licence,.txt"
                  className="hidden"
                  data-testid="licence-file"
                  onChange={(event) => readFile(event.target.files?.[0])}
                />
                <Button type="button" variant="outline" onClick={() => fileRef.current?.click()}>
                  <FileUp aria-hidden />
                  Choisir le fichier
                </Button>
                <Button type="submit" disabled={install.isPending}>
                  Installer
                </Button>
              </div>
            </form>
          </>
        )}
      </CardContent>
    </Card>
  );
}

/** The licence's length, in whole months when it is a run of months, else in days. */
function licenceLength(from: string, until: string): string {
  const start = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${until}T00:00:00Z`);
  const days = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
  const next = new Date(end.getTime() + 86_400_000);
  const months =
    (next.getUTCFullYear() - start.getUTCFullYear()) * 12 + (next.getUTCMonth() - start.getUTCMonth());
  if (next.getUTCDate() === start.getUTCDate() && months > 0) {
    if (months % 12 === 0) return months === 12 ? "1 an" : `${months / 12} ans`;
    return `${months} mois`;
  }
  return `${days} jours`;
}

function Fact({ label, value }: Readonly<{ label: string; value: string }>) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium break-all">{value}</dd>
    </div>
  );
}
