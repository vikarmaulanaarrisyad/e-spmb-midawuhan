import * as React from "react";
import Link from "next/link";
import { GraduationCap, MapPin, MessageCircle, ShieldCheck } from "lucide-react";
import {
  DEFAULT_MADRASAH_SETTINGS,
  type MadrasahSettingsData,
} from "@/features/pengaturan/schema";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

export interface PublicFooterProps {
  settings?: MadrasahSettingsData;
}

/**
 * Footer seragam untuk seluruh halaman portal publik SPMB MI Bustanul Huda Dawuhan.
 */
export function PublicFooter({
  settings = DEFAULT_MADRASAH_SETTINGS,
}: PublicFooterProps) {
  const normalizedWa = settings.noWaPanitia
    .replace(/\D/g, "")
    .replace(/^0/, "62");
  const waMessage = encodeURIComponent(
    `Assalamu'alaikum Panitia SPMB ${settings.namaMadrasah}, saya ingin bertanya informasi pendaftaran murid baru.`
  );
  const waHref = `https://wa.me/${normalizedWa}?text=${waMessage}`;
  const copyrightYear = settings.tahunAjaranAktif.split("/")[0] || "2026";

  return (
    <footer className="border-t border-border bg-card print:hidden">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-[1.4fr_1fr_1fr]">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary/85 text-primary-foreground shadow-sm ring-2 ring-accent/25">
                <GraduationCap className="size-5" />
              </div>
              <div>
                <p className="text-base font-bold tracking-tight text-foreground">
                  {settings.namaMadrasah}
                </p>
                <p className="text-xs font-medium text-muted-foreground">
                  Sistem Penerimaan Murid Baru (SPMB Online • NPSN{" "}
                  {settings.npsn})
                </p>
              </div>
            </div>

            <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
              <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
              <span>{settings.alamatMadrasah}</span>
            </p>

            <div className="inline-flex flex-col gap-0.5 rounded-xl border border-primary/15 bg-primary/5 px-3.5 py-2">
              <span
                lang="ar"
                dir="rtl"
                className="font-arabic text-sm font-bold text-primary"
              >
                خَيْرُ النَّاسِ أَنْفَعُهُمْ لِلنَّاسِ
              </span>
              <span className="text-[11px] text-muted-foreground">
                &ldquo;Sebaik-baik manusia adalah yang paling bermanfaat bagi
                sesama&rdquo;
              </span>
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <p className="font-bold tracking-wider text-foreground uppercase">
              Navigasi SPMB
            </p>
            <div className="flex flex-col gap-2.5 text-muted-foreground">
              <Link href="/" className="transition-colors hover:text-primary">
                Beranda Portal SPMB
              </Link>
              <Link
                href="/daftar"
                className="transition-colors hover:text-primary"
              >
                Formulir Pendaftaran Online
              </Link>
              <Link
                href="/cek-status"
                className="transition-colors hover:text-primary"
              >
                Cek Status &amp; Cetak Bukti
              </Link>
              <Link
                href="/login"
                className="transition-colors hover:text-primary"
              >
                Portal Panitia &amp; Guru
              </Link>
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <p className="font-bold tracking-wider text-foreground uppercase">
              Layanan Informasi
            </p>
            <p className="leading-relaxed text-muted-foreground">
              Jam layanan: {settings.jamLayanan}. Hubungi Panitia SPMB via
              WhatsApp untuk pendampingan pendaftaran:
            </p>
            <Button
              variant="outline"
              size="sm"
              asChild
              className="border-primary/25 bg-background hover:bg-primary/5"
            >
              <a href={waHref} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="size-3.5 text-primary" />
                <span>Hubungi Panitia (WhatsApp)</span>
              </a>
            </Button>
            <p className="flex items-center gap-1.5 pt-1 text-[11px] text-muted-foreground">
              <ShieldCheck className="size-3.5 text-primary" />
              <span>Data terenkripsi &amp; terarsip aman</span>
            </p>
          </div>
        </div>

        <Separator className="my-7" />

        <div className="flex flex-col gap-2 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {copyrightYear} {settings.namaMadrasah}. Seluruh hak cipta dilindungi.
          </p>
          <p>SPMB Online TA {settings.tahunAjaranAktif} • Madrasah Modern</p>
        </div>
      </div>
    </footer>
  );
}
