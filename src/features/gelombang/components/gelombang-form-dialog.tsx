"use client";

import * as React from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Info, Loader2 } from "lucide-react";
import {
  createGelombangAction,
  updateGelombangAction,
} from "@/features/gelombang/actions";
import {
  gelombangFormSchema,
  type GelombangFormInput,
} from "@/features/gelombang/schema";
import type { GelombangListItem } from "@/features/gelombang/service";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

export interface GelombangFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialData?: GelombangListItem | null;
  onSuccess: () => void;
}

function toDateInputValue(isoString?: string): string {
  if (!isoString) {
    return "";
  }
  return isoString.slice(0, 10);
}

function getDefaultTahunAjaran(): string {
  const year = new Date().getFullYear();
  return `${year}/${year + 1}`;
}

export function GelombangFormDialog({
  open,
  onOpenChange,
  initialData,
  onSuccess,
}: GelombangFormDialogProps) {
  const isEditMode = Boolean(initialData);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEditMode
              ? "Edit Gelombang Pendaftaran"
              : "Tambah Gelombang Pendaftaran"}
          </DialogTitle>
          <DialogDescription>
            {isEditMode
              ? "Perbarui jadwal, kuota maksimal, atau status aktif gelombang pendaftaran."
              : "Buat periode pendaftaran murid baru lengkap dengan batas kuota maksimal."}
          </DialogDescription>
        </DialogHeader>

        {open && (
          <GelombangFormBody
            key={initialData?.id ?? "create"}
            initialData={initialData}
            onClose={() => onOpenChange(false)}
            onSuccess={onSuccess}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function GelombangFormBody({
  initialData,
  onClose,
  onSuccess,
}: {
  initialData?: GelombangListItem | null;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const isEditMode = Boolean(initialData);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<GelombangFormInput>({
    resolver: zodResolver(gelombangFormSchema),
    defaultValues: initialData
      ? {
          nama: initialData.nama,
          tahunAjaran: initialData.tahunAjaran,
          tanggalMulai: toDateInputValue(initialData.tanggalMulai),
          tanggalSelesai: toDateInputValue(initialData.tanggalSelesai),
          kuota: initialData.kuota,
          isActive: initialData.isActive,
          deskripsi: initialData.deskripsi ?? "",
        }
      : {
          nama: "",
          tahunAjaran: getDefaultTahunAjaran(),
          tanggalMulai: "",
          tanggalSelesai: "",
          kuota: 30,
          isActive: true,
          deskripsi: "",
        },
  });

  const watchIsActive = useWatch({ control, name: "isActive" });

  const onSubmit = async (values: GelombangFormInput) => {
    setServerError(null);

    const result = initialData
      ? await updateGelombangAction({ ...values, id: initialData.id })
      : await createGelombangAction(values);

    if (!result.success) {
      setServerError(result.error ?? "Gagal menyimpan data gelombang.");
      return;
    }

    onClose();
    onSuccess();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {serverError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{serverError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="gelombang-nama">
            Nama Gelombang <span className="text-destructive">*</span>
          </Label>
          <Input
            id="gelombang-nama"
            placeholder="Contoh: Gelombang 1"
            aria-invalid={Boolean(errors.nama)}
            {...register("nama")}
          />
          {errors.nama && (
            <p className="text-xs text-destructive">{errors.nama.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="gelombang-tahun">
            Tahun Ajaran <span className="text-destructive">*</span>
          </Label>
          <Input
            id="gelombang-tahun"
            placeholder="2026/2027"
            aria-invalid={Boolean(errors.tahunAjaran)}
            {...register("tahunAjaran")}
          />
          {errors.tahunAjaran && (
            <p className="text-xs text-destructive">
              {errors.tahunAjaran.message}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="gelombang-mulai">
            Tanggal Buka <span className="text-destructive">*</span>
          </Label>
          <Input
            id="gelombang-mulai"
            type="date"
            aria-invalid={Boolean(errors.tanggalMulai)}
            {...register("tanggalMulai")}
          />
          {errors.tanggalMulai && (
            <p className="text-xs text-destructive">
              {errors.tanggalMulai.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="gelombang-selesai">
            Tanggal Tutup <span className="text-destructive">*</span>
          </Label>
          <Input
            id="gelombang-selesai"
            type="date"
            aria-invalid={Boolean(errors.tanggalSelesai)}
            {...register("tanggalSelesai")}
          />
          {errors.tanggalSelesai && (
            <p className="text-xs text-destructive">
              {errors.tanggalSelesai.message}
            </p>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="gelombang-kuota">
          Kuota Maksimal (Murid) <span className="text-destructive">*</span>
        </Label>
        <Input
          id="gelombang-kuota"
          type="number"
          min={1}
          max={2000}
          aria-invalid={Boolean(errors.kuota)}
          {...register("kuota", { valueAsNumber: true })}
        />
        {errors.kuota && (
          <p className="text-xs text-destructive">{errors.kuota.message}</p>
        )}
        {initialData && (
          <p className="text-[11px] text-muted-foreground">
            Saat ini terisi {initialData.terisiKuota} dari {initialData.kuota}{" "}
            kuota.
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="gelombang-deskripsi">Catatan / Keterangan</Label>
        <Textarea
          id="gelombang-deskripsi"
          rows={3}
          placeholder="Contoh: Jalur reguler & prestasi untuk calon murid usia minimal 6 tahun."
          aria-invalid={Boolean(errors.deskripsi)}
          {...register("deskripsi")}
        />
        {errors.deskripsi && (
          <p className="text-xs text-destructive">{errors.deskripsi.message}</p>
        )}
      </div>

      <div className="space-y-2 rounded-lg border border-border bg-muted/40 p-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-0.5">
            <Label htmlFor="gelombang-aktif" className="text-sm font-medium">
              Aktifkan Gelombang Ini
            </Label>
            <p className="text-xs text-muted-foreground">
              Gelombang aktif akan tampil pada formulir pendaftaran publik.
            </p>
          </div>
          <Controller
            name="isActive"
            control={control}
            render={({ field }) => (
              <Switch
                id="gelombang-aktif"
                checked={field.value}
                onCheckedChange={field.onChange}
              />
            )}
          />
        </div>

        {watchIsActive && (
          <p className="flex items-start gap-1.5 text-[11px] text-primary">
            <Info className="mt-0.5 size-3.5 shrink-0" />
            <span>
              Hanya 1 gelombang yang aktif dalam satu waktu. Gelombang lain yang
              sedang aktif akan dinonaktifkan otomatis.
            </span>
          </p>
        )}
      </div>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={isSubmitting}
        >
          Batal
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="size-4 animate-spin" />}
          <span>{isEditMode ? "Simpan Perubahan" : "Tambah Gelombang"}</span>
        </Button>
      </DialogFooter>
    </form>
  );
}
