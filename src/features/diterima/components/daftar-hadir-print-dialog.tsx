"use client";

import * as React from "react";
import { GraduationCap, Printer } from "lucide-react";
import type { DiterimaItem } from "@/features/diterima/service";
import {
  DEFAULT_MADRASAH_SETTINGS,
  type MadrasahSettingsData,
} from "@/features/pengaturan/service";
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
}: DaftarHadirPrintDialogProps) {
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

        <div className="space-y-4 rounded-xl border border-border bg-card p-6 text-xs text-foreground print:rounded-none print:border-0 print:p-0">
          {/* Kop */}
          <div className="flex items-center justify-between gap-4 border-b-2 border-primary pb-3">
            <div className="flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <GraduationCap className="size-5" />
              </div>
              <div>
                <h2 className="text-base font-bold tracking-tight uppercase">
                  {madrasahSettings.namaMadrasah}
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  {madrasahSettings.alamatMadrasah} • TA{" "}
                  {madrasahSettings.tahunAjaranAktif}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="font-bold text-primary uppercase">
                DAFTAR HADIR MURID BARU
              </p>
              <p className="text-[11px] text-muted-foreground">
                Rombel / Filter: {kelasLabel}
              </p>
            </div>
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

          <div className="flex justify-end pt-4 text-xs">
            <div className="text-center">
              <p className="text-muted-foreground">
                Mengetahui, Kepala Madrasah
              </p>
              <div className="h-14" />
              <p className="font-bold underline underline-offset-4">
                {madrasahSettings.namaKepalaMadrasah}
              </p>
              {madrasahSettings.nipKepalaMadrasah !== "-" && (
                <p className="text-[11px] text-muted-foreground">
                  NIP. {madrasahSettings.nipKepalaMadrasah}
                </p>
              )}
            </div>
          </div>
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
