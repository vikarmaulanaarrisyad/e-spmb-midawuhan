import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  Building2,
  CalendarRange,
  ClipboardCheck,
  Clock,
  DoorOpen,
  FileCheck2,
  FileSpreadsheet,
  Shirt,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import type {
  JenisKelamin,
  StatusPendaftaran,
} from "@/generated/prisma/client";
import type { DashboardStatsData } from "@/features/verifikasi/service";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface DashboardOverviewProps {
  stats: DashboardStatsData | null;
  userName: string;
  roleLabel: string;
  canViewAll: boolean;
  permissions: {
    canGelombang: boolean;
    canReadPendaftar: boolean;
    canWritePendaftar: boolean;
    canVerify: boolean;
    canExport: boolean;
    canGuru: boolean;
    canRole: boolean;
  };
}

const STATUS_LABELS: Record<StatusPendaftaran, string> = {
  DRAFT: "Draft",
  MENUNGGU_VERIFIKASI: "Menunggu Verifikasi",
  PERLU_PERBAIKAN: "Perlu Perbaikan",
  TERVERIFIKASI: "Terverifikasi",
  DITERIMA: "Diterima",
  DITOLAK: "Ditolak",
};

function formatDateTimeShort(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatPercent(part: number, total: number): number {
  if (total <= 0) {
    return 0;
  }
  return Math.round((part / total) * 100);
}

function GenderBadge({ gender }: { gender: JenisKelamin }) {
  const isMale = gender === "LAKI_LAKI";
  return (
    <span
      className={cn(
        "inline-flex size-5 items-center justify-center rounded-md text-[10px] font-bold",
        isMale
          ? "bg-primary/15 text-primary"
          : "bg-accent/15 text-accent"
      )}
      title={isMale ? "Laki-laki" : "Perempuan"}
    >
      {isMale ? "L" : "P"}
    </span>
  );
}

function GenderDonutChart({
  lakiLaki,
  perempuan,
  total,
}: {
  lakiLaki: number;
  perempuan: number;
  total: number;
}) {
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const maleRatio = total > 0 ? lakiLaki / total : 0;
  const femaleRatio = total > 0 ? perempuan / total : 0;
  const maleArc = maleRatio * circumference;
  const femaleArc = femaleRatio * circumference;

  return (
    <div className="relative flex size-32 shrink-0 items-center justify-center">
      <svg
        viewBox="0 0 120 120"
        className="size-32 -rotate-90"
        role="img"
        aria-label={`Diagram proporsi pendaftar Laki-laki ${lakiLaki} dan Perempuan ${perempuan}`}
      >
        {/* Track */}
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="14"
          className="text-muted"
        />
        {/* Segmen Perempuan (Accent Amber) */}
        {femaleArc > 0 && (
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="14"
            strokeDasharray={`${femaleArc} ${circumference}`}
            strokeDashoffset={-maleArc}
            strokeLinecap="butt"
            className="text-accent transition-all duration-500"
          />
        )}
        {/* Segmen Laki-laki (Primary Emerald) */}
        {maleArc > 0 && (
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="14"
            strokeDasharray={`${maleArc} ${circumference}`}
            strokeDashoffset={0}
            strokeLinecap="butt"
            className="text-primary transition-all duration-500"
          />
        )}
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-xl font-extrabold tracking-tight text-foreground">
          {total}
        </span>
        <span className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
          Pendaftar
        </span>
      </div>
    </div>
  );
}

/**
 * Dashboard Panitia & Admin modern dengan rincian pendaftar Laki-laki (L) & Perempuan (P),
 * visualisasi corong alur SPMB, kuota gelombang, kesiapan daftar ulang, dan kontribusi guru.
 */
export function DashboardOverview({
  stats,
  userName,
  roleLabel,
  canViewAll,
  permissions,
}: DashboardOverviewProps) {
  const activeWave = stats?.waves.find((w) => w.isActive) ?? stats?.waves[0];

  const malePercent = stats
    ? formatPercent(stats.lakiLaki, stats.totalPendaftar)
    : 0;
  const femalePercent = stats
    ? formatPercent(stats.perempuan, stats.totalPendaftar)
    : 0;

  return (
    <div className="space-y-6">
      {/* Hero Banner Selamat Datang & Ringkasan L/P */}
      <div className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/10 via-card to-accent/10 p-5 shadow-xs sm:p-6">
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="gap-1 bg-primary text-primary-foreground">
                <Sparkles className="size-3" />
                <span>{roleLabel}</span>
              </Badge>
              {activeWave && (
                <Badge
                  variant="outline"
                  className="border-primary/25 bg-card/80 text-xs font-medium text-foreground"
                >
                  {activeWave.nama} ({activeWave.tahunAjaran}) •{" "}
                  {activeWave.isActive ? "Aktif" : "Nonaktif"}
                </Badge>
              )}
              {!canViewAll && (
                <Badge
                  variant="secondary"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Data Tanggung Jawab Anda
                </Badge>
              )}
            </div>

            <div>
              <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                Ahlan wa Sahlan, {userName}
              </h2>
              <p className="mt-0.5 max-w-2xl text-xs text-muted-foreground sm:text-sm">
                {canViewAll
                  ? "Pantau perkembangan penerimaan murid baru, komposisi putra-putri (L/P), verifikasi berkas, serta penempatan rombel secara real-time."
                  : "Kelola inputan data EMIS murid baru tanggung jawab Anda, ajukan ke Tim Verifikator, dan pantau progres kelulusan."}
              </p>
            </div>

            {/* Quick Action Pills */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {permissions.canWritePendaftar && (
                <Button size="sm" asChild className="gap-1.5 shadow-xs">
                  <Link href="/admin/pendaftar/tambah">
                    <UserPlus className="size-4" />
                    <span>Input Murid (EMIS)</span>
                  </Link>
                </Button>
              )}
              {permissions.canVerify && (
                <Button
                  size="sm"
                  variant={permissions.canWritePendaftar ? "outline" : "default"}
                  asChild
                  className={cn(
                    "gap-1.5",
                    permissions.canWritePendaftar && "bg-card"
                  )}
                >
                  <Link href="/admin/verifikasi">
                    <FileCheck2 className="size-4" />
                    <span>Verifikasi Berkas</span>
                  </Link>
                </Button>
              )}
              {permissions.canReadPendaftar && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    asChild
                    className="gap-1.5 bg-card"
                  >
                    <Link href="/admin/diterima">
                      <Award className="size-4 text-primary" />
                      <span>Murid Diterima</span>
                    </Link>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    asChild
                    className="gap-1.5 bg-card"
                  >
                    <Link href="/admin/perlengkapan">
                      <Shirt className="size-4 text-primary" />
                      <span>Perlengkapan</span>
                    </Link>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    asChild
                    className="gap-1.5 bg-card"
                  >
                    <Link href="/admin/ruang-tes">
                      <DoorOpen className="size-4 text-primary" />
                      <span>Ruang Tes</span>
                    </Link>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    asChild
                    className="gap-1.5 bg-card"
                  >
                    <Link href="/admin/penempatan">
                      <Building2 className="size-4 text-primary" />
                      <span>Penempatan MI 01/02</span>
                    </Link>
                  </Button>
                </>
              )}
              {permissions.canExport && (
                <Button
                  variant="outline"
                  size="sm"
                  asChild
                  className="gap-1.5 bg-card"
                >
                  <a href="/api/export/excel">
                    <FileSpreadsheet className="size-4 text-primary" />
                    <span>Export EMIS/RDM</span>
                  </a>
                </Button>
              )}
              {permissions.canGuru && (
                <Button variant="outline" size="sm" asChild className="bg-card">
                  <Link href="/admin/guru">Master Guru</Link>
                </Button>
              )}
              {permissions.canRole && (
                <Button variant="outline" size="sm" asChild className="bg-card">
                  <Link href="/admin/pengaturan">Role &amp; Akun</Link>
                </Button>
              )}
            </div>
          </div>

          {/* Mini Panel Ringkas L vs P di Banner */}
          {stats && (
            <div className="flex shrink-0 flex-wrap items-center gap-3 rounded-xl border border-border/80 bg-card/90 p-3.5 shadow-2xs backdrop-blur-xs sm:flex-nowrap">
              <div className="px-2 text-center">
                <p className="text-[11px] font-medium text-muted-foreground">
                  Total Pendaftar
                </p>
                <p className="text-2xl font-extrabold text-foreground">
                  {stats.totalPendaftar}
                </p>
              </div>
              <div className="h-9 w-px bg-border" />
              <div className="flex items-center gap-2.5 px-1">
                <div className="rounded-lg border border-primary/25 bg-primary/10 px-3 py-1.5 text-center">
                  <p className="text-[10px] font-semibold text-primary uppercase">
                    Putra (L)
                  </p>
                  <p className="text-lg font-bold text-primary">
                    {stats.lakiLaki}
                  </p>
                </div>
                <div className="rounded-lg border border-accent/25 bg-accent/10 px-3 py-1.5 text-center">
                  <p className="text-[10px] font-semibold text-accent uppercase">
                    Putri (P)
                  </p>
                  <p className="text-lg font-bold text-accent">
                    {stats.perempuan}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {!stats ? (
        <Card className="border-border bg-card shadow-xs">
          <CardHeader>
            <CardTitle className="text-base">
              Selamat Datang, {userName}
            </CardTitle>
            <CardDescription className="text-xs">
              Role Anda ({roleLabel}) tidak memiliki izin untuk melihat
              statistik ringkas Dashboard. Silakan gunakan menu navigasi yang
              tersedia sesuai tugas kepanitiaan Anda.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <>
          {/* 6 KPI Bento Cards (Simetris di mobile, tablet, & desktop) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {/* Card 1: Total Pendaftar */}
            <Card className="border-border bg-card shadow-xs transition-shadow hover:shadow-md">
              <CardContent className="flex items-start justify-between gap-3 pt-5">
                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">
                    Total Pendaftar
                  </p>
                  <p className="text-3xl font-extrabold tracking-tight text-foreground">
                    {stats.totalPendaftar}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px]">
                    <Badge
                      variant="secondary"
                      className="bg-primary/10 px-1.5 py-0 text-[10px] font-semibold text-primary"
                    >
                      L: {stats.lakiLaki}
                    </Badge>
                    <Badge
                      variant="secondary"
                      className="bg-accent/15 px-1.5 py-0 text-[10px] font-semibold text-accent"
                    >
                      P: {stats.perempuan}
                    </Badge>
                    {stats.draft > 0 && (
                      <span className="text-muted-foreground">
                        • {stats.draft} draft
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Users className="size-5" />
                </div>
              </CardContent>
            </Card>

            {/* Card 2: Pendaftar Laki-laki (L) */}
            <Card className="border-border bg-card shadow-xs transition-shadow hover:shadow-md">
              <CardContent className="flex items-start justify-between gap-3 pt-5">
                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">
                    Calon Murid Laki-laki (L)
                  </p>
                  <div className="flex items-baseline gap-2">
                    <p className="text-3xl font-extrabold tracking-tight text-primary">
                      {stats.lakiLaki}
                    </p>
                    <span className="text-xs font-semibold text-muted-foreground">
                      ({malePercent}%)
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    <span className="font-semibold text-foreground">
                      {stats.diterimaLakiLaki}
                    </span>{" "}
                    murid putra sudah diterima
                  </p>
                </div>
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-base font-extrabold text-primary">
                  L
                </div>
              </CardContent>
            </Card>

            {/* Card 3: Pendaftar Perempuan (P) */}
            <Card className="border-border bg-card shadow-xs transition-shadow hover:shadow-md">
              <CardContent className="flex items-start justify-between gap-3 pt-5">
                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">
                    Calon Murid Perempuan (P)
                  </p>
                  <div className="flex items-baseline gap-2">
                    <p className="text-3xl font-extrabold tracking-tight text-accent">
                      {stats.perempuan}
                    </p>
                    <span className="text-xs font-semibold text-muted-foreground">
                      ({femalePercent}%)
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    <span className="font-semibold text-foreground">
                      {stats.diterimaPerempuan}
                    </span>{" "}
                    murid putri sudah diterima
                  </p>
                </div>
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-base font-extrabold text-accent">
                  P
                </div>
              </CardContent>
            </Card>

            {/* Card 4: Menunggu Verifikasi & Perbaikan */}
            <Card className="border-border bg-card shadow-xs transition-shadow hover:shadow-md">
              <CardContent className="flex items-start justify-between gap-3 pt-5">
                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">
                    Menunggu Verifikasi
                  </p>
                  <p className="text-3xl font-extrabold tracking-tight text-foreground">
                    {stats.menungguVerifikasi}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {stats.perluPerbaikan > 0 ? (
                      <span className="font-semibold text-accent">
                        +{stats.perluPerbaikan} perlu perbaikan guru
                      </span>
                    ) : (
                      "Antrean pemeriksaan berkas"
                    )}
                  </p>
                </div>
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
                  <Clock className="size-5" />
                </div>
              </CardContent>
            </Card>

            {/* Card 5: Terverifikasi (Valid) */}
            <Card className="border-border bg-card shadow-xs transition-shadow hover:shadow-md">
              <CardContent className="flex items-start justify-between gap-3 pt-5">
                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">
                    Terverifikasi (Valid)
                  </p>
                  <p className="text-3xl font-extrabold tracking-tight text-foreground">
                    {stats.terverifikasi}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Berkas lengkap, siap diterima
                  </p>
                </div>
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <FileCheck2 className="size-5" />
                </div>
              </CardContent>
            </Card>

            {/* Card 6: Siswa Diterima & Sisa Kuota */}
            <Card className="border-border bg-card shadow-xs transition-shadow hover:shadow-md">
              <CardContent className="flex items-start justify-between gap-3 pt-5">
                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">
                    Diterima &amp; Sisa Kuota
                  </p>
                  <div className="flex items-baseline gap-2">
                    <p className="text-3xl font-extrabold tracking-tight text-primary">
                      {stats.diterima}
                    </p>
                    <span className="text-xs text-muted-foreground">
                      • Sisa {stats.totalSisaKuotaAktif}/{stats.totalKuotaAktif}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    <span className="font-semibold text-foreground">
                      {stats.sudahDaftarUlang}
                    </span>{" "}
                    sudah daftar ulang •{" "}
                    <span className="font-semibold text-foreground">
                      {stats.sudahKelas}
                    </span>{" "}
                    dapat kelas
                  </p>
                </div>
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <UserCheck className="size-5" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Analytics Row: Komposisi Gender L/P & Tahapan SPMB + Kuota & Daftar Ulang */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Komposisi L/P & Corong Tahapan SPMB */}
            <Card className="border-border bg-card shadow-xs">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">
                  Komposisi Laki-laki (L) &amp; Perempuan (P)
                </CardTitle>
                <CardDescription className="text-xs">
                  Perbandingan jumlah pendaftar putra dan putri beserta tahapan
                  verifikasi SPMB.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="flex flex-col items-center gap-5 rounded-xl border border-border bg-muted/20 p-4 sm:flex-row">
                  <GenderDonutChart
                    lakiLaki={stats.lakiLaki}
                    perempuan={stats.perempuan}
                    total={stats.totalPendaftar}
                  />

                  <div className="grid w-full flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-primary/25 bg-card p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-primary">
                          Laki-laki (L)
                        </span>
                        <Badge
                          variant="secondary"
                          className="bg-primary/10 text-[10px] text-primary"
                        >
                          {malePercent}%
                        </Badge>
                      </div>
                      <p className="mt-1 text-2xl font-extrabold text-foreground">
                        {stats.lakiLaki}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Diterima: {stats.diterimaLakiLaki} murid
                      </p>
                    </div>

                    <div className="rounded-xl border border-accent/25 bg-card p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-accent">
                          Perempuan (P)
                        </span>
                        <Badge
                          variant="secondary"
                          className="bg-accent/15 text-[10px] text-accent"
                        >
                          {femalePercent}%
                        </Badge>
                      </div>
                      <p className="mt-1 text-2xl font-extrabold text-foreground">
                        {stats.perempuan}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Diterima: {stats.diterimaPerempuan} murid
                      </p>
                    </div>
                  </div>
                </div>

                {/* Funnel Tahapan Status SPMB */}
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-foreground">
                    Distribusi Tahapan Pendaftaran
                  </p>
                  {(
                    [
                      {
                        label: "Draft Inputan Guru",
                        count: stats.draft,
                        barClass: "bg-muted-foreground/50",
                      },
                      {
                        label: "Menunggu Verifikasi",
                        count: stats.menungguVerifikasi,
                        barClass: "bg-accent",
                      },
                      {
                        label: "Dikembalikan (Perlu Perbaikan)",
                        count: stats.perluPerbaikan,
                        barClass: "bg-accent/70",
                      },
                      {
                        label: "Valid (Terverifikasi)",
                        count: stats.terverifikasi,
                        barClass: "bg-primary/70",
                      },
                      {
                        label: "Diterima",
                        count: stats.diterima,
                        barClass: "bg-primary",
                      },
                      {
                        label: "Ditolak",
                        count: stats.ditolak,
                        barClass: "bg-destructive",
                      },
                    ] as const
                  ).map((stage) => {
                    const pct = formatPercent(
                      stage.count,
                      stats.totalPendaftar
                    );
                    return (
                      <div key={stage.label} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">
                            {stage.label}
                          </span>
                          <span className="font-semibold text-foreground">
                            {stage.count}{" "}
                            <span className="font-normal text-muted-foreground">
                              ({pct}%)
                            </span>
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className={cn(
                              "h-full rounded-full transition-all",
                              stage.barClass
                            )}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Kuota per Gelombang & Kesiapan Pasca-Diterima */}
            <Card className="border-border bg-card shadow-xs">
              <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
                <div>
                  <CardTitle className="text-base">
                    Kuota Gelombang &amp; Pasca-Diterima
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Keterisian kuota per gelombang serta progres daftar ulang
                    dan penempatan rombel.
                  </CardDescription>
                </div>
                {permissions.canGelombang && (
                  <Button variant="ghost" size="sm" asChild>
                    <Link href="/admin/gelombang">
                      <span>Kelola</span>
                      <ArrowRight className="size-3.5" />
                    </Link>
                  </Button>
                )}
              </CardHeader>
              <CardContent className="space-y-5">
                {stats.waves.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                    Belum ada gelombang pendaftaran.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {stats.waves.map((wave) => {
                      const pct =
                        wave.kuota > 0
                          ? Math.min(
                              100,
                              Math.round((wave.terisiKuota / wave.kuota) * 100)
                            )
                          : 0;
                      const isFull = wave.sisaKuota === 0;

                      return (
                        <div
                          key={wave.id}
                          className="space-y-2 rounded-xl border border-border bg-background/60 p-3.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <CalendarRange className="size-4 text-primary" />
                              <span className="text-sm font-semibold text-foreground">
                                {wave.nama}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                ({wave.tahunAjaran})
                              </span>
                            </div>
                            <Badge
                              variant={wave.isActive ? "default" : "secondary"}
                            >
                              {wave.isActive ? "Aktif" : "Nonaktif"}
                            </Badge>
                          </div>

                          <div className="flex items-center justify-between text-xs">
                            <span className="text-muted-foreground">
                              Terisi{" "}
                              <span className="font-semibold text-foreground">
                                {wave.terisiKuota}
                              </span>{" "}
                              dari {wave.kuota} murid ({pct}%)
                            </span>
                            <span
                              className={cn(
                                "font-semibold",
                                isFull ? "text-destructive" : "text-primary"
                              )}
                            >
                              Sisa {wave.sisaKuota}
                            </span>
                          </div>

                          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className={cn(
                                "h-full rounded-full transition-all",
                                isFull
                                  ? "bg-destructive"
                                  : pct >= 80
                                    ? "bg-accent"
                                    : "bg-primary"
                              )}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Ringkasan Pasca-Diterima */}
                <div className="rounded-xl border border-primary/25 bg-primary/5 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ClipboardCheck className="size-4 text-primary" />
                      <span className="text-xs font-bold text-primary uppercase">
                        Progres Daftar Ulang &amp; Rombel
                      </span>
                    </div>
                    {permissions.canReadPendaftar && (
                      <div className="flex flex-wrap items-center gap-3">
                        <Link
                          href="/admin/diterima"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        >
                          <span>Daftar Ulang</span>
                          <ArrowRight className="size-3" />
                        </Link>
                        <Link
                          href="/admin/perlengkapan"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        >
                          <span>Perlengkapan</span>
                          <ArrowRight className="size-3" />
                        </Link>
                        <Link
                          href="/admin/ruang-tes"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        >
                          <span>Ruang Tes</span>
                          <ArrowRight className="size-3" />
                        </Link>
                        <Link
                          href="/admin/penempatan"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        >
                          <span>Penempatan MI 01/02</span>
                          <ArrowRight className="size-3" />
                        </Link>
                      </div>
                    )}
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg border border-border bg-card p-2.5">
                      <p className="text-[11px] text-muted-foreground">
                        Diterima
                      </p>
                      <p className="text-lg font-bold text-foreground">
                        {stats.diterima}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-card p-2.5">
                      <p className="text-[11px] text-muted-foreground">
                        Daftar Ulang
                      </p>
                      <p className="text-lg font-bold text-primary">
                        {stats.sudahDaftarUlang}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-card p-2.5">
                      <p className="text-[11px] text-muted-foreground">
                        Masuk Kelas
                      </p>
                      <p className="text-lg font-bold text-accent">
                        {stats.sudahKelas}
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Bottom Grid: Kontribusi Guru / Tugas Guru + Pendaftar Terbaru */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Kontribusi per Guru (Verifikator/Admin) atau Checklist Tugas Guru (Tim Input) */}
            <Card className="border-border bg-card shadow-xs">
              <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
                <div>
                  <CardTitle className="text-base">
                    {canViewAll
                      ? "Kontribusi Input per Guru & Jalur"
                      : "Tugas & Tindak Lanjut Anda"}
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {canViewAll
                      ? "Jumlah calon murid yang diinput masing-masing guru dan jalur mandiri."
                      : "Ringkasan data tanggung jawab Anda yang perlu diajukan atau diperbaiki."}
                  </CardDescription>
                </div>
                {permissions.canReadPendaftar && (
                  <Button variant="ghost" size="sm" asChild>
                    <Link href="/admin/pendaftar">
                      <span>Lihat Semua</span>
                      <ArrowRight className="size-3.5" />
                    </Link>
                  </Button>
                )}
              </CardHeader>
              <CardContent>
                {canViewAll ? (
                  stats.teacherBreakdown.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                      Belum ada data kontribusi guru penginput.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {stats.teacherBreakdown.slice(0, 6).map((item) => {
                        const pct = formatPercent(
                          item.total,
                          stats.totalPendaftar
                        );
                        return (
                          <div key={item.key} className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <div className="min-w-0">
                                <span className="truncate font-semibold text-foreground">
                                  {item.label}
                                </span>
                                <span className="ml-1.5 text-[11px] text-muted-foreground">
                                  ({item.roleLabel})
                                </span>
                              </div>
                              <div className="shrink-0 text-right">
                                <span className="font-bold text-primary">
                                  {item.total} murid
                                </span>
                                <span className="ml-1 text-[11px] text-muted-foreground">
                                  • {item.diterima} diterima
                                </span>
                              </div>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                              <div
                                className="h-full rounded-full bg-primary transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between rounded-xl border border-border bg-muted/30 p-3.5">
                      <div>
                        <p className="text-xs font-semibold text-foreground">
                          Draft Belum Diajukan
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          Centang di Data Pendaftar lalu Ajukan ke Verifikator.
                        </p>
                      </div>
                      <Badge variant="secondary" className="text-sm font-bold">
                        {stats.draft}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between rounded-xl border border-accent/30 bg-accent/10 p-3.5">
                      <div>
                        <p className="text-xs font-semibold text-accent">
                          Dikembalikan (Perlu Perbaikan)
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          Segera perbaiki data sesuai catatan Verifikator.
                        </p>
                      </div>
                      <Badge className="bg-accent text-sm font-bold text-accent-foreground">
                        {stats.perluPerbaikan}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between rounded-xl border border-primary/25 bg-primary/5 p-3.5">
                      <div>
                        <p className="text-xs font-semibold text-primary">
                          Diterima &amp; Terverifikasi
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          Total murid tanggung jawab Anda yang lolos seleksi.
                        </p>
                      </div>
                      <Badge variant="default" className="text-sm font-bold">
                        {stats.diterima + stats.terverifikasi}
                      </Badge>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Pendaftar Terbaru */}
            <Card className="border-border bg-card shadow-xs">
              <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
                <div>
                  <CardTitle className="text-base">Pendaftar Terbaru</CardTitle>
                  <CardDescription className="text-xs">
                    6 calon murid terakhir yang masuk ke sistem.
                  </CardDescription>
                </div>
                {permissions.canReadPendaftar && (
                  <Button variant="ghost" size="sm" asChild>
                    <Link href="/admin/pendaftar">
                      <span>Semua Data</span>
                      <ArrowRight className="size-3.5" />
                    </Link>
                  </Button>
                )}
              </CardHeader>
              <CardContent>
                {stats.recentPendaftars.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                    Belum ada pendaftar yang masuk.
                  </div>
                ) : (
                  <div className="divide-y divide-border rounded-xl border border-border">
                    {stats.recentPendaftars.map((item) => {
                      const badgeVariant =
                        item.status === "DITOLAK"
                          ? "destructive"
                          : item.status === "DITERIMA" ||
                              item.status === "TERVERIFIKASI"
                            ? "default"
                            : "secondary";

                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 p-3 transition-colors hover:bg-muted/30"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <GenderBadge gender={item.jenisKelamin} />
                            <div className="min-w-0 space-y-0.5">
                              <p className="truncate text-sm font-semibold text-foreground">
                                {item.namaLengkap}
                              </p>
                              <p className="truncate text-xs text-muted-foreground">
                                <span className="font-mono text-primary">
                                  {item.nomorPendaftaran}
                                </span>{" "}
                                • {item.gelombangNama} •{" "}
                                {item.penanggungJawabName || "Mandiri"} •{" "}
                                {formatDateTimeShort(item.createdAt)}
                              </p>
                            </div>
                          </div>

                          <Badge
                            variant={badgeVariant}
                            className={cn(
                              "shrink-0",
                              item.status === "PERLU_PERBAIKAN" &&
                                "bg-accent text-accent-foreground"
                            )}
                          >
                            {STATUS_LABELS[item.status]}
                          </Badge>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
