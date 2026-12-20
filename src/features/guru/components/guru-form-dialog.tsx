"use client";

import * as React from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Loader2, Save } from "lucide-react";
import {
  createGuruAction,
  updateGuruAction,
} from "@/features/guru/actions";
import { guruFormSchema, type GuruFormInput } from "@/features/guru/schema";
import type { GuruListItem } from "@/features/guru/service";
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

export interface GuruFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingItem: GuruListItem | null;
  onSaved: (message: string) => void;
}

const DEFAULT_VALUES: GuruFormInput = {
  namaLengkap: "",
  email: "",
  nip: "",
  noHpWa: "",
  jabatanSekolah: "",
  statusKepegawaian: "",
  isActive: true,
};

export function GuruFormDialog({
  open,
  onOpenChange,
  editingItem,
  onSaved,
}: GuruFormDialogProps) {
  const isEditing = Boolean(editingItem);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<GuruFormInput>({
    resolver: zodResolver(guruFormSchema),
    defaultValues: DEFAULT_VALUES,
  });

  React.useEffect(() => {
    if (!open) {
      return;
    }
    setServerError(null);

    if (editingItem) {
      reset({
        namaLengkap: editingItem.namaLengkap,
        email: editingItem.email,
        nip: editingItem.nip ?? "",
        noHpWa: editingItem.noHpWa ?? "",
        jabatanSekolah: editingItem.jabatanSekolah ?? "",
        statusKepegawaian: editingItem.statusKepegawaian ?? "",
        isActive: editingItem.isActive,
      });
    } else {
      reset(DEFAULT_VALUES);
    }
  }, [open, editingItem, reset]);

  const onSubmit = async (values: GuruFormInput) => {
    setServerError(null);

    const response = editingItem
      ? await updateGuruAction({ ...values, id: editingItem.id })
      : await createGuruAction(values);

    if (!response.success || !response.data) {
      setServerError(response.error ?? "Gagal menyimpan data guru.");
      return;
    }

    onSaved(
      editingItem
        ? `Data guru "${response.data.namaLengkap}" berhasil diperbarui.`
        : `Guru "${response.data.namaLengkap}" berhasil ditambahkan ke Master Guru.`
    );
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit Data Guru" : "Tambah Guru Baru"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Perbarui biodata guru di Master Data Madrasah."
              : "Tambahkan data guru/pegawai agar dapat dipilih menjadi panitia SPMB."}
          </DialogDescription>
        </DialogHeader>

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
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="guru-nama">Nama Lengkap (beserta gelar) *</Label>
              <Input
                id="guru-nama"
                placeholder="Contoh: Ahmad Mudzakir, S.Pd.I"
                {...register("namaLengkap")}
              />
              {errors.namaLengkap && (
                <p className="text-xs text-destructive">
                  {errors.namaLengkap.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="guru-email">Email Madrasah / Login *</Label>
              <Input
                id="guru-email"
                type="email"
                placeholder="nama@mibustanulhuda.sch.id"
                {...register("email")}
              />
              {errors.email && (
                <p className="text-xs text-destructive">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="guru-nip">NIP / NUPTK / PegID</Label>
              <Input
                id="guru-nip"
                placeholder="Opsional"
                {...register("nip")}
              />
              {errors.nip && (
                <p className="text-xs text-destructive">{errors.nip.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="guru-hp">No. HP / WhatsApp</Label>
              <Input
                id="guru-hp"
                placeholder="081234567890"
                {...register("noHpWa")}
              />
              {errors.noHpWa && (
                <p className="text-xs text-destructive">
                  {errors.noHpWa.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="guru-jabatan">Jabatan di Madrasah</Label>
              <Input
                id="guru-jabatan"
                placeholder="Contoh: Guru Kelas 1"
                {...register("jabatanSekolah")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="guru-status-pegawai">Status Kepegawaian</Label>
              <Input
                id="guru-status-pegawai"
                placeholder="Contoh: PNS / PPPK / GTY / GTT"
                {...register("statusKepegawaian")}
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-border bg-muted/40 px-3 py-2.5">
            <div className="space-y-0.5">
              <Label htmlFor="guru-active" className="text-sm font-medium">
                Status Guru Aktif
              </Label>
              <p className="text-xs text-muted-foreground">
                Guru aktif dapat ditunjuk sebagai petugas/panitia SPMB.
              </p>
            </div>
            <Controller
              name="isActive"
              control={control}
              render={({ field }) => (
                <Switch
                  id="guru-active"
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              )}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Batal
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              <span>{isEditing ? "Simpan Perubahan" : "Simpan Guru"}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
