"use client";

import * as React from "react";
import { Printer } from "lucide-react";
import type { DiterimaItem } from "@/features/diterima/service";
import {
  DEFAULT_MADRASAH_SETTINGS,
  type MadrasahSettingsData,
} from "@/features/pengaturan/schema";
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

export interface PerlengkapanPrintDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  students: DiterimaItem[];
  filterLabel: string;
  madrasahSettings?: MadrasahSettingsData;
}

function renderCheckCell(checked: boolean) {
  return checked ? (
    <span className="font-bold text-primary">[v] Sudah</span>
  ) : (
    <span className="text-muted-foreground">[ ] Belum</span>
  );
}

/**
 * Dialog cetak Ceklis Pembagian Perlengkapan Registrasi
 * (Seragam Sekolah, Kerudung, dan Bahan Seragam) siap cetak A4/F4.
 */
export function PerlengkapanPrintDialog({
  open,
  onOpenChange,
  students,
  filterLabel,
  madrasahSettings = DEFAULT_MADRASAH_SETTINGS,
}: PerlengkapanPrintDialogProps) {
  const [signatoryChoice, setSignatoryChoice] =
    React.useState<SignatoryChoiceValue>("KETUA_PANITIA");
  const signatoryMode: SignatoryMode =
    signatoryChoice === "AUTO" ? "KETUA_PANITIA" : signatoryChoice;

  if (students.length === 0) {
    return null;
  }

  const lengkapCount = students.filter(
    (s) => s.dapatSeragamSekolah && s.dapatKerudung && s.dapatBahanSeragam
  ).length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-5xl">
        <DialogHeader className="print:hidden">
          <DialogTitle>
            Cetak Ceklis Pembagian Perlengkapan ({students.length} Murid)
          </DialogTitle>
          <DialogDescription>
            Lembar kontrol petugas registrasi untuk pembagian Seragam Sekolah,
            Kerudung, dan Bahan Seragam beserta tanda tangan penerima.
          </DialogDescription>
        </DialogHeader>

        <MadrasahSignatorySelector
          value={signatoryChoice}
          onChange={setSignatoryChoice}
          settings={madrasahSettings}
        />

        <div className="space-y-4 rounded-xl border border-border bg-card p-6 text-xs text-foreground print:rounded-none print:border-0 print:p-0">
          <MadrasahKopSurat
            variant="compact"
            settings={madrasahSettings}
            subtitle={`Tahun Ajaran ${madrasahSettings.tahunAjaranAktif}`}
          />

          <div className="space-y-0.5 text-center">
            <h3 className="text-sm font-extrabold tracking-wide text-foreground uppercase underline underline-offset-4 sm:text-base">
              CEKLIS PERLENGKAPAN REGISTRASI
            </h3>
            <p className="text-xs font-semibold text-primary">
              Filter: {filterLabel} • Lengkap: {lengkapCount}/{students.length}
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-border text-xs">
              <thead>
                <tr className="bg-muted/50 text-left">
                  <th className="w-9 border border-border px-2 py-2 text-center font-semibold">
                    No
                  </th>
                  <th className="border border-border px-2 py-2 font-semibold">
                    No. Daftar &amp; Kelas
                  </th>
                  <th className="border border-border px-2 py-2 font-semibold">
                    Nama Murid (L/P)
                  </th>
                  <th className="w-16 border border-border px-2 py-2 text-center font-semibold">
                    Ukuran
                  </th>
                  <th className="w-24 border border-border px-2 py-2 text-center font-semibold">
                    Seragam
                  </th>
                  <th className="w-24 border border-border px-2 py-2 text-center font-semibold">
                    Kerudung
                  </th>
                  <th className="w-24 border border-border px-2 py-2 text-center font-semibold">
                    Bahan
                  </th>
                  <th className="border border-border px-2 py-2 font-semibold">
                    Catatan
                  </th>
                  <th className="w-32 border border-border px-2 py-2 text-center font-semibold">
                    TTD Penerima
                  </th>
                </tr>
              </thead>
              <tbody>
                {students.map((student, idx) => (
                  <tr key={student.id}>
                    <td className="border border-border px-2 py-2 text-center">
                      {idx + 1}
                    </td>
                    <td className="border border-border px-2 py-2 font-mono text-[11px]">
                      <div>{student.nomorPendaftaran}</div>
                      <div className="text-muted-foreground">
                        {student.lembagaTujuan === "MI_01"
                          ? "MI 01"
                          : student.lembagaTujuan === "MI_02"
                            ? "MI 02"
                            : "Gabungan"}
                        {student.kelasPenempatan
                          ? ` • Kelas ${student.kelasPenempatan}`
                          : ""}
                      </div>
                    </td>
                    <td className="border border-border px-2 py-2">
                      <div className="font-semibold">{student.namaLengkap}</div>
                      <div className="text-[10px] text-muted-foreground">
                        {student.jenisKelamin === "LAKI_LAKI"
                          ? "Laki-laki"
                          : "Perempuan"}{" "}
                        • Wali: {student.namaAyah} / {student.namaIbu}
                      </div>
                    </td>
                    <td className="border border-border px-2 py-2 text-center font-semibold">
                      {student.ukuranSeragam || "-"}
                    </td>
                    <td className="border border-border px-2 py-2 text-center">
                      {renderCheckCell(student.dapatSeragamSekolah)}
                    </td>
                    <td className="border border-border px-2 py-2 text-center">
                      {renderCheckCell(student.dapatKerudung)}
                    </td>
                    <td className="border border-border px-2 py-2 text-center">
                      {renderCheckCell(student.dapatBahanSeragam)}
                    </td>
                    <td className="border border-border px-2 py-2 text-[11px] text-muted-foreground">
                      {student.catatanPerlengkapan || "-"}
                    </td>
                    <td className="border border-border px-2 py-2 text-[10px] text-muted-foreground">
                      {idx + 1}.
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <MadrasahSignatoryBlock
            mode={signatoryMode}
            settings={madrasahSettings}
            leftSigner={{
              roleLine: "Petugas Perlengkapan",
              name: "(........................................)",
            }}
          />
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
            <span>Cetak Ceklis Perlengkapan</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
