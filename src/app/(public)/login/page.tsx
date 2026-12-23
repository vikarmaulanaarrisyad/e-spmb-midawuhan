import * as React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeft,
  ClipboardCheck,
  FileCheck2,
  FileSpreadsheet,
  FolderLock,
  GraduationCap,
  ShieldCheck,
} from "lucide-react";
import { LoginForm } from "@/features/auth/components/login-form";
import { getAuthorizedAdminUser } from "@/lib/auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const HIGHLIGHTS = [
  {
    icon: FileCheck2,
    title: "Verifikasi Berkas Split-View",
    description:
      "Periksa biodata calon murid bersanding langsung dengan pratinjau KK, Akta, dan Pas Foto.",
  },
  {
    icon: FolderLock,
    title: "Arsip Private Google Drive",
    description:
      "Dokumen tersimpan aman per tahun ajaran dan nomor pendaftaran tanpa akses tautan publik.",
  },
  {
    icon: FileSpreadsheet,
    title: "Ekspor Siap EMIS & RDM",
    description:
      "Unduh data murid berstatus Diterima dalam format Excel (.xlsx) terstruktur dalam satu klik.",
  },
] as const;

async function LoginGate({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>;
}) {
  const [adminUser, resolvedSearchParams] = await Promise.all([
    getAuthorizedAdminUser(),
    searchParams,
  ]);

  if (adminUser) {
    const rawCb = resolvedSearchParams.callbackUrl;
    const safeCb =
      rawCb &&
      rawCb.startsWith("/") &&
      !rawCb.startsWith("//") &&
      !rawCb.startsWith("/\\")
        ? rawCb
        : "/admin";
    redirect(safeCb);
  }

  return (
    <LoginForm
      callbackUrl={resolvedSearchParams.callbackUrl}
      authError={resolvedSearchParams.error}
    />
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>;
}) {
  return (
    <main className="grid min-h-screen grid-cols-1 bg-background lg:grid-cols-[1.08fr_1fr]">
      {/* Panel Kiri: Showcase Madrasah Modern (Desktop) */}
      <section className="relative hidden flex-col justify-between overflow-hidden bg-primary p-10 text-primary-foreground lg:flex xl:p-14">
        {/* Dekorasi Latar Semantik */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 size-96 rounded-full bg-primary-foreground/10 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -left-20 size-80 rounded-full bg-accent/25 blur-2xl"
        />

        {/* Brand Atas */}
        <div className="relative z-10 flex items-center gap-3.5">
          <div className="flex size-12 items-center justify-center rounded-2xl border border-primary-foreground/20 bg-primary-foreground/15 shadow-xs backdrop-blur-xs">
            <GraduationCap className="size-6" />
          </div>
          <div>
            <p className="text-xs font-semibold tracking-wider text-primary-foreground/80 uppercase">
              Sistem Penerimaan Murid Baru
            </p>
            <p className="text-lg font-bold tracking-tight">
              MI Bustanul Huda Dawuhan
            </p>
          </div>
        </div>

        {/* Hero & Fitur Utama */}
        <div className="relative z-10 my-auto max-w-lg space-y-8 py-8">
          <div className="space-y-4">
            <Badge className="bg-accent text-accent-foreground shadow-xs">
              Portal Resmi Panitia &amp; Operator
            </Badge>
            <h1 className="text-3xl leading-tight font-bold tracking-tight xl:text-4xl">
              Kelola Pendaftaran &amp; Verifikasi Murid Baru Secara Terpadu.
            </h1>
            <p className="text-sm leading-relaxed text-primary-foreground/85">
              Dirancang khusus untuk memudahkan Panitia SPMB MI Bustanul Huda
              Dawuhan memantau kuota gelombang, memeriksa berkas persyaratan,
              dan berkomunikasi dengan wali murid.
            </p>
          </div>

          <div className="space-y-3">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-2xl border border-primary-foreground/15 bg-primary-foreground/10 p-4 backdrop-blur-xs"
                >
                  <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                    <Icon className="size-4" />
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold">{item.title}</p>
                    <p className="text-xs leading-relaxed text-primary-foreground/80">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer Keamanan */}
        <div className="relative z-10 flex items-center justify-between border-t border-primary-foreground/15 pt-6 text-xs text-primary-foreground/75">
          <span>© 2026 MI Bustanul Huda Dawuhan</span>
          <span className="inline-flex items-center gap-1.5 font-medium text-primary-foreground">
            <ShieldCheck className="size-4 text-accent" />
            <span>Akses RBAC Terproteksi</span>
          </span>
        </div>
      </section>

      {/* Panel Kanan: Area Login */}
      <section className="flex flex-col justify-between px-4 py-6 sm:px-8 sm:py-8 lg:px-12">
        {/* Navigasi Atas */}
        <div className="flex items-center justify-between gap-3">
          <Button
            variant="ghost"
            size="sm"
            asChild
            className="gap-1.5 text-muted-foreground hover:text-primary"
          >
            <Link href="/">
              <ArrowLeft className="size-4" />
              <span>Halaman Utama</span>
            </Link>
          </Button>

          <Button
            variant="outline"
            size="sm"
            asChild
            className="gap-1.5 bg-card"
          >
            <Link href="/cek-status">
              <ClipboardCheck className="size-4 text-primary" />
              <span>Cek Status Wali</span>
            </Link>
          </Button>
        </div>

        {/* Kontainer Form Tengah */}
        <div className="mx-auto my-auto w-full max-w-md py-8">
          {/* Header Khusus Mobile / Tablet */}
          <div className="mb-6 flex flex-col items-center space-y-2.5 text-center lg:hidden">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
              <GraduationCap className="size-6" />
            </div>
            <Badge className="bg-accent text-accent-foreground">
              Portal Panitia SPMB
            </Badge>
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              MI Bustanul Huda Dawuhan
            </h1>
          </div>

          <Card className="rounded-2xl border-border bg-card shadow-sm">
            <CardHeader className="space-y-1.5 pb-4">
              <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
                <ShieldCheck className="size-3.5" />
                <span>SUPERADMIN &amp; PANITIA</span>
              </div>
              <CardTitle className="text-2xl font-bold tracking-tight text-foreground">
                Masuk ke Sistem
              </CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                Gunakan email dan kata sandi resmi panitia SPMB untuk mengelola
                data pendaftaran.
              </CardDescription>
            </CardHeader>

            <CardContent className="pt-1">
              <React.Suspense
                fallback={
                  <div className="py-10 text-center text-xs text-muted-foreground">
                    Memuat formulir autentikasi...
                  </div>
                }
              >
                <LoginGate searchParams={searchParams} />
              </React.Suspense>
            </CardContent>
          </Card>

          <p className="mt-5 text-center text-xs text-muted-foreground">
            Bukan panitia?{" "}
            <Link
              href="/daftar"
              className="font-semibold text-primary underline-offset-4 hover:underline"
            >
              Daftar sebagai calon murid baru
            </Link>
          </p>
        </div>

        {/* Footer Kecil Mobile/Desktop */}
        <div className="text-center text-[11px] text-muted-foreground lg:text-right">
          SPMB Online • Tema Madrasah Modern
        </div>
      </section>
    </main>
  );
}
