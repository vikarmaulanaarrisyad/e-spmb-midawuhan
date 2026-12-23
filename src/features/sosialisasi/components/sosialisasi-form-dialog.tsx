"use client";

import * as React from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Loader2, Save } from "lucide-react";
import {
  createSosialisasiAction,
  updateSosialisasiAction,
} from "@/features/sosialisasi/actions";
import {
  sosialisasiFormSchema,
  type SosialisasiFormInput,
} from "@/features/sosialisasi/schema";
import type { SosialisasiGuruOptionRecord } from "@/features/sosialisasi/repository";
import type { SosialisasiItem } from "@/features/sosialisasi/service";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

export interface SosialisasiFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingItem: SosialisasiItem | null;
  guruOptions: SosialisasiGuruOptionRecord[];
  onSaved: (message: string) => void;
}

const PETUGAS_ROLES = [
  "Ketua Tim",
  "Petugas Sosialisasi",
  "Dokumentasi & Brosur",
] as const;

function SosialisasiFormBody({
  editingItem,
  guruOptions,
  onClose,
  onSaved,
}: {
  editingItem: SosialisasiItem | null;
  guruOptions: SosialisasiGuruOptionRecord[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const isEdit = Boolean(editingItem);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SosialisasiFormInput>({
    resolver: zodResolver(sosialisasiFormSchema),
    defaultValues: editingItem
      ? {
          nomorSurat: editingItem.nomorSurat,
          namaTkRa: editingItem.namaTkRa,
          npsn: editingItem.npsn ?? "",
          alamat: editingItem.alamat,
          namaKepalaTk: editingItem.namaKepalaTk ?? "",
          noHpKontak: editingItem.noHpKontak ?? "",
          tanggalKunjungan: editingItem.tanggalKunjungan ?? "",
          waktuKunjungan: editingItem.waktuKunjungan ?? "",
          tempat: editingItem.tempat ?? "",
          timPelaksana: editingItem.timPelaksana ?? "",
          petugasAssignments: editingItem.petugas.map((p) => ({
            guruId: p.guruId,
            peran: p.peran,
          })),
          perihal: editingItem.perihal,
          isiTambahan: editingItem.isiTambahan ?? "",
          jumlahSiswaTk:
            editingItem.jumlahSiswaTk !== null
              ? String(editingItem.jumlahSiswaTk)
              : "",
          status: editingItem.status,
          catatanHasil: editingItem.catatanHasil ?? "",
        }
      : {
          nomorSurat: "",
          namaTkRa: "",
          npsn: "",
          alamat: "",
          namaKepalaTk: "",
          noHpKontak: "",
          tanggalKunjungan: "",
          waktuKunjungan: "08.30 – 10.00 WIB",
          tempat: "",
          timPelaksana: "",
          petugasAssignments: [],
          perihal: "Pemberitahuan & Permohonan Izin Sosialisasi SPMB",
          isiTambahan: "",
          jumlahSiswaTk: "",
          status: "RENCANA",
          catatanHasil: "",
        },
  });

  const onSubmit = async (values: SosialisasiFormInput) => {
    setServerError(null);
    const res = editingItem
      ? await updateSosialisasiAction({ ...values, id: editingItem.id })
      : await createSosialisasiAction(values);

    if (!res.success || !res.data) {
      setServerError(res.error ?? "Gagal menyimpan data surat sosialisasi.");
      return;
    }

    onSaved(
      editingItem
        ? `Surat sosialisasi untuk ${res.data.namaTkRa} (${res.data.nomorSurat}) diperbarui.`
        : `Surat sosialisasi ${res.data.nomorSurat} untuk ${res.data.namaTkRa} berhasil dibuat.`
    );
    onClose();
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
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="sos-nama">Nama TK / RA / PAUD Tujuan *</Label>
          <Input
            id="sos-nama"
            placeholder="Contoh: RA Bustanul Huda Dawuhan"
            {...register("namaTkRa")}
          />
          {errors.namaTkRa && (
            <p className="text-xs text-destructive">
              {errors.namaTkRa.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="sos-nomor">Nomor Surat (Kosongkan = Otomatis)</Label>
          <Input
            id="sos-nomor"
            placeholder="001/SPMB-SOS/MI-BH/2026"
            {...register("nomorSurat")}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="sos-status">Status Surat / Kunjungan</Label>
          <Controller
            name="status"
            control={control}
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id="sos-status" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="RENCANA">Rencana</SelectItem>
                  <SelectItem value="TERKIRIM">Surat Terkirim</SelectItem>
                  <SelectItem value="SELESAI">Selesai Sosialisasi</SelectItem>
                  <SelectItem value="DIBATALKAN">Dibatalkan</SelectItem>
                </SelectContent>
              </Select>
            )}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="sos-kepala">Nama Kepala TK / RA</Label>
          <Input
            id="sos-kepala"
            placeholder="Contoh: Siti Khotimah, S.Pd.AUD"
            {...register("namaKepalaTk")}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="sos-wa">No. HP / WhatsApp TK / RA</Label>
          <Input
            id="sos-wa"
            placeholder="0812xxxxxxxx"
            {...register("noHpKontak")}
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="sos-alamat">Alamat TK / RA Tujuan *</Label>
          <Textarea
            id="sos-alamat"
            rows={2}
            placeholder="Alamat lengkap sekolah tujuan"
            {...register("alamat")}
          />
          {errors.alamat && (
            <p className="text-xs text-destructive">{errors.alamat.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="sos-tgl">Tanggal Rencana Kunjungan</Label>
          <Input
            id="sos-tgl"
            type="date"
            {...register("tanggalKunjungan")}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="sos-waktu">Waktu Pelaksanaan</Label>
          <Input
            id="sos-waktu"
            placeholder="08.30 – 10.00 WIB"
            {...register("waktuKunjungan")}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="sos-tempat">Tempat / Ruangan</Label>
          <Input
            id="sos-tempat"
            placeholder="Contoh: Aula TK Pertiwi Dawuhan"
            {...register("tempat")}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="sos-siswa">Perkiraan Jumlah Siswa TK B</Label>
          <Input
            id="sos-siswa"
            inputMode="numeric"
            placeholder="Contoh: 24"
            {...register("jumlahSiswaTk")}
          />
          {errors.jumlahSiswaTk && (
            <p className="text-xs text-destructive">
              {errors.jumlahSiswaTk.message}
            </p>
          )}
        </div>

        <div className="space-y-2 sm:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <Label>Tunjuk Petugas Sosialisasi (dari Master Guru)</Label>
            <Controller
              name="petugasAssignments"
              control={control}
              render={({ field }) => (
                <Badge variant="secondary" className="text-[11px]">
                  {(field.value ?? []).length} petugas dipilih
                </Badge>
              )}
            />
          </div>

          {guruOptions.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
              Belum ada guru aktif di Master Data Guru. Anda tetap dapat mengisi
              nama tim secara manual di kolom bawah.
            </p>
          ) : (
            <Controller
              name="petugasAssignments"
              control={control}
              render={({ field }) => {
                const selectedList = field.value ?? [];
                const selectedMap = new Map(
                  selectedList.map((item) => [item.guruId, item.peran])
                );

                const toggleGuru = (guruId: string, checked: boolean) => {
                  if (checked) {
                    if (!selectedMap.has(guruId)) {
                      const nextPeran =
                        selectedList.length === 0
                          ? "Ketua Tim"
                          : "Petugas Sosialisasi";
                      field.onChange([...selectedList, { guruId, peran: nextPeran }]);
                    }
                  } else {
                    field.onChange(
                      selectedList.filter((item) => item.guruId !== guruId)
                    );
                  }
                };

                const updatePeran = (guruId: string, peran: string) => {
                  field.onChange(
                    selectedList.map((item) =>
                      item.guruId === guruId ? { ...item, peran } : item
                    )
                  );
                };

                return (
                  <div className="max-h-52 space-y-2 overflow-y-auto rounded-xl border border-border bg-muted/20 p-3">
                    {guruOptions.map((guru) => {
                      const peranValue = selectedMap.get(guru.id);
                      const isChecked = Boolean(peranValue);

                      return (
                        <div
                          key={guru.id}
                          className="flex flex-col gap-2 rounded-lg border border-border bg-card p-2.5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <label
                            htmlFor={`petugas-guru-${guru.id}`}
                            className="flex cursor-pointer items-center gap-2.5"
                          >
                            <Checkbox
                              id={`petugas-guru-${guru.id}`}
                              checked={isChecked}
                              onCheckedChange={(val) =>
                                toggleGuru(guru.id, val === true)
                              }
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-foreground">
                                {guru.namaLengkap}
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                {guru.jabatanSekolah || "Guru Madrasah"}
                                {guru.nip ? ` • NIP ${guru.nip}` : ""}
                              </p>
                            </div>
                          </label>

                          {isChecked && (
                            <Select
                              value={peranValue}
                              onValueChange={(val) => updatePeran(guru.id, val)}
                            >
                              <SelectTrigger className="h-8 w-full bg-background text-xs sm:w-[175px]">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {PETUGAS_ROLES.map((roleOpt) => (
                                  <SelectItem key={roleOpt} value={roleOpt}>
                                    {roleOpt}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              }}
            />
          )}
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="sos-tim">
            Catatan Tambahan Tim Pelaksana (Opsional, otomatis terisi dari
            pilihan guru)
          </Label>
          <Input
            id="sos-tim"
            placeholder="Kosongkan agar otomatis mengikuti petugas yang dipilih"
            {...register("timPelaksana")}
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="sos-perihal">Perihal Surat *</Label>
          <Input id="sos-perihal" {...register("perihal")} />
          {errors.perihal && (
            <p className="text-xs text-destructive">{errors.perihal.message}</p>
          )}
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="sos-isi">
            Keterangan / Agenda Tambahan dalam Surat (Opsional)
          </Label>
          <Textarea
            id="sos-isi"
            rows={2}
            placeholder="Contoh: Akan diadakan pembagian brosur, bingkisan alat tulis, dan pemutaran profil madrasah."
            {...register("isiTambahan")}
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="sos-hasil">Catatan Hasil Kunjungan (Opsional)</Label>
          <Textarea
            id="sos-hasil"
            rows={2}
            placeholder="Diisi setelah kunjungan selesai (misal: 18 wali murid tertarik mendaftar)."
            {...register("catatanHasil")}
          />
        </div>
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
          {isSubmitting ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Save className="size-4" />
          )}
          <span>{isEdit ? "Simpan Perubahan" : "Simpan & Buat Surat"}</span>
        </Button>
      </DialogFooter>
    </form>
  );
}

export function SosialisasiFormDialog({
  open,
  onOpenChange,
  editingItem,
  guruOptions,
  onSaved,
}: SosialisasiFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {editingItem
              ? "Edit Target & Surat Sosialisasi TK/RA"
              : "Buat Surat Pemberitahuan Sosialisasi TK/RA"}
          </DialogTitle>
          <DialogDescription>
            Lengkapi data TK/RA/PAUD tujuan, jadwal kunjungan, dan tim
            pelaksana madrasah untuk mencetak surat resmi.
          </DialogDescription>
        </DialogHeader>

        {open && (
          <SosialisasiFormBody
            key={editingItem?.id ?? "new"}
            editingItem={editingItem}
            guruOptions={guruOptions}
            onClose={() => onOpenChange(false)}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
