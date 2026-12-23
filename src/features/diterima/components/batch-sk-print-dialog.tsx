"use client";

import * as React from "react";
import { Printer } from "lucide-react";
import type { DiterimaItem } from "@/features/diterima/service";
import {
  DEFAULT_MADRASAH_SETTINGS,
  resolveUnitMadrasahInfo,
  type MadrasahSettingsData,
} from "@/features/pengaturan/schema";
import { MadrasahKopSurat } from "@/components/molecules/madrasah-kop-surat";
import {
  MadrasahSignatoryBlock,
  MadrasahSignatorySelector,
  type SignatoryChoiceValue,
  type SignatoryMode,
} from "@/components/molecules/madrasah-signatory";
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
import { Separator } from "@/components/ui/separator";

export interface BatchSkPrintDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  students: DiterimaItem[];
  madrasahSettings?: MadrasahSettingsData;
}

function formatTanggalId(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/**
 * Dialog Cetak SK Diterima Kolektif (1 halaman A4 per murid) untuk pembagian pengumuman kelulusan.
 */
export function BatchSkPrintDialog({
  open,
  onOpenChange,
  students,
  madrasahSettings = DEFAULT_MADRASAH_SETTINGS,
}: BatchSkPrintDialogProps) {
  const [signatoryChoice, setSignatoryChoice] =
    React.useState<SignatoryChoiceValue>("AUTO");

  if (students.length === 0) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader className="print:hidden">
          <DialogTitle>
            Cetak Kolektif Surat Keterangan Diterima ({students.length} Murid)
          </DialogTitle>
          <DialogDescription>
            Setiap Surat Keterangan Diterima otomatis dipisahkan per halaman
            saat dicetak atau disimpan sebagai PDF.
          </DialogDescription>
        </DialogHeader>

        <MadrasahSignatorySelector
          value={signatoryChoice}
          onChange={setSignatoryChoice}
          settings={madrasahSettings}
          allowAuto
        />

        <div className="space-y-8 print:space-y-0">
          {students.map((student, index) => {
            const autoMode: SignatoryMode =
              student.lembagaTujuan === "MI_01"
                ? "MI_01"
                : student.lembagaTujuan === "MI_02"
                  ? "MI_02"
                  : "GABUNGAN";
            const effectiveSignatoryMode: SignatoryMode =
              signatoryChoice === "AUTO" ? autoMode : signatoryChoice;
            const targetLembaga =
              effectiveSignatoryMode === "MI_01"
                ? "MI_01"
                : effectiveSignatoryMode === "MI_02"
                  ? "MI_02"
                  : student.lembagaTujuan;

            const unitInfo = resolveUnitMadrasahInfo(
              madrasahSettings,
              targetLembaga
            );
            const unitSettings: MadrasahSettingsData = {
              ...madrasahSettings,
              namaMadrasah: unitInfo.namaMadrasah,
              npsn: unitInfo.npsn,
              namaKepalaMadrasah: unitInfo.namaKepalaMadrasah,
              nipKepalaMadrasah: unitInfo.nipKepalaMadrasah,
            };

            return (
              <div
                key={student.id}
                className="space-y-5 rounded-xl border border-border bg-card p-6 text-sm text-foreground break-after-page last:break-after-auto print:rounded-none print:border-0 print:p-0"
              >
                <MadrasahKopSurat
                  settings={unitSettings}
                  subtitle={`Tahun Ajaran ${student.tahunAjaran}`}
                />

                <div className="text-center">
                  <h3 className="text-base font-bold tracking-wide underline underline-offset-4">
                    SURAT KETERANGAN DITERIMA
                  </h3>
                  <p className="mt-1 font-mono text-xs text-muted-foreground">
                    Nomor Registrasi: {student.nomorPendaftaran} (Lembar{" "}
                    {index + 1}/{students.length})
                  </p>
                  <div className="mt-1.5 flex justify-center">
                    <Badge className="bg-primary text-primary-foreground">
                      DITERIMA
                    </Badge>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-foreground sm:text-sm">
                  Berdasarkan hasil pemeriksaan berkas, verifikasi Panitia SPMB{" "}
                  {madrasahSettings.namaMadrasah} ({student.gelombangNama}), serta
                  pelaksanaan MATSAMA/MATAMUDA, dengan ini menyatakan bahwa calon
                  murid berikut:
                </p>

              <div className="rounded-lg border border-border bg-muted/20 p-4 text-xs sm:text-sm">
                <div className="grid grid-cols-1 gap-y-2 sm:grid-cols-[175px_1fr]">
                  <span className="text-muted-foreground">Nama Lengkap</span>
                  <span className="font-bold text-foreground">
                    {student.namaLengkap}
                  </span>

                  <span className="text-muted-foreground">NIK / No. KK</span>
                  <span className="font-mono font-medium">
                    {student.nik} / {student.noKk}
                  </span>

                  <span className="text-muted-foreground">
                    Tempat, Tgl Lahir
                  </span>
                  <span className="font-medium">
                    {student.tempatLahir}, {formatTanggalId(student.tanggalLahir)}
                  </span>

                  <span className="text-muted-foreground">Jenis Kelamin</span>
                  <span className="font-medium">
                    {student.jenisKelamin === "LAKI_LAKI"
                      ? "Laki-laki"
                      : "Perempuan"}
                  </span>

                  <span className="text-muted-foreground">Nama Orang Tua</span>
                  <span className="font-medium">
                    {student.namaAyah} / {student.namaIbu}
                  </span>

                  <span className="text-muted-foreground">Alamat</span>
                  <span className="font-medium">{student.alamat}</span>
                </div>
              </div>

              <div className="rounded-lg border border-primary/30 bg-primary/5 p-4 text-xs sm:text-sm">
                <p className="font-semibold text-primary">
                  Status Penempatan &amp; Daftar Ulang:
                </p>
                <div className="mt-2 grid grid-cols-1 gap-y-1.5 sm:grid-cols-[175px_1fr]">
                  <span className="text-muted-foreground">Status Kelulusan</span>
                  <span className="font-bold text-primary">
                    DITERIMA SEBAGAI MURID BARU
                  </span>

                  <span className="text-muted-foreground">
                    Lembaga Tujuan (Pasca-MATSAMA)
                  </span>
                  <span className="font-semibold text-foreground">
                    {unitInfo.lembagaKey
                      ? unitInfo.namaMadrasah
                      : "Menunggu penentuan pasca-MATSAMA / MATAMUDA"}
                  </span>

                  <span className="text-muted-foreground">
                    Status Daftar Ulang
                  </span>
                  <span className="font-semibold">
                    {student.isDaftarUlang
                      ? "Sudah Daftar Ulang"
                      : "Menunggu Daftar Ulang"}
                  </span>

                  <span className="text-muted-foreground">Kelas / Rombel</span>
                  <span className="font-semibold">
                    {student.kelasPenempatan || "Akan ditetapkan panitia"}
                  </span>

                  <span className="text-muted-foreground">
                    NIS Lokal Madrasah
                  </span>
                  <span className="font-mono font-semibold">
                    {student.nisMadrasah || "Dalam proses penerbitan"}
                  </span>
                </div>
              </div>

              <Separator />

              <MadrasahSignatoryBlock
                mode={effectiveSignatoryMode}
                settings={madrasahSettings}
                dateLine={`Ditetapkan di Dawuhan, ${formatTanggalId(
                  student.verifiedAt || student.createdAt
                )}`}
                compact
              />
            </div>
            );
          })}
        </div>

        <DialogFooter className="print:hidden">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Tutup
          </Button>
          <Button
            type="button"
            onClick={() => window.print()}
            className="gap-1.5"
          >
            <Printer className="size-4" />
            <span>Cetak {students.length} SK Sekarang</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
