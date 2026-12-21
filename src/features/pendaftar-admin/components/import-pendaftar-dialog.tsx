"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
} from "lucide-react";
import { importPendaftarExcelAction } from "@/features/pendaftar-admin/actions";
import type { ImportPendaftarSummary } from "@/features/pendaftar-admin/excel";
import { swalClose, swalToast } from "@/lib/swal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface ImportWaveOption {
  id: string;
  nama: string;
  tahunAjaran: string;
  isActive: boolean;
}

export interface ImportPendaftarDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  waves: ImportWaveOption[];
  onImported: (summary: ImportPendaftarSummary) => void;
}

function ImportPendaftarBody({
  waves,
  onClose,
  onImported,
}: {
  waves: ImportWaveOption[];
  onClose: () => void;
  onImported: (summary: ImportPendaftarSummary) => void;
}) {
  const defaultWaveId =
    waves.find((w) => w.isActive)?.id ?? waves[0]?.id ?? "";

  const [gelombangId, setGelombangId] = React.useState(defaultWaveId);
  const [submitMode, setSubmitMode] = React.useState<
    "DRAFT" | "MENUNGGU_VERIFIKASI"
  >("DRAFT");
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [summary, setSummary] = React.useState<ImportPendaftarSummary | null>(
    null
  );

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setSummary(null);

    if (!gelombangId) {
      setErrorMessage("Pilih gelombang pendaftaran tujuan terlebih dahulu.");
      return;
    }

    if (!selectedFile) {
      setErrorMessage(
        "Silakan pilih file template Excel (.xlsx) data calon murid."
      );
      return;
    }

    setIsSubmitting(true);
    swalToast("info", "Memproses import file Excel murid...", 2200);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("gelombangId", gelombangId);
      formData.append("submitMode", submitMode);

      const response = await importPendaftarExcelAction(formData);
      swalClose();
      if (!response.success || !response.data) {
        const msg = response.error ?? "Gagal mengimpor file Excel.";
        setErrorMessage(msg);
        swalToast("error", msg);
        return;
      }

      setSummary(response.data);
      swalToast(
        "success",
        `+${response.data.insertedCount} calon murid berhasil diimpor`
      );
      onImported(response.data);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-border bg-muted/40 p-3.5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-foreground">
              Langkah 1: Unduh Template Excel EMIS 4.0 &amp; KK
            </p>
            <p className="text-xs text-muted-foreground">
              Berisi kolom biodata murid, alamat KK, ayah, ibu, dan wali sesuai
              EMIS Kemenag.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            asChild
            className="bg-card"
          >
            <a href="/api/pendaftar/template">
              <Download className="size-3.5 text-primary" />
              <span>Download Template (.xlsx)</span>
            </a>
          </Button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="import-pendaftar-wave">Gelombang Tujuan *</Label>
            <Select value={gelombangId} onValueChange={setGelombangId}>
              <SelectTrigger id="import-pendaftar-wave" className="w-full bg-card">
                <SelectValue placeholder="Pilih gelombang..." />
              </SelectTrigger>
              <SelectContent>
                {waves.map((wave) => (
                  <SelectItem key={wave.id} value={wave.id}>
                    {wave.nama} ({wave.tahunAjaran})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="import-pendaftar-mode">Status Setelah Import *</Label>
            <Select
              value={submitMode}
              onValueChange={(value) =>
                setSubmitMode(value as "DRAFT" | "MENUNGGU_VERIFIKASI")
              }
            >
              <SelectTrigger id="import-pendaftar-mode" className="w-full bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="DRAFT">
                  Simpan sebagai Draft (Ajukan Nanti)
                </SelectItem>
                <SelectItem value="MENUNGGU_VERIFIKASI">
                  Langsung Ajukan ke Tim Verifikator
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="import-pendaftar-file">
            Langkah 2: Upload File Excel (.xlsx) *
          </Label>
          <Input
            id="import-pendaftar-file"
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={(event) => {
              const file = event.target.files?.[0] ?? null;
              setSelectedFile(file);
              setErrorMessage(null);
            }}
          />
          {selectedFile && (
            <p className="flex items-center gap-1.5 text-xs text-primary">
              <FileSpreadsheet className="size-3.5" />
              <span>{selectedFile.name}</span>
            </p>
          )}
        </div>

        {summary && (
          <div className="space-y-2 rounded-lg border border-primary/30 bg-primary/5 p-3.5 text-xs">
            <div className="flex items-center gap-2 font-semibold text-primary">
              <CheckCircle2 className="size-4" />
              <span>Hasil Import ({summary.totalRows} baris diproses)</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Badge variant="default">
                +{summary.insertedCount} Murid Masuk (
                {summary.statusApplied === "DRAFT"
                  ? "Draft"
                  : "Diajukan ke Verifikator"}
                )
              </Badge>
              {summary.skippedCount > 0 && (
                <Badge variant="destructive">
                  {summary.skippedCount} Baris Gagal
                </Badge>
              )}
            </div>

            {summary.errors.length > 0 && (
              <div className="mt-2 max-h-36 space-y-1 overflow-y-auto rounded-md border border-border bg-background p-2 text-[11px] text-destructive">
                {summary.errors.map((err, idx) => (
                  <p key={`${err.row}-${idx}`}>
                    Baris {err.row} ({err.identifier}): {err.message}
                  </p>
                ))}
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Tutup
          </Button>
          <Button type="submit" disabled={isSubmitting || waves.length === 0}>
            {isSubmitting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Upload className="size-4" />
            )}
            <span>Import Data Murid</span>
          </Button>
        </DialogFooter>
      </form>
    </div>
  );
}

export function ImportPendaftarDialog({
  open,
  onOpenChange,
  waves,
  onImported,
}: ImportPendaftarDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            Import Calon Murid Baru (Template EMIS 4.0 &amp; KK)
          </DialogTitle>
          <DialogDescription>
            Anda otomatis tercatat sebagai Guru Penanggung Jawab atas setiap
            calon murid yang diimpor.
          </DialogDescription>
        </DialogHeader>

        {open && (
          <ImportPendaftarBody
            waves={waves}
            onClose={() => onOpenChange(false)}
            onImported={onImported}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
