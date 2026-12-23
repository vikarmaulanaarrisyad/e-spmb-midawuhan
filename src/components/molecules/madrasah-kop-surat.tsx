"use client";

import * as React from "react";
import { GraduationCap } from "lucide-react";
import {
  DEFAULT_MADRASAH_SETTINGS,
  type MadrasahSettingsData,
} from "@/features/pengaturan/schema";
import { cn } from "@/lib/utils";

export interface MadrasahKopSuratProps {
  settings?: MadrasahSettingsData;
  /** Keterangan tambahan di baris bawah kop (mis. Tahun Ajaran atau Gelombang). */
  subtitle?: string;
  /** Aksesori opsional di kanan bawah atau samping (mis. Badge status / No. Pendaftaran). */
  rightAccessory?: React.ReactNode;
  variant?: "formal" | "compact";
  className?: string;
}

function KopLogoSlot({
  dataUrl,
  alt,
  compact,
}: {
  dataUrl?: string;
  alt: string;
  compact: boolean;
}) {
  const sizeClass = compact ? "size-11 sm:size-12" : "size-14 sm:size-16";

  if (dataUrl && dataUrl.trim().length > 0) {
    return (
      <div
        className={cn(
          "flex shrink-0 items-center justify-center overflow-hidden rounded-lg",
          sizeClass
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={dataUrl}
          alt={alt}
          className="h-full w-full object-contain"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary print:border-primary/40 print:bg-transparent",
        sizeClass
      )}
    >
      <GraduationCap className={compact ? "size-6" : "size-7"} />
    </div>
  );
}

/**
 * Komponen Kop Surat dinamis yang mengikuti pengaturan madrasah:
 * mendukung Logo Kiri, Logo Kanan, Dua Logo (Kiri & Kanan), maupun Tanpa Logo,
 * serta perataan teks tengah atau kiri.
 */
export function MadrasahKopSurat({
  settings = DEFAULT_MADRASAH_SETTINGS,
  subtitle,
  rightAccessory,
  variant = "formal",
  className,
}: MadrasahKopSuratProps) {
  const compact = variant === "compact";
  const showLeft =
    settings.kopPosisiLogo === "KIRI" || settings.kopPosisiLogo === "KIRI_KANAN";
  const showRight =
    settings.kopPosisiLogo === "KANAN" ||
    settings.kopPosisiLogo === "KIRI_KANAN";
  const isCentered = settings.kopPerataanText === "TENGAH";

  const spacerClass = compact ? "w-11 sm:w-12" : "w-14 sm:w-16";

  const infoParts = [
    settings.npsn ? `NPSN: ${settings.npsn}` : "",
    settings.alamatMadrasah,
  ].filter(Boolean);

  const secondaryLine = [subtitle, settings.kopKontak]
    .map((item) => (item ?? "").trim())
    .filter(Boolean)
    .join("  •  ");

  return (
    <div
      className={cn(
        "border-b-2 border-primary",
        compact ? "pb-3" : "pb-4",
        className
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:flex-row print:items-center">
        <div className="flex flex-1 items-center gap-3 sm:gap-4">
          {showLeft ? (
            <KopLogoSlot
              dataUrl={settings.kopLogoKiriDataUrl}
              alt={`Logo Kiri ${settings.namaMadrasah}`}
              compact={compact}
            />
          ) : (
            isCentered &&
            showRight &&
            !rightAccessory && (
              <div className={cn("hidden shrink-0 sm:block", spacerClass)} />
            )
          )}

          <div
            className={cn(
              "min-w-0 flex-1 space-y-0.5",
              isCentered ? "text-center" : "text-left"
            )}
          >
            {settings.kopBaris1.trim().length > 0 && (
              <p className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                {settings.kopBaris1}
              </p>
            )}

            <h2
              className={cn(
                "font-extrabold tracking-tight text-foreground uppercase",
                compact ? "text-base sm:text-lg" : "text-lg sm:text-xl"
              )}
            >
              {settings.namaMadrasah}
            </h2>

            {settings.kopBaris2.trim().length > 0 && (
              <p className="text-[11px] font-semibold tracking-wider text-primary uppercase">
                {settings.kopBaris2}
              </p>
            )}

            <p className="text-[11px] leading-snug text-muted-foreground">
              {infoParts.join("  •  ")}
            </p>

            {secondaryLine.length > 0 && (
              <p className="text-[11px] font-medium text-muted-foreground">
                {secondaryLine}
              </p>
            )}
          </div>

          {showRight ? (
            <KopLogoSlot
              dataUrl={settings.kopLogoKananDataUrl}
              alt={`Logo Kanan ${settings.namaMadrasah}`}
              compact={compact}
            />
          ) : (
            isCentered &&
            showLeft &&
            !rightAccessory && (
              <div className={cn("hidden shrink-0 sm:block", spacerClass)} />
            )
          )}
        </div>

        {rightAccessory && (
          <div className="shrink-0 self-start sm:self-center">
            {rightAccessory}
          </div>
        )}
      </div>
    </div>
  );
}
