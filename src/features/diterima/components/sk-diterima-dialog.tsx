"use client";

import * as React from "react";
import { GraduationCap, MessageCircle, Printer } from "lucide-react";
import type { DiterimaItem } from "@/features/diterima/service";
import {
  DEFAULT_MADRASAH_SETTINGS,
  type MadrasahSettingsData,
} from "@/features/pengaturan/service";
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
  if (!student) {
    return null;
  }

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

        {/* Area Surat Cetak */}
        <div className="space-y-5 rounded-xl border border-border bg-card p-6 text-sm text-foreground print:border-0 print:p-0 print:shadow-none">
          {/* Kop Madrasah */}
          <div className="flex items-center justify-between gap-4 border-b-2 border-primary pb-4">
            <div className="flex items-center gap-3">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <GraduationCap className="size-6" />
              </div>
              <div>
                <p className="text-xs font-semibold tracking-wider text-primary uppercase">
                  Panitia Penerimaan Murid Baru (SPMB)
                </p>
                <h2 className="text-lg font-bold tracking-tight text-foreground">
                  {madrasahSettings.namaMadrasah.toUpperCase()}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {madrasahSettings.alamatMadrasah} • Tahun Ajaran{" "}
                  {student.tahunAjaran}
                </p>
              </div>
            </div>
            <Badge className="shrink-0 bg-primary text-primary-foreground">
              DITERIMA
            </Badge>
          </div>

          <div className="text-center">
            <h3 className="text-base font-bold tracking-wide underline underline-offset-4">
              SURAT KETERANGAN DITERIMA
            </h3>
            <p className="mt-1 font-mono text-xs text-muted-foreground">
              Nomor Registrasi: {student.nomorPendaftaran}
            </p>
          </div>

          <p className="text-xs leading-relaxed text-foreground sm:text-sm">
            Berdasarkan hasil pemeriksaan kelengkapan berkas dan verifikasi
            Panitia SPMB MI Bustanul Huda Dawuhan ({student.gelombangNama}),
            dengan ini menerangkan bahwa calon murid berikut:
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

          <div className="flex flex-col items-end gap-1 pt-2 text-xs">
            <p className="text-muted-foreground">
              Ditetapkan di Dawuhan,{" "}
              {formatTanggalId(student.verifiedAt || student.createdAt)}
            </p>
            <p className="font-semibold text-foreground">
              {madrasahSettings.namaKetuaPanitia}
            </p>
            <div className="h-12" />
            <p className="font-semibold text-foreground underline underline-offset-4">
              {madrasahSettings.namaKepalaMadrasah}
            </p>
            {madrasahSettings.nipKepalaMadrasah !== "-" && (
              <p className="text-[11px] text-muted-foreground">
                NIP. {madrasahSettings.nipKepalaMadrasah}
              </p>
            )}
          </div>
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
