"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { useAddClientAccount, useClientAccounts, useRemoveClientAccount } from "./useClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * The client's bank accounts, captured once here and picked on each credit
 * case and caution dossier. Removing one does not touch dossiers already
 * opened against it: each keeps its own copy of the number.
 */
export function ClientAccountsCard({ clientId, canEdit }: Readonly<{ clientId: string; canEdit: boolean }>) {
  const { data: accounts, isPending } = useClientAccounts(clientId);
  const add = useAddClientAccount(clientId);
  const remove = useRemoveClientAccount(clientId);
  const [numero, setNumero] = useState("");

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Comptes du client</CardTitle>
        <CardDescription>Choisis ensuite sur chaque dossier de crédit et de caution.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {isPending ? (
          <Skeleton className="h-10 w-full" />
        ) : (accounts ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucun compte enregistré.</p>
        ) : (
          <ul className="divide-y rounded-md border">
            {(accounts ?? []).map((account) => (
              <li key={account} className="flex items-center justify-between px-3 py-2 text-sm">
                <span className="font-medium tabular-nums">{account}</span>
                {canEdit && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-7"
                    aria-label={`Retirer le compte ${account}`}
                    disabled={remove.isPending}
                    onClick={() => remove.mutate(account)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
        {canEdit && (
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              if (!numero.trim()) return;
              add.mutate(numero.trim(), { onSuccess: () => setNumero("") });
            }}
          >
            <Input
              aria-label="Nouveau numéro de compte"
              placeholder="Nouveau numéro de compte"
              value={numero}
              onChange={(event) => setNumero(event.target.value)}
              maxLength={50}
            />
            <Button type="submit" variant="outline" disabled={add.isPending || !numero.trim()}>
              Ajouter
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
