"use client";

import * as React from "react";
import { MessageCircle, Printer } from "lucide-react";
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

export interface SuratSosialisasiDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: SosialisasiItem[];
  madrasahSettings?: MadrasahSettingsData;
}

function formatHariTanggal(isoDate: string | null): string {
  if (!isoDate) {
    return "Menyesuaikan kesepakatan";
  }
  const date = new Date(`${isoDate}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) {
    return "Menyesuaikan kesepakatan";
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
 * Dialog cetak Surat Resmi Pemberitahuan & Permohonan Izin Sosialisasi SPMB ke TK / RA
 * (mendukung cetak satuan maupun kolektif A4).
 */
export function SuratSosialisasiDialog({
  open,
  onOpenChange,
  items,
  madrasahSettings = DEFAULT_MADRASAH_SETTINGS,
}: SuratSosialisasiDialogProps) {
  const [signatoryChoice, setSignatoryChoice] =
    React.useState<SignatoryChoiceValue>("GABUNGAN");
  const signatoryMode: SignatoryMode =
    signatoryChoice === "AUTO" ? "GABUNGAN" : signatoryChoice;

  if (items.length === 0) {
    return null;
  }

  const singleItem = items.length === 1 ? items[0] : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader className="print:hidden">
          <DialogTitle>
            Surat Pemberitahuan Sosialisasi TK / RA ({items.length} Surat)
          </DialogTitle>
          <DialogDescription>
            Siap cetak pada kertas A4/F4 atau simpan sebagai PDF untuk
            diserahkan ke TK / RA tujuan.
          </DialogDescription>
        </DialogHeader>

        <MadrasahSignatorySelector
          value={signatoryChoice}
          onChange={setSignatoryChoice}
          settings={madrasahSettings}
        />

        <div className="space-y-8 print:space-y-0">
          {items.map((item, idx) => (
            <div
              key={item.id}
              className="space-y-5 rounded-xl border border-border bg-card p-6 text-xs leading-relaxed text-foreground sm:p-8 sm:text-sm break-after-page last:break-after-auto print:rounded-none print:border-0 print:p-0"
            >
              {/* Kop Surat Madrasah Dinamis */}
              <MadrasahKopSurat
                settings={madrasahSettings}
                subtitle={`Tahun Ajaran ${madrasahSettings.tahunAjaranAktif} • WA Panitia: ${madrasahSettings.noWaPanitia}`}
              />

              {/* Meta Surat & Tanggal */}
              <div className="flex flex-col justify-between gap-3 sm:flex-row">
                <div className="grid grid-cols-[85px_12px_1fr] gap-y-1 text-xs sm:text-sm">
                  <span className="text-muted-foreground">Nomor</span>
                  <span>:</span>
                  <span className="font-mono font-semibold">
                    {item.nomorSurat}
                  </span>

                  <span className="text-muted-foreground">Lampiran</span>
                  <span>:</span>
                  <span>1 (Satu) Berkas Brosur SPMB</span>

                  <span className="text-muted-foreground">Perihal</span>
                  <span>:</span>
                  <span className="font-bold">{item.perihal}</span>
                </div>

                <div className="text-left text-xs sm:text-right">
                  <p>Dawuhan, {formatTanggalSurat(item.createdAt)}</p>
                  {items.length > 1 && (
                    <p className="text-[10px] text-muted-foreground">
                      Surat {idx + 1} / {items.length}
                    </p>
                  )}
                </div>
              </div>

              {/* Tujuan Surat */}
              <div className="space-y-0.5 text-xs sm:text-sm">
                <p>Kepada Yth.</p>
                <p className="font-bold">
                  {item.namaKepalaTk
                    ? `Bapak/Ibu ${item.namaKepalaTk} (Kepala ${item.namaTkRa})`
                    : `Kepala ${item.namaTkRa}`}
                </p>
                <p className="text-muted-foreground">{item.alamat}</p>
                <p>Di Tempat</p>
              </div>

              {/* Salam & Pembuka */}
              <div className="space-y-3 text-justify text-xs leading-relaxed sm:text-sm">
                <p className="font-semibold italic">
                  Assalamu&apos;alaikum Warahmatullahi Wabarakatuh,
                </p>
                <p>
                  Segala puji bagi Allah SWT yang telah melimpahkan rahmat dan
                  karunia-Nya kepada kita semua. Shalawat serta salam semoga
                  senantiasa tercurah kepada Nabi Muhammad SAW beserta keluarga
                  dan sahabatnya.
                </p>
                <p>
                  Sehubungan dengan dibukanya Sistem Penerimaan Murid Baru (SPMB){" "}
                  <span className="font-semibold">
                    {madrasahSettings.namaMadrasah}
                  </span>{" "}
                  Tahun Ajaran{" "}
                  <span className="font-semibold">
                    {madrasahSettings.tahunAjaranAktif}
                  </span>
                  , kami bermaksud memohon izin sekaligus memberitahukan
                  rencana silaturahmi dan sosialisasi informasi pendaftaran
                  kepada peserta didik kelompok B maupun wali murid di{" "}
                  <span className="font-semibold">{item.namaTkRa}</span> pada:
                </p>
              </div>

              {/* Tabel Jadwal Pelaksanaan */}
              <div className="rounded-lg border border-border bg-muted/20 p-4 text-xs sm:text-sm">
                <div className="grid grid-cols-1 gap-y-2 sm:grid-cols-[155px_1fr]">
                  <span className="text-muted-foreground">Hari / Tanggal</span>
                  <span className="font-semibold">
                    {formatHariTanggal(item.tanggalKunjungan)}
                  </span>

                  <span className="text-muted-foreground">Waktu</span>
                  <span className="font-semibold">
                    {item.waktuKunjungan || "08.30 – 10.00 WIB"}
                  </span>

                  <span className="text-muted-foreground">Tempat</span>
                  <span className="font-semibold">
                    {item.tempat || item.namaTkRa}
                  </span>

                  <span className="text-muted-foreground">
                    Tim Pelaksana Madrasah
                  </span>
                  <span className="font-semibold">
                    {item.petugas.length > 0
                      ? item.petugas
                          .map((p) => `${p.namaLengkap} (${p.peran})`)
                          .join(", ")
                      : item.timPelaksana ||
                        `Tim Sosialisasi SPMB ${madrasahSettings.namaMadrasah}`}
                  </span>
                </div>
              </div>

              {item.isiTambahan && (
                <div className="rounded-lg border border-primary/20 bg-primary/5 p-3.5 text-xs">
                  <p className="font-semibold text-primary">
                    Keterangan / Agenda Tambahan:
                  </p>
                  <p className="mt-1 whitespace-pre-line text-foreground">
                    {item.isiTambahan}
                  </p>
                </div>
              )}

              {/* Penutup */}
              <div className="space-y-3 text-justify text-xs leading-relaxed sm:text-sm">
                <p>
                  Demikian surat pemberitahuan dan permohonan izin ini kami
                  sampaikan. Atas perhatian, kerja sama, dan perkenan
                  Bapak/Ibu, kami ucapkan{" "}
                  <span className="italic">
                    Jazakumullahu Khairan Katsiran
                  </span>
                  .
                </p>
                <p className="font-semibold italic">
                  Wassalamu&apos;alaikum Warahmatullahi Wabarakatuh.
                </p>
              </div>

              {/* Tanda Tangan */}
              <MadrasahSignatoryBlock
                mode={signatoryMode}
                settings={madrasahSettings}
                leftSigner={{
                  topPrefix: "Hormat Kami,",
                  roleLine: "Ketua Panitia SPMB",
                  name: madrasahSettings.namaKetuaPanitia,
                  extraLine: `WA Panitia: ${madrasahSettings.noWaPanitia}`,
                }}
              />
            </div>
          ))}
        </div>

        <DialogFooter className="print:hidden">
          {singleItem?.whatsappUrl && (
            <Button variant="outline" asChild className="gap-1.5">
              <a
                href={singleItem.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle className="size-4 text-primary" />
                <span>Koordinasi WA TK/RA</span>
              </a>
            </Button>
          )}
          <Button
            type="button"
            onClick={() => window.print()}
            className="gap-1.5"
          >
            <Printer className="size-4" />
            <span>
              Cetak {items.length > 1 ? `${items.length} Surat` : "Surat"} (A4)
            </span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
