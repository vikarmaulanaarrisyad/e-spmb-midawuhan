"use client";

import * as React from "react";
import { MessageCircle, Printer } from "lucide-react";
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

export interface SkDiterimaDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  student: DiterimaItem | null;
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
 * Dialog Surat Keterangan Diterima (SK Penerimaan) ramah cetak A4
 * untuk murid yang sudah dinyatakan DITERIMA oleh Tim Verifikator.
 */
export function SkDiterimaDialog({
  open,
  onOpenChange,
  student,
  madrasahSettings = DEFAULT_MADRASAH_SETTINGS,
}: SkDiterimaDialogProps) {
  const [signatoryChoice, setSignatoryChoice] =
    React.useState<SignatoryChoiceValue>("AUTO");

  if (!student) {
    return null;
  }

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

  const unitInfo = resolveUnitMadrasahInfo(madrasahSettings, targetLembaga);
  const unitSettings: MadrasahSettingsData = {
    ...madrasahSettings,
    namaMadrasah: unitInfo.namaMadrasah,
    npsn: unitInfo.npsn,
    namaKepalaMadrasah: unitInfo.namaKepalaMadrasah,
    nipKepalaMadrasah: unitInfo.nipKepalaMadrasah,
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader className="print:hidden">
          <DialogTitle>Surat Keterangan Diterima (SK SPMB)</DialogTitle>
          <DialogDescription>
            Dokumen resmi kelulusan seleksi penerimaan murid baru untuk
            diserahkan ke wali murid.
          </DialogDescription>
        </DialogHeader>

        <MadrasahSignatorySelector
          value={signatoryChoice}
          onChange={setSignatoryChoice}
          settings={madrasahSettings}
          allowAuto
        />

        {/* Area Surat Cetak */}
        <div className="space-y-5 rounded-xl border border-border bg-card p-6 text-sm text-foreground print:border-0 print:p-0 print:shadow-none">
          {/* Kop Madrasah Dinamis */}
          <MadrasahKopSurat
            settings={unitSettings}
            subtitle={`Tahun Ajaran ${student.tahunAjaran}`}
          />

          <div className="text-center">
            <h3 className="text-base font-bold tracking-wide underline underline-offset-4">
              SURAT KETERANGAN DITERIMA
            </h3>
            <p className="mt-1 font-mono text-xs text-muted-foreground">
              Nomor Registrasi: {student.nomorPendaftaran}
            </p>
            <div className="mt-1.5 flex justify-center">
              <Badge className="bg-primary text-primary-foreground">
                DITERIMA
              </Badge>
            </div>
          </div>

          <p className="text-xs leading-relaxed text-foreground sm:text-sm">
            Berdasarkan hasil pemeriksaan kelengkapan berkas, verifikasi Panitia
            SPMB {madrasahSettings.namaMadrasah} ({student.gelombangNama}), serta
            pelaksanaan MATSAMA/MATAMUDA, dengan ini menerangkan bahwa calon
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

              <span className="text-muted-foreground">Tempat, Tgl Lahir</span>
              <span className="font-medium">
                {student.tempatLahir}, {formatTanggalId(student.tanggalLahir)}
              </span>

              <span className="text-muted-foreground">Jenis Kelamin</span>
              <span className="font-medium">
                {student.jenisKelamin === "LAKI_LAKI"
                  ? "Laki-laki"
                  : "Perempuan"}
              </span>

              <span className="text-muted-foreground">Asal TK / RA</span>
              <span className="font-medium">
                {student.asalSekolah || "-"}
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

              <span className="text-muted-foreground">Status Daftar Ulang</span>
              <span className="font-semibold">
                {student.isDaftarUlang
                  ? `Sudah Daftar Ulang${
                      student.tanggalDaftarUlang
                        ? ` (${formatTanggalId(student.tanggalDaftarUlang)})`
                        : ""
                    }`
                  : "Belum Daftar Ulang (Segera konfirmasi ke Panitia)"}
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

        <DialogFooter className="print:hidden">
          <Button variant="outline" asChild className="gap-1.5">
            <a
              href={student.whatsappAcceptanceUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle className="size-4 text-primary" />
              <span>Kirim Info via WhatsApp</span>
            </a>
          </Button>
          <Button type="button" onClick={() => window.print()} className="gap-1.5">
            <Printer className="size-4" />
            <span>Cetak Surat Keterangan</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
