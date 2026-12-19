"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Eye, Info, Settings2, Upload } from "lucide-react";
import { ScheduleRejectedError } from "./amortization-schedule.service";
import { FileDropzone } from "@/components/shared/file-dropzone";
import { usePreviewSchedule, useUploadSchedule } from "./useAmortizationSchedule";
import {
  DEFAULT_OFFSETS,
  offsetsSchema,
  type OffsetsInput,
  type PreviewResponse,
  type ScheduleError,
} from "./schema";
import { ScheduleErrors } from "./schedule-errors";
import { SchedulePreviewTable } from "./schedule-preview-table";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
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
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const ACCEPTED_FILES = [
  ".csv",
  ".txt",
  ".xlsx",
  ".xls",
  "text/csv",
  "text/plain",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
].join(",");

const OFFSET_FIELDS = [
  { name: "ordinaryOffsetMonths", label: "Décalage échéance ordinaire (mois)" },
  { name: "vrOffsetMonths", label: "Décalage valeur résiduelle (mois)" },
  { name: "fixedDayOfMonth", label: "Jour fixe d'échéance" },
] as const;

/**
 * The upload workflow: choose a file (a CSV or text export from Excel, or the
 * workbook itself), preview it (parse + consistency, no
 * persistence), then import it definitively. What follows an import (generate
 * the trades, regenerate after a re-import) is the panel's business — it reads
 * the resulting state from the server, so nothing here survives a refresh nor
 * needs to. Errors from both the preview (200, valid:false) and a rejected
 * upload (422) are shown in the same place. For a workbook with several sheets,
 * the preview shows which one was read and lets the user pick another; the
 * chosen sheet is the one imported.
 */
export function ScheduleImport({ caseId, onUploaded }: { caseId: string; onUploaded?: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [errors, setErrors] = useState<ScheduleError[]>([]);
  const [offsets, setOffsets] = useState<OffsetsInput>(DEFAULT_OFFSETS);
  const [sheet, setSheet] = useState<string | undefined>(undefined);

  const previewMutation = usePreviewSchedule(caseId);
  const uploadMutation = useUploadSchedule(caseId);

  function onFileSelect(next: File | null) {
    setFile(next);
    setPreview(null);
    setPreviewOpen(false);
    setErrors([]);
    setSheet(undefined);
  }

  function runPreview(chosenSheet?: string) {
    if (!file) return;
    previewMutation.mutate({ file, sheet: chosenSheet }, {
      onSuccess: (result) => {
        setPreview(result);
        setErrors(result.errors);
        // Keep the sheet the backend actually read, so the import reads the same one.
        setSheet(result.source?.sheet ?? undefined);
        setPreviewOpen(true);
      },
      onError: () => {
        setPreview(null);
        setPreviewOpen(false);
      },
    });
  }

  function onUpload() {
    if (!file) return;
    const parsed = offsetsSchema.safeParse(offsets);
    if (!parsed.success) {
      toast.error("Paramètres de génération invalides.");
      return;
    }
    uploadMutation.mutate(
      { file, offsets: parsed.data, sheet },
      {
        onSuccess: () => {
          // The panel re-renders from the refreshed server state ("imported,
          // generate the trades"); this workflow just cleans up after itself.
          onFileSelect(null);
          onUploaded?.();
        },
        onError: (error) => {
          if (error instanceof ScheduleRejectedError) {
            setErrors(error.errors);
            setPreviewOpen(false);
          }
        },
      },
    );
  }

  return (
    <div className="space-y-4">
      <Alert>
        <Info />
        <AlertTitle>Import de l&apos;échéancier</AlertTitle>
        <AlertDescription>
          Déposez le classeur Excel lui-même (<strong>.xlsx</strong> ou <strong>.xls</strong>) ou un export de{" "}
          <strong>Fichier → Enregistrer sous</strong> : CSV UTF-8, CSV (séparateur point-virgule ou virgule),
          CSV Macintosh, CSV MS-DOS, Texte (séparateur tabulation) ou Texte Unicode, d&apos;Excel 2013 à aujourd&apos;hui.
          L&apos;encodage et le séparateur sont détectés seuls. L&apos;aperçu vérifie le format avant l&apos;import
          définitif, puis vous générez les trades.
        </AlertDescription>
      </Alert>

      <FileDropzone
        file={file}
        onFile={onFileSelect}
        accept={ACCEPTED_FILES}
        hint="Fichier de l'échéancier (.xlsx, .xls, .csv, .txt)"
      />

      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => runPreview()} disabled={!file || previewMutation.isPending}>
          <Upload />
          {previewMutation.isPending ? "Analyse…" : "Prévisualiser"}
        </Button>
        {preview && (
          <Button variant="outline" onClick={() => setPreviewOpen(true)}>
            <Eye />
            Revoir l&apos;aperçu
          </Button>
        )}
      </div>

      <Collapsible>
        <CollapsibleTrigger asChild>
          <Button variant="ghost" size="sm">
            <Settings2 />
            Paramètres de génération
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="grid gap-3 pt-3 sm:grid-cols-3">
          {OFFSET_FIELDS.map((field) => (
            <div key={field.name} className="space-y-2">
              <Label htmlFor={field.name} className="text-xs">
                {field.label}
              </Label>
              <Input
                id={field.name}
                type="number"
                value={offsets[field.name]}
                onChange={(event) =>
                  setOffsets((current) => ({ ...current, [field.name]: Number(event.target.value) }))
                }
              />
            </div>
          ))}
        </CollapsibleContent>
      </Collapsible>

      {errors.length > 0 && <ScheduleErrors errors={errors} />}

      {preview && (
        <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
          <DialogContent className="flex max-h-[90vh] min-w-0 flex-col gap-4 sm:max-w-5xl">
            <DialogHeader>
              <DialogTitle>Aperçu de l&apos;échéancier</DialogTitle>
              <DialogDescription>
                {preview.valid
                  ? `${preview.lines.length} ligne${preview.lines.length > 1 ? "s" : ""} · aucune erreur détectée. Vérifiez les valeurs puis importez définitivement.`
                  : `${errors.length} erreur${errors.length > 1 ? "s" : ""} à corriger avant l'import. Corrigez le fichier puis prévisualisez à nouveau.`}
              </DialogDescription>
            </DialogHeader>

            {preview.source && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
                <span>
                  Format : <span className="text-foreground">{preview.source.format}</span>
                </span>
                {preview.source.encoding && (
                  <span>
                    Encodage : <span className="text-foreground">{preview.source.encoding}</span>
                  </span>
                )}
                {preview.source.delimiter && (
                  <span>
                    Séparateur : <span className="text-foreground">{preview.source.delimiter}</span>
                  </span>
                )}
                {preview.source.sheets.length > 1 ? (
                  <span className="flex items-center gap-2">
                    <Label htmlFor="schedule-sheet">Feuille :</Label>
                    <Select
                      value={preview.source.sheet ?? undefined}
                      onValueChange={(value) => runPreview(value)}
                      disabled={previewMutation.isPending}
                    >
                      <SelectTrigger id="schedule-sheet" size="sm" className="min-w-40">
                        <SelectValue placeholder="Choisir une feuille" />
                      </SelectTrigger>
                      <SelectContent>
                        {preview.source.sheets.map((name) => (
                          <SelectItem key={name} value={name}>
                            {name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </span>
                ) : (
                  preview.source.sheet && (
                    <span>
                      Feuille : <span className="text-foreground">{preview.source.sheet}</span>
                    </span>
                  )
                )}
              </div>
            )}

            <div className="min-w-0 flex-1 space-y-4 overflow-y-auto">
              {errors.length > 0 && <ScheduleErrors errors={errors} />}
              <SchedulePreviewTable preview={preview} />
            </div>

            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Fermer</Button>
              </DialogClose>
              <Button onClick={onUpload} disabled={!preview.valid || uploadMutation.isPending}>
                {uploadMutation.isPending ? "Import…" : "Importer définitivement"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
