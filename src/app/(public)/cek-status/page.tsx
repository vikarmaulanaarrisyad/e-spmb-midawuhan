import * as React from "react";
import { ClipboardCheck } from "lucide-react";
import { CekStatusView } from "@/features/pendaftaran/components/cek-status-view";
import { getMadrasahSettings } from "@/features/pengaturan/service";
import { PublicFooter } from "@/components/organisms/public-footer";
import { PublicNavbar } from "@/components/organisms/public-navbar";
import { Card, CardContent } from "@/components/ui/card";

async function CekStatusContent({
  searchParams,
}: {
  searchParams: Promise<{ no?: string }>;
}) {
  const [resolved, settings] = await Promise.all([
    searchParams,
    getMadrasahSettings(),
  ]);
  const initialNomor = resolved.no ? resolved.no.toUpperCase() : "";
  return (
    <CekStatusView
      key={initialNomor}
      initialNomor={initialNomor}
      madrasahSettings={settings}
    />
  );
}

async function CekStatusNavbar() {
  const settings = await getMadrasahSettings();
  return <PublicNavbar settings={settings} />;
}

async function CekStatusHeaderDescription() {
  const settings = await getMadrasahSettings();
  return (
    <p className="text-sm text-muted-foreground">
      Pantau hasil verifikasi berkas oleh panitia, status daftar ulang &amp;
      kelas awal, cetak ulang bukti, atau hubungi panitia {settings.namaMadrasah}.
    </p>
  );
}

async function CekStatusFooter() {
  const settings = await getMadrasahSettings();
  return <PublicFooter settings={settings} />;
}

export default function CekStatusPage({
  searchParams,
}: {
  searchParams: Promise<{ no?: string }>;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <React.Suspense fallback={<PublicNavbar />}>
        <CekStatusNavbar />
      </React.Suspense>

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-8 sm:px-6 sm:py-10">
        <div className="space-y-2 text-center sm:text-left print:hidden">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <ClipboardCheck className="size-3.5" />
            <span>Verifikasi &amp; Cetak Bukti</span>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            Cek Status Pendaftaran
          </h1>
          <React.Suspense
            fallback={
              <p className="text-sm text-muted-foreground">
                Pantau hasil verifikasi berkas oleh panitia, status daftar ulang
                &amp; kelas awal, cetak ulang bukti, atau hubungi panitia.
              </p>
            }
          >
            <CekStatusHeaderDescription />
          </React.Suspense>
        </div>

        <React.Suspense
          fallback={
            <Card className="border-border bg-card">
              <CardContent className="p-8 text-center text-sm text-muted-foreground">
                Memuat halaman cek status...
              </CardContent>
            </Card>
          }
        >
          <CekStatusContent searchParams={searchParams} />
        </React.Suspense>
      </main>

      <React.Suspense fallback={<PublicFooter />}>
        <CekStatusFooter />
      </React.Suspense>
    </div>
  );
}
