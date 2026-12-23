"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileCheck2,
  MessageCircle,
  Printer,
  Search,
} from "lucide-react";
import { MadrasahKopSurat } from "@/components/molecules/madrasah-kop-surat";
import type {
  JenisDokumen,
  StatusDokumen,
  StatusPendaftaran,
} from "@/generated/prisma/client";
import { WaliResubmitCard } from "@/features/pendaftaran/components/wali-resubmit-card";
import type { PendaftaranReceiptData } from "@/features/pendaftaran/service";
import {
  DEFAULT_MADRASAH_SETTINGS,
  resolveUnitMadrasahInfo,
  type MadrasahSettingsData,
} from "@/features/pengaturan/schema";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

export interface PendaftaranReceiptCardProps {
  data: PendaftaranReceiptData;
  isNewSubmission?: boolean;
  /** Nomor WhatsApp panitia format internasional tanpa `+` (mis. `6281234567890`). */
  panitiaWhatsappNumber?: string;
  madrasahSettings?: MadrasahSettingsData;
  verifiedIdentity?: {
    nomorPendaftaran: string;
    verifikasiIdentitas: string;
  } | null;
  onResubmitted?: (updated: PendaftaranReceiptData) => void;
}

const DEFAULT_PANITIA_WA = "6281234567890";

const STATUS_LABEL: Record<StatusPendaftaran, string> = {
  DRAFT: "Draft Inputan Guru",
  MENUNGGU_VERIFIKASI: "Menunggu Verifikasi",
  TERVERIFIKASI: "Berkas Terverifikasi",
  PERLU_PERBAIKAN: "Perlu Perbaikan",
  DITERIMA: "Diterima",
  DITOLAK: "Tidak Diterima",
};

const STATUS_DESCRIPTION: Record<StatusPendaftaran, string> = {
  DRAFT:
    "Data calon murid sedang disiapkan oleh guru penginput dan belum diajukan ke Tim Verifikator.",
  MENUNGGU_VERIFIKASI:
    "Data dan berkas Anda telah diterima sistem dan sedang dalam antrean pemeriksaan Panitia SPMB.",
  TERVERIFIKASI:
    "Seluruh berkas persyaratan telah diperiksa dan dinyatakan lengkap oleh Panitia SPMB.",
  PERLU_PERBAIKAN:
    "Terdapat catatan perbaikan dari panitia. Silakan hubungi panitia melalui WhatsApp untuk tindak lanjut.",
  DITERIMA:
    "Selamat! Calon murid dinyatakan DITERIMA di MI Bustanul Huda Dawuhan. Silakan ikuti instruksi daftar ulang dari panitia.",
  DITOLAK:
    "Mohon maaf, pendaftaran belum dapat diterima pada gelombang ini. Hubungi panitia untuk informasi lebih lanjut.",
};

const JENIS_DOKUMEN_LABEL: Record<JenisDokumen, string> = {
  KARTU_KELUARGA: "Kartu Keluarga (KK)",
  AKTA_KELAHIRAN: "Akta Kelahiran",
  PAS_FOTO: "Pas Foto",
  IJAZAH_TK_RA: "Ijazah / SKL TK/RA",
  KIP_PKH_KKS: "Kartu KIP / PKH / KKS",
  LAINNYA: "Dokumen Lainnya",
};

const STATUS_DOKUMEN_LABEL: Record<StatusDokumen, string> = {
  BELUM_DIVERIFIKASI: "Menunggu Pemeriksaan",
  VALID: "Valid",
  TIDAK_VALID: "Perlu Perbaikan",
};

function formatDateId(isoDate: string): string {
  const date = new Date(isoDate);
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

function maskNik(nik: string): string {
  if (nik.length !== 16) {
    return nik;
  }
  return `${nik.slice(0, 6)}••••••${nik.slice(12)}`;
}

function ReceiptRow({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-1 gap-0.5 py-2 text-sm sm:grid-cols-[160px_1fr] sm:gap-2 sm:py-1.5">
      <span className="text-xs text-muted-foreground sm:text-sm">{label}</span>
      <span className="font-medium break-words text-foreground">{value}</span>
    </div>
  );
}

/**
 * Kartu Bukti Pendaftaran & Status Verifikasi ramah cetak (A4/F4)
 * dengan tombol cetak dan kontak langsung ke WhatsApp Panitia.
 */
export function PendaftaranReceiptCard({
  data,
  isNewSubmission = false,
  panitiaWhatsappNumber,
  madrasahSettings = DEFAULT_MADRASAH_SETTINGS,
  verifiedIdentity = null,
  onResubmitted,
}: PendaftaranReceiptCardProps) {
  const effectiveWaRaw =
    panitiaWhatsappNumber ?? madrasahSettings.noWaPanitia ?? DEFAULT_PANITIA_WA;
  const effectiveWa = effectiveWaRaw.replace(/\D/g, "").replace(/^0/, "62");
  const unitInfo = resolveUnitMadrasahInfo(
    madrasahSettings,
    data.lembagaTujuan
  );
  const effectiveSettings: MadrasahSettingsData =
    data.status === "DITERIMA" && unitInfo.lembagaKey
      ? {
          ...madrasahSettings,
          namaMadrasah: unitInfo.namaMadrasah,
          npsn: unitInfo.npsn,
          namaKepalaMadrasah: unitInfo.namaKepalaMadrasah,
          nipKepalaMadrasah: unitInfo.nipKepalaMadrasah,
        }
      : madrasahSettings;
  const whatsappMessage = encodeURIComponent(
    `Assalamu'alaikum Panitia SPMB ${effectiveSettings.namaMadrasah}.\nSaya wali murid dari *${data.namaLengkap}* (No. Pendaftaran: *${data.nomorPendaftaran}*) ingin mengonfirmasi status pendaftaran.`
  );
  const whatsappHref = `https://wa.me/${effectiveWa}?text=${whatsappMessage}`;
  const statusBadgeVariant =
    data.status === "DITOLAK"
      ? "destructive"
      : data.status === "DITERIMA" || data.status === "TERVERIFIKASI"
        ? "default"
        : "secondary";

  return (
    <div className="space-y-4">
      {isNewSubmission && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-primary/40 bg-primary/10 p-4 text-sm text-foreground print:hidden"
        >
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-primary" />
          <div className="space-y-1">
            <p className="font-semibold text-primary">
              Pendaftaran Berhasil Dikirim!
            </p>
            <p className="text-xs text-muted-foreground">
              Simpan atau cetak bukti pendaftaran ini. Gunakan{" "}
              <span className="font-semibold text-foreground">
                {data.nomorPendaftaran}
              </span>{" "}
              dan NIK / Tanggal Lahir calon murid untuk mengecek status
              verifikasi sewaktu-waktu.
            </p>
          </div>
        </div>
      )}

      {/* Action Buttons (tersembunyi saat print) */}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between print:hidden">
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <Button
            type="button"
            onClick={() => window.print()}
            className="w-full gap-2 sm:w-auto"
          >
            <Printer className="size-4" />
            <span>Cetak Bukti Pendaftaran</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            asChild
            className="w-full gap-2 sm:w-auto"
          >
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle className="size-4 text-primary" />
              <span>Hubungi Panitia (WhatsApp)</span>
            </a>
          </Button>
        </div>

        {isNewSubmission && (
          <Button type="button" variant="ghost" size="sm" asChild>
            <Link
              href={`/cek-status?no=${encodeURIComponent(data.nomorPendaftaran)}`}
            >
              <Search className="size-4" />
              <span>Halaman Cek Status</span>
            </Link>
          </Button>
        )}
      </div>

      {/* Printable Proof Card (A4 / F4 friendly) */}
      <Card className="overflow-hidden border-border bg-card shadow-sm print:overflow-visible print:rounded-none print:border print:shadow-none">
        {/* Kop Madrasah Dinamis */}
        <CardHeader className="border-b border-border bg-muted/40 px-6 py-5 print:border-0 print:bg-transparent">
          <MadrasahKopSurat
            variant="compact"
            settings={effectiveSettings}
            subtitle={`${data.gelombang.nama} • Tahun Ajaran ${data.gelombang.tahunAjaran}`}
            className="border-b-0 pb-0 print:border-b-2 print:border-primary print:pb-3"
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
            <p className="text-xs font-extrabold tracking-wide text-foreground uppercase">
              BUKTI PENDAFTARAN MURID BARU
            </p>
            <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5">
              <span className="text-[10px] font-medium tracking-wider text-muted-foreground uppercase">
                No. Pendaftaran:
              </span>
              <span className="font-mono text-sm font-bold tracking-wide text-primary">
                {data.nomorPendaftaran}
              </span>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6 p-6">
          {/* Status Verifikasi */}
          <div className="flex flex-col gap-2 rounded-xl border border-border bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Status Pendaftaran:
                </span>
                <Badge
                  variant={statusBadgeVariant}
                  className={cn(
                    data.status === "PERLU_PERBAIKAN" &&
                      "bg-accent text-accent-foreground"
                  )}
                >
                  {STATUS_LABEL[data.status]}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                {data.status === "DITERIMA"
                  ? `Selamat! Calon murid dinyatakan DITERIMA di ${effectiveSettings.namaMadrasah}. Silakan ikuti instruksi daftar ulang dari panitia.`
                  : STATUS_DESCRIPTION[data.status]}
              </p>
              {data.verifiedAt && (
                <p className="text-[11px] text-muted-foreground">
                  Diperiksa panitia: {formatDateId(data.verifiedAt)}
                </p>
              )}
            </div>
            <p className="shrink-0 text-xs text-muted-foreground">
              Terdaftar: {formatDateId(data.createdAt)}
            </p>
          </div>

          {data.status === "DITERIMA" && (
            <div className="rounded-xl border border-primary/40 bg-primary/10 p-4 text-xs sm:text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-bold text-primary">
                  SURAT KETERANGAN DITERIMA — INFO DAFTAR ULANG &amp; PENEMPATAN
                </p>
                <Badge variant="default">
                  {data.isDaftarUlang
                    ? "Sudah Daftar Ulang"
                    : "Menunggu Daftar Ulang"}
                </Badge>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-lg border border-primary/20 bg-card px-3 py-2">
                  <p className="text-[11px] text-muted-foreground">
                    Lembaga Tujuan (Pasca-MATSAMA)
                  </p>
                  <p className="font-semibold text-foreground">
                    {unitInfo.lembagaKey
                      ? unitInfo.namaMadrasah
                      : "Menunggu Pasca-MATSAMA"}
                  </p>
                  {unitInfo.lembagaKey && (
                    <p className="text-[10px] text-muted-foreground">
                      Kepala: {unitInfo.namaKepalaMadrasah}
                    </p>
                  )}
                </div>
                <div className="rounded-lg border border-primary/20 bg-card px-3 py-2">
                  <p className="text-[11px] text-muted-foreground">
                    Status Daftar Ulang
                  </p>
                  <p className="font-semibold text-foreground">
                    {data.isDaftarUlang
                      ? `Sudah (${
                          data.tanggalDaftarUlang
                            ? formatDateId(data.tanggalDaftarUlang)
                            : "-"
                        })`
                      : "Segera konfirmasi ke Panitia"}
                  </p>
                </div>
                <div className="rounded-lg border border-primary/20 bg-card px-3 py-2">
                  <p className="text-[11px] text-muted-foreground">
                    Kelas / Rombel Awal
                  </p>
                  <p className="font-semibold text-foreground">
                    {data.kelasPenempatan
                      ? `Kelas ${data.kelasPenempatan}`
                      : "Sedang dijadwalkan"}
                  </p>
                </div>
                <div className="rounded-lg border border-primary/20 bg-card px-3 py-2">
                  <p className="text-[11px] text-muted-foreground">
                    NIS Lokal Madrasah
                  </p>
                  <p className="font-mono font-semibold text-foreground">
                    {data.nisMadrasah || "Dalam proses penerbitan"}
                  </p>
                </div>
              </div>
              {data.ruangTesAkademik && (
                <div className="mt-2.5 rounded-lg border border-primary/20 bg-card px-3 py-2 text-xs">
                  <p className="font-semibold text-primary">
                    Agenda Tes Akademik / Pemetaan Awal
                  </p>
                  <p className="mt-0.5 text-foreground">
                    Ruang:{" "}
                    <span className="font-semibold">
                      {data.ruangTesAkademik}
                    </span>
                    {data.noPesertaTes && (
                      <>
                        {" "}
                        • No. Peserta:{" "}
                        <span className="font-mono font-semibold">
                          {data.noPesertaTes}
                        </span>
                      </>
                    )}
                    {data.jadwalTesAkademik && (
                      <> • Jadwal: {data.jadwalTesAkademik}</>
                    )}
                  </p>
                </div>
              )}
              {data.catatanDaftarUlang && (
                <p className="mt-2.5 text-xs text-foreground">
                  <span className="font-semibold">Catatan Daftar Ulang:</span>{" "}
                  {data.catatanDaftarUlang}
                </p>
              )}
            </div>
          )}

          {data.catatanVerifikasi && (
            <div className="rounded-xl border border-accent/40 bg-accent/10 p-4 text-xs">
              <p className="mb-1 font-semibold text-foreground">
                Catatan Panitia:
              </p>
              <p className="text-foreground">{data.catatanVerifikasi}</p>
            </div>
          )}

          {/* Rincian Data Calon Murid & Orang Tua */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 print:grid-cols-2">
            <div>
              <h3 className="mb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Data Calon Murid
              </h3>
              <div className="divide-y divide-border rounded-xl border border-border px-4 py-1">
                <ReceiptRow label="Nama Lengkap" value={data.namaLengkap} />
                <ReceiptRow label="NIK" value={maskNik(data.nik)} />
                {data.nisn && <ReceiptRow label="NISN" value={data.nisn} />}
                <ReceiptRow
                  label="Tempat, Tgl Lahir"
                  value={`${data.tempatLahir}, ${formatDateId(data.tanggalLahir)}`}
                />
                <ReceiptRow
                  label="Jenis Kelamin"
                  value={
                    data.jenisKelamin === "LAKI_LAKI"
                      ? "Laki-laki"
                      : "Perempuan"
                  }
                />
                <ReceiptRow
                  label="Asal TK / RA"
                  value={data.asalSekolah || "-"}
                />
                <ReceiptRow label="Alamat" value={data.alamat} />
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Data Orang Tua / Wali
              </h3>
              <div className="divide-y divide-border rounded-xl border border-border px-4 py-1">
                <ReceiptRow label="Nama Ayah" value={data.namaAyah} />
                <ReceiptRow label="Nama Ibu" value={data.namaIbu} />
                {data.namaWali && (
                  <ReceiptRow label="Nama Wali" value={data.namaWali} />
                )}
                <ReceiptRow label="No. HP / WhatsApp" value={data.noHpWa} />
              </div>

              {/* Kelengkapan Berkas */}
              <h3 className="mt-5 mb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Berkas Persyaratan Terunggah
              </h3>
              <div className="divide-y divide-border rounded-xl border border-border px-4 py-1">
                {data.dokumen.map((doc) => (
                  <div key={doc.id} className="space-y-1 py-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-medium text-foreground">
                        <FileCheck2 className="size-3.5 text-primary" />
                        {JENIS_DOKUMEN_LABEL[doc.jenis]}
                      </span>
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        {doc.status === "VALID" ? (
                          <>
                            <CheckCircle2 className="size-3.5 text-primary" />
                            <span className="text-primary">
                              {STATUS_DOKUMEN_LABEL[doc.status]}
                            </span>
                          </>
                        ) : doc.status === "TIDAK_VALID" ? (
                          <>
                            <AlertTriangle className="size-3.5 text-destructive" />
                            <span className="text-destructive">
                              {STATUS_DOKUMEN_LABEL[doc.status]}
                            </span>
                          </>
                        ) : (
                          <>
                            <Clock className="size-3.5" />
                            <span>{STATUS_DOKUMEN_LABEL[doc.status]}</span>
                          </>
                        )}
                      </span>
                    </div>
                    {doc.catatan && (
                      <p className="pl-5 text-[11px] text-destructive">
                        Catatan: {doc.catatan}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <Separator />

          {/* Footer Cetak */}
          <div className="flex flex-col justify-between gap-4 text-xs text-muted-foreground sm:flex-row sm:items-end">
            <div className="max-w-md space-y-1">
              <p className="font-semibold text-foreground">Catatan Penting:</p>
              <p>
                Bukti pendaftaran ini sah sebagai tanda terima pendaftaran online
                SPMB {effectiveSettings.namaMadrasah}. Harap membawa berkas asli
                saat jadwal daftar ulang.
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p>{effectiveSettings.namaKetuaPanitia}</p>
              <p className="mt-8 font-medium text-foreground">
                Terdaftar secara elektronik
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {data.status === "PERLU_PERBAIKAN" &&
        verifiedIdentity &&
        onResubmitted && (
          <WaliResubmitCard
            nomorPendaftaran={verifiedIdentity.nomorPendaftaran}
            verifikasiIdentitas={verifiedIdentity.verifikasiIdentitas}
            existingDocs={data.dokumen}
            onResubmitted={onResubmitted}
          />
        )}
    </div>
  );
}
