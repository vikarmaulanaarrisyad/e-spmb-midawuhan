import * as React from "react";
import { ClipboardCheck } from "lucide-react";
import { CekStatusView } from "@/features/pendaftaran/components/cek-status-view";
import { PublicNavbar } from "@/components/organisms/public-navbar";
import { Card, CardContent } from "@/components/ui/card";

async function CekStatusContent({
  searchParams,
}: {
  searchParams: Promise<{ no?: string }>;
}) {
  const resolved = await searchParams;
  const initialNomor = resolved.no ? resolved.no.toUpperCase() : "";
  return <CekStatusView key={initialNomor} initialNomor={initialNomor} />;
}

export default function CekStatusPage({
  searchParams,
}: {
  searchParams: Promise<{ no?: string }>;
}) {
  return (
    <div className="min-h-screen bg-background">
      <PublicNavbar />

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
        <div className="space-y-2 text-center sm:text-left print:hidden">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <ClipboardCheck className="size-3.5" />
            <span>Verifikasi &amp; Cetak Bukti</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Cek Status Pendaftaran
          </h1>
          <p className="text-sm text-muted-foreground">
            Pantau hasil verifikasi berkas oleh panitia, cetak ulang bukti
            pendaftaran, atau hubungi panitia MI Bustanul Huda Dawuhan.
          </p>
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
    </div>
  );
}
