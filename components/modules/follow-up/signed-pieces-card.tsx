"use client";

import { useState } from "react";
import { Download, Paperclip, Pencil, Plus, Trash2, X } from "lucide-react";
import { getErrorMessage } from "@/lib/api-error";
import { formatBytes, formatDate } from "@/lib/format";
import { FileDropzone } from "@/components/shared/file-dropzone";
import { signedPieceScanPath } from "./follow-up.service";
import {
  useAddSignedPiece,
  useDeclareSigned,
  useDeleteSignedPiece,
  useDeleteSignedPieceScan,
  useRenameSignedPiece,
  useUploadSignedPieceScan,
} from "./useFollowUp";
import type { FollowUpState, SignedPiece } from "./schema";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

/**
 * The client's signed pieces. The DRI shapes the list (add, rename, remove),
 * attaches one scan per piece and declares the dossier signed once every scan
 * is in; every other direction reads the list and downloads the scans.
 */
export function SignedPiecesCard({ caseId, state }: Readonly<{ caseId: string; state: FollowUpState }>) {
  const [newLabel, setNewLabel] = useState("");
  const [uploading, setUploading] = useState<SignedPiece | null>(null);
  const [renaming, setRenaming] = useState<SignedPiece | null>(null);
  const add = useAddSignedPiece(caseId);
  const remove = useDeleteSignedPiece(caseId);
  const removeScan = useDeleteSignedPieceScan(caseId);
  const declare = useDeclareSigned(caseId);
  const editable = state.canEditPieces;
  const received = state.pieces.filter((piece) => piece.received).length;

  function onAdd() {
    const label = newLabel.trim();
    if (!label) return;
    add.mutate(label, { onSuccess: () => setNewLabel("") });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Pièces signées</CardTitle>
        <CardDescription>
          {state.pieces.length === 0
            ? "Aucune pièce à recueillir pour l'instant."
            : `${received} sur ${state.pieces.length} reçue${received > 1 ? "s" : ""}, avec leur scan.`}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <ul className="divide-y rounded-md border">
          {state.pieces.map((piece) => (
            <li key={piece.id} className="flex flex-wrap items-center gap-3 p-3" data-testid="signed-piece">
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-sm font-medium">{piece.label}</p>
                {piece.received ? (
                  <p className="text-xs text-muted-foreground">
                    {piece.fileName}
                    {piece.sizeBytes !== null && ` · ${formatBytes(piece.sizeBytes)}`}
                    {piece.receivedAt && ` · reçue le ${formatDate(piece.receivedAt)}`}
                    {piece.receivedByName && ` par ${piece.receivedByName}`}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">Scan à joindre</p>
                )}
              </div>
              <Badge variant={piece.received ? "default" : "outline"}>{piece.received ? "Reçue" : "À recevoir"}</Badge>
              <div className="flex items-center gap-1">
                {piece.received && (
                  <Button variant="ghost" size="icon-xs" asChild aria-label={`Télécharger le scan de ${piece.label}`}>
                    <a href={signedPieceScanPath(caseId, piece.id)}>
                      <Download />
                    </a>
                  </Button>
                )}
                {editable && (
                  <>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={piece.received ? `Remplacer le scan de ${piece.label}` : `Joindre le scan de ${piece.label}`}
                      onClick={() => setUploading(piece)}
                    >
                      <Paperclip />
                    </Button>
                    {piece.received && (
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        aria-label={`Retirer le scan de ${piece.label}`}
                        disabled={removeScan.isPending}
                        onClick={() => removeScan.mutate(piece.id)}
                      >
                        <X />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Renommer ${piece.label}`}
                      onClick={() => setRenaming(piece)}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Retirer ${piece.label}`}
                      disabled={remove.isPending}
                      onClick={() => remove.mutate(piece.id)}
                    >
                      <Trash2 />
                    </Button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
        {editable && (
          <div className="flex gap-2">
            <Input
              value={newLabel}
              onChange={(event) => setNewLabel(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  onAdd();
                }
              }}
              placeholder="Ajouter une pièce (attestation d'assurance, carte grise…)"
              maxLength={200}
              aria-label="Libellé de la nouvelle pièce"
            />
            <Button type="button" variant="outline" onClick={onAdd} disabled={!newLabel.trim() || add.isPending}>
              <Plus />
              Ajouter
            </Button>
          </div>
        )}
        {editable && state.missingScans.length > 0 && state.pieces.length > 0 && (
          <p className="text-xs text-muted-foreground">
            Il manque encore le scan de : {state.missingScans.join(", ")}.
          </p>
        )}
      </CardContent>
      {editable && (
        <CardFooter className="justify-end">
          <Button onClick={() => declare.mutate()} disabled={!state.canDeclareSigned || declare.isPending}>
            {declare.isPending && <Spinner className="size-4" />}
            Déclarer le dossier signé
          </Button>
        </CardFooter>
      )}
      <ScanDialog caseId={caseId} piece={uploading} onClose={() => setUploading(null)} />
      <RenameDialog caseId={caseId} piece={renaming} onClose={() => setRenaming(null)} />
    </Card>
  );
}

function ScanDialog({
  caseId,
  piece,
  onClose,
}: Readonly<{ caseId: string; piece: SignedPiece | null; onClose: () => void }>) {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const upload = useUploadSignedPieceScan(caseId);

  function close() {
    setFile(null);
    setError(null);
    onClose();
  }

  function onSubmit() {
    if (!file || !piece) return;
    setError(null);
    upload.mutate(
      { pieceId: piece.id, file },
      { onSuccess: close, onError: (mutationError) => setError(getErrorMessage(mutationError)) },
    );
  }

  return (
    <Dialog open={piece !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Joindre le scan</DialogTitle>
          <DialogDescription>{piece?.label}</DialogDescription>
        </DialogHeader>
        <FileDropzone file={file} onFile={setFile} disabled={upload.isPending} />
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <DialogFooter className="mt-2">
          <DialogClose asChild>
            <Button type="button" variant="outline">
              Annuler
            </Button>
          </DialogClose>
          <Button type="button" onClick={onSubmit} disabled={!file || upload.isPending}>
            {upload.isPending && <Spinner className="size-4" />}
            {upload.isPending ? "Envoi…" : "Téléverser"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RenameDialog({
  caseId,
  piece,
  onClose,
}: Readonly<{ caseId: string; piece: SignedPiece | null; onClose: () => void }>) {
  const rename = useRenameSignedPiece(caseId);

  return (
    <Dialog open={piece !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        {piece && (
          <form
            key={piece.id}
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              const label = String(new FormData(event.currentTarget).get("label") ?? "").trim();
              if (label) rename.mutate({ pieceId: piece.id, label }, { onSuccess: onClose });
            }}
          >
            <DialogHeader>
              <DialogTitle>Renommer la pièce</DialogTitle>
            </DialogHeader>
            <Input name="label" defaultValue={piece.label} maxLength={200} aria-label="Libellé de la pièce" autoFocus />
            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  Annuler
                </Button>
              </DialogClose>
              <Button type="submit" disabled={rename.isPending}>
                Enregistrer
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
