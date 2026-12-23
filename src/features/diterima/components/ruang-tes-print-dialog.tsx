"use client";

import * as React from "react";
import { DoorOpen, IdCard, ListChecks, Printer, UserCheck } from "lucide-react";
import type { RuangTesBreakdownItem } from "@/features/diterima/repository";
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

export interface RuangTesPrintDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  students: DiterimaItem[];
  ruangLabel: string;
  ruangBreakdown?: RuangTesBreakdownItem[];
  madrasahSettings?: MadrasahSettingsData;
}

type PrintTabKey =
  | "LABEL_PINTU"
  | "LABEL_MEJA"
  | "DAFTAR_HADIR"
  | "JADWAL_PENGAWAS";

/**
 * Dialog cetak Label Pintu Ruang (daftar siswa & guru PJ), Label Meja Peserta Ujian,
 * Daftar Hadir Per Ruang, dan Rekap Jadwal Pengawas Ruang.
 */
export function RuangTesPrintDialog({
  open,
  onOpenChange,
  students,
  ruangLabel,
  ruangBreakdown = [],
  madrasahSettings = DEFAULT_MADRASAH_SETTINGS,
}: RuangTesPrintDialogProps) {
  const [printTab, setPrintTab] = React.useState<PrintTabKey>("LABEL_PINTU");
  const [signatoryChoice, setSignatoryChoice] =
    React.useState<SignatoryChoiceValue>("GABUNGAN");
  const signatoryMode: SignatoryMode =
    signatoryChoice === "AUTO" ? "GABUNGAN" : signatoryChoice;

  const breakdownMap = React.useMemo(
    () => new Map(ruangBreakdown.map((item) => [item.nama, item])),
    [ruangBreakdown]
  );

  const sortedStudents = React.useMemo(() => {
    return [...students].sort((a, b) => {
      const roomA = a.ruangTesAkademik ?? "ZZZ";
      const roomB = b.ruangTesAkademik ?? "ZZZ";
      const roomCmp = roomA.localeCompare(roomB, "id-ID", { numeric: true });
      if (roomCmp !== 0) return roomCmp;

      const noA = a.noPesertaTes ?? "ZZZ";
      const noB = b.noPesertaTes ?? "ZZZ";
      const noCmp = noA.localeCompare(noB, "id-ID", { numeric: true });
      if (noCmp !== 0) return noCmp;

      return a.namaLengkap.localeCompare(b.namaLengkap, "id-ID");
    });
  }, [students]);

  const roomGroups = React.useMemo(() => {
    const map = new Map<string, DiterimaItem[]>();
    for (const student of sortedStudents) {
      const roomName = student.ruangTesAkademik?.trim() || "Belum Dibagi Ruang";
      const list = map.get(roomName) ?? [];
      list.push(student);
      map.set(roomName, list);
    }
    return Array.from(map.entries());
  }, [sortedStudents]);

  if (students.length === 0 && ruangBreakdown.length === 0) {
    return null;
  }

  const printButtonLabel =
    printTab === "LABEL_PINTU"
      ? "Cetak Label Pintu Ruang"
      : printTab === "LABEL_MEJA"
        ? "Cetak Label Meja Ujian"
        : printTab === "DAFTAR_HADIR"
          ? "Cetak Daftar Hadir"
          : "Cetak Jadwal Pengawas";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader className="print:hidden">
          <DialogTitle>
            Cetak Dokumen Ruang Tes Akademik ({students.length} Peserta •{" "}
            {roomGroups.length} Ruang)
          </DialogTitle>
          <DialogDescription>
            Pilih format cetak: Label Depan Pintu Ruang (daftar siswa &amp;
            guru), Label Nama Meja Ujian peserta, Daftar Hadir Pengawas, atau
            Jadwal Pengawas Ruang.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <Button
            type="button"
            size="sm"
            variant={printTab === "LABEL_PINTU" ? "default" : "outline"}
            onClick={() => setPrintTab("LABEL_PINTU")}
            className="gap-1.5"
          >
            <DoorOpen className="size-4" />
            <span>Label Pintu Ruang ({roomGroups.length})</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant={printTab === "LABEL_MEJA" ? "default" : "outline"}
            onClick={() => setPrintTab("LABEL_MEJA")}
            className="gap-1.5"
          >
            <IdCard className="size-4" />
            <span>Label Meja Ujian ({sortedStudents.length})</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant={printTab === "DAFTAR_HADIR" ? "default" : "outline"}
            onClick={() => setPrintTab("DAFTAR_HADIR")}
            className="gap-1.5"
          >
            <ListChecks className="size-4" />
            <span>Daftar Hadir Pengawas ({roomGroups.length})</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant={printTab === "JADWAL_PENGAWAS" ? "default" : "outline"}
            onClick={() => setPrintTab("JADWAL_PENGAWAS")}
            className="gap-1.5"
          >
            <UserCheck className="size-4" />
            <span>Jadwal Pengawas ({ruangBreakdown.length})</span>
          </Button>
        </div>

        {(printTab === "DAFTAR_HADIR" || printTab === "JADWAL_PENGAWAS") && (
          <MadrasahSignatorySelector
            value={signatoryChoice}
            onChange={setSignatoryChoice}
            settings={madrasahSettings}
          />
        )}

        {/* TAB 1: LABEL DEPAN PINTU RUANG (NAMA SISWA & GURU PENANGGUNG JAWAB) */}
        {printTab === "LABEL_PINTU" && (
          <div className="space-y-6 print:space-y-0">
            {roomGroups.map(([roomName, roomStudents], groupIdx) => {
              const roomInfo = breakdownMap.get(roomName);
              const firstSchedule =
                roomInfo?.jadwalTes ||
                roomStudents.find((item) => item.jadwalTesAkademik)
                  ?.jadwalTesAkademik;
              const maleCount = roomStudents.filter(
                (s) => s.jenisKelamin === "LAKI_LAKI"
              ).length;
              const femaleCount = roomStudents.length - maleCount;
              const assignedPengawas = roomInfo?.pengawas ?? [];
              const numberedParticipants = roomStudents
                .map((s) => s.noPesertaTes)
                .filter((val): val is string => Boolean(val));
              const rangeLabel =
                numberedParticipants.length > 0
                  ? numberedParticipants.length === 1
                    ? numberedParticipants[0]
                    : `${numberedParticipants[0]} s.d. ${
                        numberedParticipants[numberedParticipants.length - 1]
                      }`
                  : "-";
              const denseRows = roomStudents.length > 18;

              return (
                <div
                  key={roomName}
                  className={`space-y-3 rounded-xl border border-border bg-card p-6 text-xs text-foreground print:rounded-none print:border-0 print:p-0 ${
                    groupIdx < roomGroups.length - 1
                      ? "print:break-after-page"
                      : ""
                  }`}
                >
                  <MadrasahKopSurat
                    variant="compact"
                    settings={madrasahSettings}
                    subtitle={`Tahun Ajaran ${madrasahSettings.tahunAjaranAktif}`}
                  />

                  {/* Banner Judul Ruang Besar untuk Depan Pintu (Di bawah garis di tengah) */}
                  <div className="text-center">
                    <p className="text-[11px] font-bold tracking-wider text-primary uppercase">
                      TES AKADEMIK SPMB • PAPAN NAMA PINTU RUANG UJIAN
                    </p>
                  </div>

                  <div className="flex flex-col gap-2 rounded-xl border-2 border-primary/40 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h3 className="text-2xl font-extrabold tracking-tight text-foreground uppercase">
                        {roomName}
                      </h3>
                      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                        {roomInfo?.lokasiRuang && (
                          <span>Lokasi: {roomInfo.lokasiRuang}</span>
                        )}
                        {firstSchedule && <span>Jadwal: {firstSchedule}</span>}
                      </div>
                    </div>

                    <div className="rounded-lg border border-primary/30 bg-card px-3.5 py-2 text-left sm:text-right">
                      <p className="text-[10px] font-medium text-muted-foreground uppercase">
                        Nomor Peserta
                      </p>
                      <p className="font-mono text-base font-extrabold text-primary">
                        {rangeLabel}
                      </p>
                      <p className="text-[11px] font-semibold text-foreground">
                        {roomStudents.length} Peserta ({maleCount}L /{" "}
                        {femaleCount}P)
                      </p>
                    </div>
                  </div>

                  {/* Kotak Guru Penanggung Jawab / Pengawas Ruang */}
                  <div className="rounded-lg border border-border bg-muted/30 px-4 py-2.5">
                    <p className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                      Guru Penanggung Jawab / Pengawas Ruang
                    </p>
                    {assignedPengawas.length === 0 ? (
                      <p className="mt-1 text-xs italic text-muted-foreground">
                        Belum ditetapkan di menu Guru Penanggung Jawab Ruang.
                      </p>
                    ) : (
                      <div className="mt-1 flex flex-wrap gap-2">
                        {assignedPengawas.map((pj) => (
                          <div
                            key={pj.id}
                            className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-2.5 py-1 text-xs"
                          >
                            <span className="font-bold text-foreground">
                              {pj.namaLengkap}
                            </span>
                            <Badge variant="secondary" className="text-[10px]">
                              {pj.peran}
                            </Badge>
                            {pj.nip && (
                              <span className="text-[10px] text-muted-foreground">
                                NIP. {pj.nip}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Tabel Daftar Siswa Peserta di Ruang */}
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse border border-border text-xs">
                      <thead>
                        <tr className="bg-muted/50 text-left">
                          <th className="w-9 border border-border px-2 py-1.5 text-center font-semibold">
                            No
                          </th>
                          <th className="w-28 border border-border px-2 py-1.5 font-semibold">
                            No. Peserta
                          </th>
                          <th className="border border-border px-2 py-1.5 font-semibold">
                            Nama Lengkap Peserta
                          </th>
                          <th className="w-10 border border-border px-2 py-1.5 text-center font-semibold">
                            L/P
                          </th>
                          <th className="border border-border px-2 py-1.5 font-semibold">
                            Asal TK / RA
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {roomStudents.map((student, idx) => (
                          <tr key={student.id}>
                            <td
                              className={`border border-border px-2 text-center ${
                                denseRows ? "py-1 text-[11px]" : "py-1.5"
                              }`}
                            >
                              {idx + 1}
                            </td>
                            <td
                              className={`border border-border px-2 font-mono font-bold text-primary ${
                                denseRows ? "py-1 text-[11px]" : "py-1.5"
                              }`}
                            >
                              {student.noPesertaTes || student.nomorPendaftaran}
                            </td>
                            <td
                              className={`border border-border px-2 font-semibold ${
                                denseRows ? "py-1 text-[11px]" : "py-1.5"
                              }`}
                            >
                              {student.namaLengkap}
                            </td>
                            <td
                              className={`border border-border px-2 text-center font-semibold ${
                                denseRows ? "py-1 text-[11px]" : "py-1.5"
                              }`}
                            >
                              {student.jenisKelamin === "LAKI_LAKI" ? "L" : "P"}
                            </td>
                            <td
                              className={`border border-border px-2 text-muted-foreground ${
                                denseRows ? "py-1 text-[10px]" : "py-1.5 text-[11px]"
                              }`}
                            >
                              {student.asalSekolah || "-"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex flex-col justify-between gap-1 border-t border-border pt-2 text-[11px] text-muted-foreground sm:flex-row">
                    <span>
                      Mohon peserta menempati meja duduk sesuai{" "}
                      <strong className="text-foreground">Nomor Peserta</strong>{" "}
                      masing-masing.
                    </span>
                    <span className="font-semibold text-foreground">
                      Panitia SPMB {madrasahSettings.namaMadrasah}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 2: LABEL NAMA MEJA PESERTA DUDUK SEPERTI UJIAN */}
        {printTab === "LABEL_MEJA" && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 print:grid-cols-2">
            {sortedStudents.map((student) => {
              const roomInfo = student.ruangTesAkademik
                ? breakdownMap.get(student.ruangTesAkademik)
                : undefined;
              const pengawasText =
                roomInfo && roomInfo.pengawas.length > 0
                  ? roomInfo.pengawas.map((p) => p.namaLengkap).join(", ")
                  : null;
              return (
                <div
                  key={student.id}
                  className="break-inside-avoid rounded-xl border-2 border-dashed border-primary/50 bg-card p-3.5 text-xs text-foreground"
                >
                  <div className="flex items-center justify-between border-b border-border pb-2">
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold tracking-wider text-primary uppercase">
                        NOMOR MEJA PESERTA UJIAN
                      </p>
                      <p className="truncate text-[10px] text-muted-foreground">
                        {madrasahSettings.namaMadrasah} • T.A.{" "}
                        {madrasahSettings.tahunAjaranAktif}
                      </p>
                    </div>
                    <Badge variant="default" className="shrink-0 font-bold">
                      {student.ruangTesAkademik || "BELUM RUANG"}
                    </Badge>
                  </div>

                  {/* Area Utama: Nomor Peserta Besar & Nama Siswa */}
                  <div className="my-2.5 flex items-center gap-3 rounded-lg border border-primary/25 bg-primary/5 px-3 py-2.5">
                    <div className="shrink-0 border-r border-primary/25 pr-3 text-center">
                      <p className="text-[9px] font-semibold text-muted-foreground uppercase">
                        No. Meja
                      </p>
                      <p className="font-mono text-xl font-extrabold tracking-wide text-primary">
                        {student.noPesertaTes || "-"}
                      </p>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[9px] font-semibold text-muted-foreground uppercase">
                        Nama Peserta
                      </p>
                      <p className="truncate text-sm font-extrabold text-foreground uppercase">
                        {student.namaLengkap}
                      </p>
                      <p className="truncate text-[10px] text-muted-foreground">
                        {student.nomorPendaftaran} •{" "}
                        {student.jenisKelamin === "LAKI_LAKI"
                          ? "Laki-laki"
                          : "Perempuan"}{" "}
                        • {student.asalSekolah || "-"}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-0.5 text-[10px] text-muted-foreground">
                    <p className="truncate">
                      <span className="font-semibold text-foreground">
                        Jadwal:
                      </span>{" "}
                      {student.jadwalTesAkademik || roomInfo?.jadwalTes || "-"}
                    </p>
                    {roomInfo?.lokasiRuang && (
                      <p className="truncate">
                        <span className="font-semibold text-foreground">
                          Lokasi:
                        </span>{" "}
                        {roomInfo.lokasiRuang}
                      </p>
                    )}
                    {pengawasText && (
                      <p className="truncate">
                        <span className="font-semibold text-foreground">
                          Pengawas Ruang:
                        </span>{" "}
                        {pengawasText}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 3: DAFTAR HADIR PENGAWAS PER RUANG */}
        {printTab === "DAFTAR_HADIR" && (
          <div className="space-y-6 print:space-y-0">
            {roomGroups.map(([roomName, roomStudents], groupIdx) => {
              const roomInfo = breakdownMap.get(roomName);
              const firstSchedule =
                roomInfo?.jadwalTes ||
                roomStudents.find((item) => item.jadwalTesAkademik)
                  ?.jadwalTesAkademik;
              const maleCount = roomStudents.filter(
                (s) => s.jenisKelamin === "LAKI_LAKI"
              ).length;
              const femaleCount = roomStudents.length - maleCount;
              const assignedPengawas = roomInfo?.pengawas ?? [];
              const primaryPengawas = assignedPengawas[0];

              return (
                <div
                  key={roomName}
                  className={`space-y-4 rounded-xl border border-border bg-card p-6 text-xs text-foreground print:rounded-none print:border-0 print:p-0 ${
                    groupIdx < roomGroups.length - 1
                      ? "print:break-after-page"
                      : ""
                  }`}
                >
                  <MadrasahKopSurat
                    variant="compact"
                    settings={madrasahSettings}
                    subtitle={`Tahun Ajaran ${madrasahSettings.tahunAjaranAktif}`}
                  />

                  {/* Judul Dokumen di bawah garis Kop, rata tengah */}
                  <div className="space-y-1 text-center">
                    <h3 className="text-sm font-extrabold tracking-wide text-foreground uppercase underline underline-offset-4 sm:text-base">
                      DAFTAR HADIR TES AKADEMIK
                    </h3>
                    <p className="text-xs font-bold text-primary">
                      {roomName} ({roomStudents.length} Peserta: {maleCount}L /{" "}
                      {femaleCount}P)
                    </p>
                    {(roomInfo?.lokasiRuang ||
                      firstSchedule ||
                      assignedPengawas.length > 0 ||
                      (roomGroups.length === 1 && ruangLabel)) && (
                      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                        {roomInfo?.lokasiRuang && (
                          <span>Lokasi: {roomInfo.lokasiRuang}</span>
                        )}
                        {firstSchedule && <span>Jadwal: {firstSchedule}</span>}
                        {assignedPengawas.length > 0 && (
                          <span className="font-medium text-foreground">
                            PJ:{" "}
                            {assignedPengawas
                              .map((p) => p.namaLengkap)
                              .join(", ")}
                          </span>
                        )}
                        {roomGroups.length === 1 && ruangLabel && (
                          <span>Filter: {ruangLabel}</span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse border border-border text-xs">
                      <thead>
                        <tr className="bg-muted/50 text-left">
                          <th className="w-9 border border-border px-2 py-2 text-center font-semibold">
                            No
                          </th>
                          <th className="border border-border px-2 py-2 font-semibold">
                            No. Peserta
                          </th>
                          <th className="border border-border px-2 py-2 font-semibold">
                            No. Pendaftaran
                          </th>
                          <th className="border border-border px-2 py-2 font-semibold">
                            Nama Lengkap Murid
                          </th>
                          <th className="w-10 border border-border px-2 py-2 text-center font-semibold">
                            L/P
                          </th>
                          <th className="border border-border px-2 py-2 font-semibold">
                            Asal TK / RA
                          </th>
                          <th className="w-32 border border-border px-2 py-2 text-center font-semibold">
                            Paraf Peserta
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {roomStudents.map((student, idx) => (
                          <tr key={student.id}>
                            <td className="border border-border px-2 py-2 text-center">
                              {idx + 1}
                            </td>
                            <td className="border border-border px-2 py-2 font-mono font-semibold text-primary">
                              {student.noPesertaTes || "-"}
                            </td>
                            <td className="border border-border px-2 py-2 font-mono text-[11px]">
                              {student.nomorPendaftaran}
                            </td>
                            <td className="border border-border px-2 py-2 font-semibold">
                              {student.namaLengkap}
                            </td>
                            <td className="border border-border px-2 py-2 text-center font-semibold">
                              {student.jenisKelamin === "LAKI_LAKI" ? "L" : "P"}
                            </td>
                            <td className="border border-border px-2 py-2 text-[11px] text-muted-foreground">
                              {student.asalSekolah || "-"}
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
                      roleLine: primaryPengawas
                        ? `${primaryPengawas.peran} (${roomName})`
                        : `Pengawas ${roomName}`,
                      name: primaryPengawas
                        ? primaryPengawas.namaLengkap
                        : "(........................................)",
                      nip: primaryPengawas?.nip,
                      extraLine:
                        assignedPengawas.length > 1
                          ? `Pendamping: ${assignedPengawas
                              .slice(1)
                              .map((p) => p.namaLengkap)
                              .join(", ")}`
                          : null,
                    }}
                  />
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 4: REKAP JADWAL PENGAWAS RUANG */}
        {printTab === "JADWAL_PENGAWAS" && (
          <div className="space-y-4 rounded-xl border border-border bg-card p-6 text-xs text-foreground print:rounded-none print:border-0 print:p-0">
            <MadrasahKopSurat
              variant="compact"
              settings={madrasahSettings}
              subtitle={`Tahun Ajaran ${madrasahSettings.tahunAjaranAktif}`}
            />

            <div className="space-y-0.5 text-center">
              <h3 className="text-sm font-extrabold tracking-wide text-foreground uppercase underline underline-offset-4 sm:text-base">
                JADWAL PENGAWAS RUANG TES AKADEMIK
              </h3>
              <p className="text-xs font-semibold text-primary">
                Total {ruangBreakdown.length} Ruang Ujian
              </p>
            </div>

            {ruangBreakdown.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-6 text-center text-muted-foreground">
                Belum ada ruang tes akademik yang terbentuk.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse border border-border text-xs">
                  <thead>
                    <tr className="bg-muted/50 text-left">
                      <th className="w-9 border border-border px-2 py-2 text-center font-semibold">
                        No
                      </th>
                      <th className="border border-border px-2 py-2 font-semibold">
                        Ruang &amp; Lokasi
                      </th>
                      <th className="border border-border px-2 py-2 text-center font-semibold">
                        Peserta (L/P)
                      </th>
                      <th className="border border-border px-2 py-2 font-semibold">
                        Jadwal / Sesi
                      </th>
                      <th className="border border-border px-2 py-2 font-semibold">
                        Guru Penanggung Jawab / Pengawas
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {ruangBreakdown.map((room, idx) => (
                      <tr key={room.nama}>
                        <td className="border border-border px-2 py-2.5 text-center">
                          {idx + 1}
                        </td>
                        <td className="border border-border px-2 py-2.5">
                          <div className="font-bold text-primary">
                            {room.nama}
                          </div>
                          {room.lokasiRuang && (
                            <div className="text-[11px] text-muted-foreground">
                              {room.lokasiRuang}
                            </div>
                          )}
                        </td>
                        <td className="border border-border px-2 py-2.5 text-center font-semibold">
                          {room.total} ({room.lakiLaki}L/{room.perempuan}P)
                        </td>
                        <td className="border border-border px-2 py-2.5 text-[11px]">
                          {room.jadwalTes || "-"}
                        </td>
                        <td className="border border-border px-2 py-2.5">
                          {room.pengawas.length === 0 ? (
                            <span className="italic text-muted-foreground">
                              Belum ditetapkan
                            </span>
                          ) : (
                            <ul className="space-y-1">
                              {room.pengawas.map((pj) => (
                                <li key={pj.id}>
                                  <span className="font-semibold">
                                    {pj.namaLengkap}
                                  </span>{" "}
                                  <span className="text-[11px] text-muted-foreground">
                                    ({pj.peran}
                                    {pj.noHpWa ? ` • ${pj.noHpWa}` : ""})
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <MadrasahSignatoryBlock
              mode={signatoryMode}
              settings={madrasahSettings}
            />
          </div>
        )}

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
            <span>{printButtonLabel}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
