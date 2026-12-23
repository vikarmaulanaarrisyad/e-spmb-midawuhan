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

export interface DaftarHadirPrintDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  students: DiterimaItem[];
  kelasLabel: string;
  madrasahSettings?: MadrasahSettingsData;
  defaultSignatoryMode?: SignatoryMode;
}

/**
 * Dialog cetak Daftar Hadir / Presensi MATSAMA (MPLS) siap cetak A4 untuk kelas/murid terpilih.
 */
export function DaftarHadirPrintDialog({
  open,
  onOpenChange,
  students,
  kelasLabel,
  madrasahSettings = DEFAULT_MADRASAH_SETTINGS,
  defaultSignatoryMode = "GABUNGAN",
}: DaftarHadirPrintDialogProps) {
  const [signatoryChoice, setSignatoryChoice] =
    React.useState<SignatoryChoiceValue>(defaultSignatoryMode);
  const effectiveMode: SignatoryMode =
    signatoryChoice === "AUTO" ? defaultSignatoryMode : signatoryChoice;

  if (students.length === 0) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader className="print:hidden">
          <DialogTitle>
            Cetak Daftar Hadir / Presensi MATSAMA ({students.length} Murid)
          </DialogTitle>
          <DialogDescription>
            Siap dicetak pada kertas A4 untuk absensi awal masuk atau kegiatan
            MATSAMA murid baru.
          </DialogDescription>
        </DialogHeader>

        <MadrasahSignatorySelector
          value={signatoryChoice}
          onChange={setSignatoryChoice}
          settings={madrasahSettings}
        />

        <div className="space-y-4 rounded-xl border border-border bg-card p-6 text-xs text-foreground print:rounded-none print:border-0 print:p-0">
          {/* Kop Dinamis */}
          <MadrasahKopSurat
            variant="compact"
            settings={madrasahSettings}
            subtitle={`Tahun Ajaran ${madrasahSettings.tahunAjaranAktif}`}
          />

          <div className="space-y-0.5 text-center">
            <h3 className="text-sm font-extrabold tracking-wide text-foreground uppercase underline underline-offset-4 sm:text-base">
              DAFTAR HADIR MURID BARU
            </h3>
            <p className="text-xs font-semibold text-primary">
              Rombel / Filter: {kelasLabel}
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-border text-xs">
              <thead>
                <tr className="bg-muted/50 text-left">
                  <th className="w-10 border border-border px-2 py-2 text-center font-semibold">
                    No
                  </th>
                  <th className="border border-border px-2 py-2 font-semibold">
                    No. Daftar / NIS
                  </th>
                  <th className="border border-border px-2 py-2 font-semibold">
                    Nama Lengkap Murid
                  </th>
                  <th className="w-10 border border-border px-2 py-2 text-center font-semibold">
                    L/P
                  </th>
                  <th className="w-16 border border-border px-2 py-2 text-center font-semibold">
                    Unit
                  </th>
                  <th className="w-20 border border-border px-2 py-2 text-center font-semibold">
                    Kelas
                  </th>
                  <th className="border border-border px-2 py-2 font-semibold">
                    Nama Orang Tua
                  </th>
                  <th className="w-36 border border-border px-2 py-2 text-center font-semibold">
                    Tanda Tangan Wali
                  </th>
                </tr>
              </thead>
              <tbody>
                {students.map((student, idx) => (
                  <tr key={student.id}>
                    <td className="border border-border px-2 py-2.5 text-center">
                      {idx + 1}
                    </td>
                    <td className="border border-border px-2 py-2.5 font-mono text-[11px]">
                      <div>{student.nomorPendaftaran}</div>
                      {student.nisMadrasah && (
                        <div className="text-muted-foreground">
                          NIS: {student.nisMadrasah}
                        </div>
                      )}
                    </td>
                    <td className="border border-border px-2 py-2.5 font-semibold">
                      {student.namaLengkap}
                    </td>
                    <td className="border border-border px-2 py-2.5 text-center font-semibold">
                      {student.jenisKelamin === "LAKI_LAKI" ? "L" : "P"}
                    </td>
                    <td className="border border-border px-2 py-2.5 text-center font-semibold">
                      {student.lembagaTujuan === "MI_01"
                        ? "MI 01"
                        : student.lembagaTujuan === "MI_02"
                          ? "MI 02"
                          : "-"}
                    </td>
                    <td className="border border-border px-2 py-2.5 text-center">
                      {student.kelasPenempatan || "-"}
                    </td>
                    <td className="border border-border px-2 py-2.5">
                      {student.namaAyah} / {student.namaIbu}
                    </td>
                    <td className="border border-border px-2 py-2.5 text-[10px] text-muted-foreground">
                      {idx + 1}.
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <MadrasahSignatoryBlock
            mode={effectiveMode}
            settings={madrasahSettings}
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
            <span>Cetak Daftar Hadir</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
