"use client";

import { useEffect, useState } from "react";
import { useClientAccounts } from "./useClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const NEW_ACCOUNT = "__new__";

/**
 * Picks the account a dossier is opened against among the client's accounts,
 * so the number is typed once on the client and chosen afterwards. "Autre
 * compte" (or a client with no account yet) switches to a text box; the server
 * adds a new number to the client's accounts when the dossier is saved. A
 * client with a single account gets it filled in.
 */
export function ClientAccountField({
  id,
  clientId,
  value,
  onChange,
  onBlur,
  invalid,
  placeholder,
}: Readonly<{
  id: string;
  clientId: string | null | undefined;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  invalid?: boolean;
  placeholder?: string;
}>) {
  const { data: accounts, isPending } = useClientAccounts(clientId);
  const [typing, setTyping] = useState(false);
  const known = accounts ?? [];
  const onlyAccount = known.length === 1 ? known[0] : null;

  useEffect(() => {
    if (onlyAccount && !value && !typing) onChange(onlyAccount);
  }, [onlyAccount, value, typing, onChange]);

  if (!clientId) {
    return <Input id={id} disabled placeholder="Choisissez d'abord le client" />;
  }

  const picking = known.length > 0 && !typing && (value === "" || known.includes(value));

  if (picking) {
    return (
      <Select
        value={value || undefined}
        onValueChange={(next) => {
          if (next === NEW_ACCOUNT) {
            setTyping(true);
            onChange("");
          } else {
            onChange(next);
          }
        }}
      >
        <SelectTrigger id={id} className="w-full" aria-invalid={invalid} onBlur={onBlur}>
          <SelectValue placeholder="Choisir un compte du client" />
        </SelectTrigger>
        <SelectContent>
          {known.map((numero) => (
            <SelectItem key={numero} value={numero}>
              {numero}
            </SelectItem>
          ))}
          <SelectItem value={NEW_ACCOUNT}>Autre compte…</SelectItem>
        </SelectContent>
      </Select>
    );
  }

  return (
    <div className="space-y-1">
      <Input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        aria-invalid={invalid}
        autoComplete="off"
        disabled={isPending}
        placeholder={placeholder}
      />
      <p className="text-xs text-muted-foreground">
        Un nouveau numéro est ajouté aux comptes du client.
        {known.length > 0 && (
          <Button
            type="button"
            variant="link"
            size="sm"
            className="h-auto px-1 text-xs"
            onClick={() => {
              setTyping(false);
              onChange(onlyAccount ?? "");
            }}
          >
            Choisir un compte existant
          </Button>
        )}
      </p>
    </div>
  );
}
