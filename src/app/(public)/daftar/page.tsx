import * as React from "react";
import Link from "next/link";
import {
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Info,
  Users,
} from "lucide-react";
import { PendaftaranForm } from "@/features/pendaftaran/components/pendaftaran-form";
import { getPublicRegistrationWaveInfo } from "@/features/pendaftaran/service";
import { getMadrasahSettings } from "@/features/pengaturan/service";
import { PublicFooter } from "@/components/organisms/public-footer";
import { PublicNavbar } from "@/components/organisms/public-navbar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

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

async function DaftarContent() {
  const [waveInfo, settings] = await Promise.all([
    getPublicRegistrationWaveInfo(),
    getMadrasahSettings(),
  ]);

  if (!waveInfo.wave || !waveInfo.isOpenForRegistration) {
    const title =
      waveInfo.closedReason === "QUOTA_FULL"
        ? "Kuota Pendaftaran Telah Terpenuhi"
        : waveInfo.closedReason === "NOT_STARTED"
          ? "Pendaftaran Belum Dibuka"
          : waveInfo.closedReason === "CLOSED"
            ? "Masa Pendaftaran Telah Berakhir"
            : "Pendaftaran Belum Dibuka";

    const description =
      waveInfo.closedReason === "QUOTA_FULL" && waveInfo.wave
        ? `Mohon maaf, kuota ${waveInfo.wave.nama} Tahun Ajaran ${waveInfo.wave.tahunAjaran} (${waveInfo.wave.kuota} murid) sudah penuh.`
        : waveInfo.closedReason === "NOT_STARTED" && waveInfo.wave
          ? `${waveInfo.wave.nama} Tahun Ajaran ${waveInfo.wave.tahunAjaran} akan dibuka pada ${formatDateId(waveInfo.wave.tanggalMulai)}.`
          : waveInfo.closedReason === "CLOSED" && waveInfo.wave
            ? `${waveInfo.wave.nama} telah ditutup pada ${formatDateId(waveInfo.wave.tanggalSelesai)}.`
            : "Saat ini belum ada gelombang pendaftaran yang aktif. Silakan hubungi panitia atau periksa kembali nanti.";

    return (
      <Card className="border-border bg-card shadow-sm">
        <CardContent className="flex flex-col items-center gap-4 px-6 py-12 text-center">
          <div className="flex size-14 items-center justify-center rounded-full bg-accent/15 text-accent">
            <CalendarClock className="size-7" />
          </div>
          <div className="max-w-md space-y-1.5">
            <h2 className="text-xl font-bold text-foreground">{title}</h2>
            <p className="text-sm text-muted-foreground">{description}</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <Button asChild variant="outline">
              <Link href="/">
                <span>Kembali ke Beranda</span>
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/cek-status">
                <ClipboardCheck className="size-4" />
                <span>Cek Status Pendaftaran</span>
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Info Gelombang Aktif & Sisa Kuota */}
      <Card className="border-primary/30 bg-primary/5 shadow-xs print:hidden">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge>Pendaftaran Dibuka</Badge>
              <span className="text-sm font-bold text-foreground">
                {waveInfo.wave.nama} ({waveInfo.wave.tahunAjaran})
              </span>
            </div>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Info className="size-3.5 shrink-0 text-primary" />
              <span>
                Periode: {formatDateId(waveInfo.wave.tanggalMulai)} s.d.{" "}
                {formatDateId(waveInfo.wave.tanggalSelesai)}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs">
            <Users className="size-4 text-primary" />
            <span className="text-muted-foreground">Sisa Kuota:</span>
            <span className="font-bold text-primary">
              {waveInfo.wave.sisaKuota} / {waveInfo.wave.kuota} murid
            </span>
          </div>
        </CardContent>
      </Card>

      <PendaftaranForm madrasahSettings={settings} />
    </div>
  );
}

async function DaftarNavbar() {
  const settings = await getMadrasahSettings();
  return <PublicNavbar settings={settings} />;
}

async function DaftarHeaderSubtitle() {
  const settings = await getMadrasahSettings();
  return (
    <p className="text-sm text-muted-foreground">
      {settings.namaMadrasah} • Lengkapi data calon murid, kontak wali, serta
      unggah berkas persyaratan (maks. 2 MB per file).
    </p>
  );
}

async function DaftarFooter() {
  const settings = await getMadrasahSettings();
  return <PublicFooter settings={settings} />;
}

export default function DaftarPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <React.Suspense fallback={<PublicNavbar />}>
        <DaftarNavbar />
      </React.Suspense>

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-8 sm:px-6 sm:py-10">
        <div className="space-y-2 text-center sm:text-left print:hidden">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <CheckCircle2 className="size-3.5" />
            <span>Formulir Resmi SPMB Online</span>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            Pendaftaran Murid Baru
          </h1>
          <React.Suspense
            fallback={
              <p className="text-sm text-muted-foreground">
                Lengkapi data calon murid, kontak wali, serta unggah berkas
                persyaratan (maks. 2 MB per file).
              </p>
            }
          >
            <DaftarHeaderSubtitle />
          </React.Suspense>
        </div>

        <React.Suspense
          fallback={
            <Card className="border-border bg-card">
              <CardContent className="p-8 text-center text-sm text-muted-foreground">
                Memuat formulir dan ketersediaan kuota gelombang...
              </CardContent>
            </Card>
          }
        >
          <DaftarContent />
        </React.Suspense>
      </main>

      <React.Suspense fallback={<PublicFooter />}>
        <DaftarFooter />
      </React.Suspense>
    </div>
  );
}
