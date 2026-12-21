"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Building2, Loader2, Save } from "lucide-react";
import { updateMadrasahSettingsAction } from "@/features/pengaturan/actions";
import {
  madrasahSettingsSchema,
  type MadrasahSettingsInput,
} from "@/features/pengaturan/schema";
import type { MadrasahSettingsData } from "@/features/pengaturan/service";
import { swalClose, swalError, swalLoading, swalSuccess } from "@/lib/swal";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export interface MadrasahSettingsFormProps {
  initialSettings: MadrasahSettingsData;
  onSaved?: (saved: MadrasahSettingsData) => void;
}

/**
 * Form pengaturan Profil Madrasah, Nomor WhatsApp resmi panitia, dan penanda tangan SK.
 */
export function MadrasahSettingsForm({
  initialSettings,
  onSaved,
}: MadrasahSettingsFormProps) {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<MadrasahSettingsInput>({
    resolver: zodResolver(madrasahSettingsSchema),
    defaultValues: initialSettings,
  });

  const onSubmit = async (values: MadrasahSettingsInput) => {
    swalLoading(
      "Menyimpan Profil Madrasah...",
      "Memperbarui kontak WhatsApp, kop surat SK, dan informasi madrasah."
    );
    try {
      const response = await updateMadrasahSettingsAction(values);
      swalClose();

      if (!response.success || !response.data) {
        await swalError(
          "Gagal Menyimpan Pengaturan",
          response.error ?? "Gagal memperbarui profil madrasah."
        );
        return;
      }

      reset(response.data);
      onSaved?.(response.data);
      router.refresh();
      await swalSuccess(
        "Profil Madrasah Tersimpan!",
        "Nomor WhatsApp panitia, info layanan, dan penanda tangan SK sudah diperbarui di seluruh portal."
      );
    } catch {
      swalClose();
      await swalError(
        "Kendala Sistem",
        "Terjadi gangguan saat menyimpan pengaturan madrasah."
      );
    }
  };

  return (
    <Card className="border-border bg-card shadow-xs">
      <CardHeader className="border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Building2 className="size-5" />
          </div>
          <div>
            <CardTitle className="text-base">
              Profil Madrasah, Nomor WhatsApp &amp; Penanda Tangan SK
            </CardTitle>
            <CardDescription className="text-xs">
              Pengaturan ini otomatis tampil pada Beranda Publik, Footer, Bukti
              Pendaftaran, dan Surat Keterangan Diterima.
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-5">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="set-nama-madrasah">Nama Madrasah *</Label>
              <Input
                id="set-nama-madrasah"
                aria-invalid={Boolean(errors.namaMadrasah)}
                {...register("namaMadrasah")}
              />
              {errors.namaMadrasah && (
                <p className="text-xs text-destructive">
                  {errors.namaMadrasah.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-npsn">NPSN Madrasah *</Label>
              <Input
                id="set-npsn"
                aria-invalid={Boolean(errors.npsn)}
                {...register("npsn")}
              />
              {errors.npsn && (
                <p className="text-xs text-destructive">{errors.npsn.message}</p>
              )}
            </div>

            <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
              <Label htmlFor="set-alamat">Alamat Lengkap Madrasah *</Label>
              <Textarea
                id="set-alamat"
                rows={2}
                aria-invalid={Boolean(errors.alamatMadrasah)}
                {...register("alamatMadrasah")}
              />
              {errors.alamatMadrasah && (
                <p className="text-xs text-destructive">
                  {errors.alamatMadrasah.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-wa">Nomor WhatsApp Resmi Panitia *</Label>
              <Input
                id="set-wa"
                placeholder="081234567890 atau 6281234567890"
                aria-invalid={Boolean(errors.noWaPanitia)}
                {...register("noWaPanitia")}
              />
              {errors.noWaPanitia && (
                <p className="text-xs text-destructive">
                  {errors.noWaPanitia.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-jam">Jam Layanan Sekretariat *</Label>
              <Input
                id="set-jam"
                aria-invalid={Boolean(errors.jamLayanan)}
                {...register("jamLayanan")}
              />
              {errors.jamLayanan && (
                <p className="text-xs text-destructive">
                  {errors.jamLayanan.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-ta">Tahun Ajaran Aktif *</Label>
              <Input
                id="set-ta"
                placeholder="2026/2027"
                aria-invalid={Boolean(errors.tahunAjaranAktif)}
                {...register("tahunAjaranAktif")}
              />
              {errors.tahunAjaranAktif && (
                <p className="text-xs text-destructive">
                  {errors.tahunAjaranAktif.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-kepala">Nama Kepala Madrasah *</Label>
              <Input
                id="set-kepala"
                aria-invalid={Boolean(errors.namaKepalaMadrasah)}
                {...register("namaKepalaMadrasah")}
              />
              {errors.namaKepalaMadrasah && (
                <p className="text-xs text-destructive">
                  {errors.namaKepalaMadrasah.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-nip-kepala">NIP Kepala Madrasah</Label>
              <Input id="set-nip-kepala" {...register("nipKepalaMadrasah")} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-ketua">
                Penanda Tangan SK (Ketua Panitia) *
              </Label>
              <Input
                id="set-ketua"
                aria-invalid={Boolean(errors.namaKetuaPanitia)}
                {...register("namaKetuaPanitia")}
              />
              {errors.namaKetuaPanitia && (
                <p className="text-xs text-destructive">
                  {errors.namaKetuaPanitia.message}
                </p>
              )}
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={isSubmitting} className="gap-2">
              {isSubmitting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              <span>Simpan Profil Madrasah</span>
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
