"use client";

import * as React from "react";
import { BookOpenCheck } from "lucide-react";
import { cn } from "@/lib/utils";

export interface IslamicQuoteItem {
  id: string;
  arabic: string;
  meaning: string;
  source: string;
}

const DEFAULT_ISLAMIC_QUOTES: IslamicQuoteItem[] = [
  {
    id: "al-mujadilah-11",
    arabic: "يَرْفَعِ اللَّهُ الَّذِينَ آمَنُوا مِنكُمْ وَالَّذِينَ أُوتُوا الْعِلْمَ دَرَجَاتٍ",
    meaning:
      "Allah meninggikan orang-orang yang beriman dan berilmu beberapa derajat",
    source: "QS. Al-Mujadilah: 11",
  },
  {
    id: "taha-114",
    arabic: "رَبِّ زِدْنِي عِلْمًا",
    meaning: "Ya Tuhanku, tambahkanlah kepadaku ilmu pengetahuan",
    source: "QS. Taha: 114",
  },
  {
    id: "hr-muslim-ilmu",
    arabic:
      "مَنْ سَلَكَ طَرِيقًا يَلْتَمِسُ فِيهِ عِلْمًا سَهَّلَ اللَّهُ لَهُ بِهِ طَرِيقًا إِلَى الْجَنَّةِ",
    meaning:
      "Barangsiapa menempuh jalan mencari ilmu, Allah mudahkan baginya jalan menuju surga",
    source: "HR. Muslim",
  },
  {
    id: "khairunnas",
    arabic: "خَيْرُ النَّاسِ أَنْفَعُهُمْ لِلنَّاسِ",
    meaning:
      "Sebaik-baik manusia adalah yang paling bermanfaat bagi manusia lainnya",
    source: "HR. Ahmad",
  },
  {
    id: "innamal-amal",
    arabic: "إِنَّمَا الْأَعْمَالُ بِالنِّيَّاتِ",
    meaning: "Sesungguhnya setiap amal perbuatan tergantung pada niatnya",
    source: "HR. Bukhari & Muslim",
  },
  {
    id: "al-maidah-2",
    arabic: "وَتَعَاوَنُوا عَلَى الْبِرِّ وَالتَّقْوَىٰ",
    meaning:
      "Dan tolong-menolonglah kamu dalam mengerjakan kebajikan dan takwa",
    source: "QS. Al-Maidah: 2",
  },
];

export interface IslamicRunningTextProps {
  quotes?: IslamicQuoteItem[];
  variant?: "pill" | "bar";
  className?: string;
}

/**
 * Running text (marquee) berisi kutipan ayat Al-Qur'an dan hadis pilihan
 * beserta teks Arab dan artinya untuk suasana kerja Madrasah Modern.
 */
export function IslamicRunningText({
  quotes = DEFAULT_ISLAMIC_QUOTES,
  variant = "pill",
  className,
}: IslamicRunningTextProps) {
  if (quotes.length === 0) {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Mutiara Hikmah Islami SPMB"
      className={cn(
        "group relative flex min-w-0 items-center overflow-hidden",
        variant === "pill"
          ? "h-10 rounded-full border border-primary/15 bg-primary/5 px-3 shadow-2xs"
          : "h-8 w-full border-t border-border/70 bg-primary/5 px-3",
        className
      )}
    >
      {/* Ikon penanda tetap di sisi kiri */}
      <span
        className={cn(
          "mr-2 inline-flex shrink-0 items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-primary uppercase",
          variant === "bar" && "px-1.5 py-0.5 text-[10px]"
        )}
      >
        <BookOpenCheck className="size-3 shrink-0" />
        <span className="hidden xl:inline">Hikmah</span>
      </span>

      {/* Area marquee dengan efek fade di kedua sisi */}
      <div className="islamic-marquee-mask relative min-w-0 flex-1 overflow-hidden">
        <div className="islamic-marquee-track items-center">
          <QuoteTrack quotes={quotes} />
          <QuoteTrack quotes={quotes} ariaHidden />
        </div>
      </div>
    </div>
  );
}

interface QuoteTrackProps {
  quotes: IslamicQuoteItem[];
  ariaHidden?: boolean;
}

function QuoteTrack({ quotes, ariaHidden = false }: QuoteTrackProps) {
  return (
    <div
      aria-hidden={ariaHidden}
      className="flex shrink-0 items-center gap-6 pr-6"
    >
      {quotes.map((item) => (
        <div
          key={`${ariaHidden ? "dup" : "main"}-${item.id}`}
          className="flex shrink-0 items-center gap-2.5 whitespace-nowrap"
        >
          <span
            lang="ar"
            dir="rtl"
            className="font-arabic text-sm font-bold text-primary sm:text-base"
          >
            {item.arabic}
          </span>
          <span className="text-xs text-muted-foreground">—</span>
          <span className="text-xs font-medium text-foreground">
            &ldquo;{item.meaning}&rdquo;
          </span>
          <span className="rounded-md border border-accent/25 bg-accent/10 px-1.5 py-0.5 text-[10px] font-semibold text-accent">
            {item.source}
          </span>
          <span
            aria-hidden="true"
            className="ml-2 inline-block size-1.5 rounded-full bg-primary/40"
          />
        </div>
      ))}
    </div>
  );
}
