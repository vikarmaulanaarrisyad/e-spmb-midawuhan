"use client";

import * as React from "react";
import { Printer } from "lucide-react";
import {
  DEFAULT_MADRASAH_SETTINGS,
  type MadrasahSettingsData,
} from "@/features/pengaturan/schema";
import type { SosialisasiItem } from "@/features/sosialisasi/service";
import { MadrasahKopSurat } from "@/components/molecules/madrasah-kop-surat";
import {
  MadrasahSignatoryBlock,
  MadrasahSignatorySelector,
  type SignatoryChoiceValue,
  type SignatoryMode,
} from "@/components/molecules/madrasah-signatory";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export interface SuratTugasDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: SosialisasiItem[];
  madrasahSettings?: MadrasahSettingsData;
}

function formatHariTanggal(isoDate: string | null): string {
  if (!isoDate) {
    return "Menyesuaikan jadwal kunjungan";
  }
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) {
    return "Menyesuaikan jadwal kunjungan";
  }
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function formatTanggalSurat(isoDate: string): string {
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

/**
 * Dialog cetak Surat Perintah Tugas (SPT) Petugas Sosialisasi SPMB
 * yang ditandatangani oleh Kepala Madrasah (mendukung cetak satuan maupun kolektif).
 */
export function SuratTugasDialog({
  open,
  onOpenChange,
  items,
  madrasahSettings = DEFAULT_MADRASAH_SETTINGS,
}: SuratTugasDialogProps) {
  const [signatoryChoice, setSignatoryChoice] =
    React.useState<SignatoryChoiceValue>("GABUNGAN");
  const signatoryMode: SignatoryMode =
    signatoryChoice === "AUTO" ? "GABUNGAN" : signatoryChoice;

  if (items.length === 0) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader className="print:hidden">
          <DialogTitle>
            Surat Perintah Tugas Petugas Sosialisasi ({items.length} Tugas)
          </DialogTitle>
          <DialogDescription>
            Surat tugas resmi dari Kepala Madrasah untuk guru/petugas yang
            ditunjuk melaksanakan sosialisasi ke TK / RA.
          </DialogDescription>
        </DialogHeader>

        <MadrasahSignatorySelector
          value={signatoryChoice}
          onChange={setSignatoryChoice}
          settings={madrasahSettings}
        />

        <div className="space-y-8 print:space-y-0">
          {items.map((item, idx) => {
            const sptNumber = item.nomorSurat.includes("SPMB-SOS")
              ? item.nomorSurat.replace("SPMB-SOS", "SPT-SOS")
              : `SPT/${item.nomorSurat}`;

            return (
              <div
                key={item.id}
                className="space-y-5 rounded-xl border border-border bg-card p-6 text-xs leading-relaxed text-foreground sm:p-8 sm:text-sm break-after-page last:break-after-auto print:rounded-none print:border-0 print:p-0"
              >
                {/* Kop Madrasah Dinamis */}
                <MadrasahKopSurat
                  settings={madrasahSettings}
                  subtitle={`Tahun Ajaran ${madrasahSettings.tahunAjaranAktif}`}
                />

                {/* Judul Surat Tugas */}
                <div className="text-center">
                  <h3 className="text-base font-bold tracking-wide underline underline-offset-4">
                    SURAT PERINTAH TUGAS
                  </h3>
                  <p className="mt-1 font-mono text-xs text-muted-foreground">
                    Nomor: {sptNumber}
                    {items.length > 1
                      ? ` (Lembar ${idx + 1}/${items.length})`
                      : ""}
                  </p>
                </div>

                {/* Dasar & Pemberi Tugas */}
                <div className="space-y-3 text-justify text-xs leading-relaxed sm:text-sm">
                  <p>
                    Yang bertanda tangan di bawah ini, Kepala{" "}
                    <span className="font-semibold">
                      {madrasahSettings.namaMadrasah}
                    </span>
                    , berdasarkan program kerja Panitia Sistem Penerimaan Murid
                    Baru (SPMB) Tahun Ajaran {madrasahSettings.tahunAjaranAktif}
                    , dengan ini menugaskan kepada Bapak/Ibu Guru / Petugas di
                    bawah ini:
                  </p>
                </div>

                {/* Daftar Petugas Ditunjuk */}
                {item.petugas.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse border border-border text-xs">
                      <thead>
                        <tr className="bg-muted/50 text-left">
                          <th className="w-10 border border-border px-2.5 py-2 text-center font-semibold">
                            No
                          </th>
                          <th className="border border-border px-2.5 py-2 font-semibold">
                            Nama Petugas
                          </th>
                          <th className="border border-border px-2.5 py-2 font-semibold">
                            NIP / NUPTK
                          </th>
                          <th className="border border-border px-2.5 py-2 font-semibold">
                            Jabatan Sekolah
                          </th>
                          <th className="border border-border px-2.5 py-2 font-semibold">
                            Peran Tim
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {item.petugas.map((petugas, pIdx) => (
                          <tr key={petugas.id}>
                            <td className="border border-border px-2.5 py-2 text-center">
                              {pIdx + 1}
                            </td>
                            <td className="border border-border px-2.5 py-2 font-semibold">
                              {petugas.namaLengkap}
                            </td>
                            <td className="border border-border px-2.5 py-2 font-mono text-[11px]">
                              {petugas.nip || "-"}
                            </td>
                            <td className="border border-border px-2.5 py-2">
                              {petugas.jabatanSekolah || "Guru Madrasah"}
                            </td>
                            <td className="border border-border px-2.5 py-2 font-medium text-primary">
                              {petugas.peran}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="rounded-lg border border-border bg-muted/30 p-3.5 text-xs">
                    <span className="font-semibold">Petugas Pelaksana: </span>
                    <span>
                      {item.timPelaksana ||
                        `Tim Sosialisasi SPMB ${madrasahSettings.namaMadrasah}`}
                    </span>
                  </div>
                )}

                {/* Tujuan & Jadwal Tugas */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold sm:text-sm">
                    Untuk melaksanakan tugas sosialisasi SPMB dan penyerahan
                    surat pemberitahuan/brosur ke:
                  </p>
                  <div className="rounded-lg border border-border bg-muted/20 p-4 text-xs sm:text-sm">
                    <div className="grid grid-cols-1 gap-y-2 sm:grid-cols-[155px_1fr]">
                      <span className="text-muted-foreground">
                        TK / RA Tujuan
                      </span>
                      <span className="font-bold">{item.namaTkRa}</span>

                      <span className="text-muted-foreground">Alamat</span>
                      <span>{item.alamat}</span>

                      <span className="text-muted-foreground">
                        Hari / Tanggal
                      </span>
                      <span className="font-semibold">
                        {formatHariTanggal(item.tanggalKunjungan)}
                      </span>

                      <span className="text-muted-foreground">Waktu</span>
                      <span className="font-semibold">
                        {item.waktuKunjungan || "08.30 – 10.00 WIB"}
                      </span>

                      {item.tempat && (
                        <>
                          <span className="text-muted-foreground">Tempat</span>
                          <span>{item.tempat}</span>
                        </>
                      )}

                      <span className="text-muted-foreground">
                        Nomor Surat Pengantar
                      </span>
                      <span className="font-mono font-semibold">
                        {item.nomorSurat}
                      </span>
                    </div>
                  </div>
                </div>

                <p className="text-justify text-xs leading-relaxed sm:text-sm">
                  Demikian Surat Perintah Tugas ini diberikan agar dilaksanakan
                  dengan penuh tanggung jawab, menjaga nama baik madrasah, serta
                  melaporkan hasil kunjungan melalui sistem SPMB setelah
                  kegiatan selesai.
                </p>

                {/* Tanda Tangan Kepala Madrasah */}
                <MadrasahSignatoryBlock
                  mode={signatoryMode}
                  settings={madrasahSettings}
                  dateLine={`Dawuhan, ${formatTanggalSurat(item.createdAt)}`}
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
            <span>
              Cetak {items.length > 1 ? `${items.length} SPT` : "Surat Tugas"}{" "}
              (A4)
            </span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
