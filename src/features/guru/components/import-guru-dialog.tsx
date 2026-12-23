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
import { importGuruExcelAction } from "@/features/guru/actions";
import type { ImportGuruSummary } from "@/features/guru/service";
import { swalToast } from "@/lib/swal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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

export interface ImportGuruDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImported: (summary: ImportGuruSummary) => void;
}

function ImportGuruBody({
  onClose,
  onImported,
}: {
  onClose: () => void;
  onImported: (summary: ImportGuruSummary) => void;
}) {
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [autoCreateAccount, setAutoCreateAccount] = React.useState(true);
  const [defaultPassword, setDefaultPassword] =
    React.useState("PanitiaSPMB2026!");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [summary, setSummary] = React.useState<ImportGuruSummary | null>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setSummary(null);

    if (!selectedFile) {
      setErrorMessage(
        "Silakan pilih file Excel (.xlsx) hasil pengisian template."
      );
      return;
    }

    if (
      autoCreateAccount &&
      defaultPassword.trim().length > 0 &&
      defaultPassword.trim().length < 8
    ) {
      setErrorMessage("Password awal default minimal 8 karakter.");
      return;
    }

    setIsSubmitting(true);
    swalToast("info", "Memproses import Excel Master Guru...", 2200);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("autoCreateAccount", autoCreateAccount ? "true" : "false");
      formData.append("defaultPassword", defaultPassword.trim());

      const response = await importGuruExcelAction(formData);
      if (!response.success || !response.data) {
        const msg = response.error ?? "Gagal memproses file Excel.";
        setErrorMessage(msg);
        swalToast("error", msg);
        return;
      }

      setSummary(response.data);
      swalToast(
        "success",
        `${response.data.insertedGuru} guru baru, ${response.data.updatedGuru} diperbarui`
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
              Langkah 1: Unduh Template Excel Resmi
            </p>
            <p className="text-xs text-muted-foreground">
              Sudah dilengkapi kolom wajib dan daftar role panitia aktif.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            asChild
            className="bg-card"
          >
            <a href="/api/guru/template">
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

        <div className="space-y-1.5">
          <Label htmlFor="import-guru-file">
            Langkah 2: Pilih File Excel (.xlsx)
          </Label>
          <Input
            id="import-guru-file"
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

        <div className="space-y-3 rounded-lg border border-border bg-card p-3.5">
          <div className="flex items-start gap-2.5">
            <Checkbox
              id="auto-create-account"
              checked={autoCreateAccount}
              onCheckedChange={(checked) =>
                setAutoCreateAccount(checked === true)
              }
            />
            <div className="space-y-0.5">
              <Label
                htmlFor="auto-create-account"
                className="cursor-pointer text-xs font-semibold text-foreground"
              >
                Otomatis buat/perbarui akun panitia jika kolom Role Panitia
                diisi di Excel
              </Label>
              <p className="text-xs text-muted-foreground">
                Jika kolom Role Panitia dikosongkan, data tetap tersimpan di
                Master Guru dan bisa ditunjuk kapan saja.
              </p>
            </div>
          </div>

          {autoCreateAccount && (
            <div className="space-y-1.5 pl-6">
              <Label htmlFor="import-default-password" className="text-xs">
                Password Awal Default (untuk akun baru)
              </Label>
              <Input
                id="import-default-password"
                type="text"
                value={defaultPassword}
                onChange={(event) => setDefaultPassword(event.target.value)}
                placeholder="Minimal 8 karakter"
              />
            </div>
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
                +{summary.insertedGuru} Guru Baru
              </Badge>
              <Badge variant="secondary">
                {summary.updatedGuru} Guru Diperbarui
              </Badge>
              <Badge variant="outline">
                +{summary.createdAccounts} Akun Panitia Baru
              </Badge>
              {summary.updatedAccounts > 0 && (
                <Badge variant="outline">
                  {summary.updatedAccounts} Role Akun Diperbarui
                </Badge>
              )}
              {summary.warningRows > 0 && (
                <Badge variant="outline">
                  {summary.warningRows} Catatan
                </Badge>
              )}
              {summary.skippedRows > 0 && (
                <Badge variant="destructive">
                  {summary.skippedRows} Dilewati
                </Badge>
              )}
            </div>

            {summary.errors.length > 0 && (
              <div className="mt-2 max-h-32 space-y-1 overflow-y-auto rounded-md border border-border bg-background p-2 text-[11px] text-destructive">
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
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Upload className="size-4" />
            )}
            <span>Mulai Import Excel</span>
          </Button>
        </DialogFooter>
      </form>
    </div>
  );
}

export function ImportGuruDialog({
  open,
  onOpenChange,
  onImported,
}: ImportGuruDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Import Master Data Guru (Template Excel)</DialogTitle>
          <DialogDescription>
            Unduh template resmi, isi daftar guru di Excel, lalu unggah kembali
            dalam format <code>.xlsx</code>.
          </DialogDescription>
        </DialogHeader>

        {open && (
          <ImportGuruBody
            onClose={() => onOpenChange(false)}
            onImported={onImported}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
