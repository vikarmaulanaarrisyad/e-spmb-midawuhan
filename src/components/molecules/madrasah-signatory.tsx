"use client";

import * as React from "react";
import { FileSignature } from "lucide-react";
import {
  DEFAULT_MADRASAH_SETTINGS,
  type MadrasahSettingsData,
} from "@/features/pengaturan/schema";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type SignatoryMode =
  | "GABUNGAN"
  | "MI_01"
  | "MI_02"
  | "KETUA_PANITIA";

export type SignatoryChoiceValue = "AUTO" | SignatoryMode;

export interface LeftSignerInfo {
  topPrefix?: string;
  roleLine: string;
  name: string;
  nip?: string | null;
  extraLine?: string | null;
}

export interface MadrasahSignatorySelectorProps {
  value: SignatoryChoiceValue;
  onChange: (value: SignatoryChoiceValue) => void;
  settings?: MadrasahSettingsData;
  allowAuto?: boolean;
  autoLabel?: string;
  label?: string;
  className?: string;
}

/**
 * Pemilih penandatangan dinamis pada bar kontrol dialog cetak (Opsi B: pilih Kepala MI 01, MI 02, Gabungan, atau Ketua Panitia).
 */
export function MadrasahSignatorySelector({
  value,
  onChange,
  settings = DEFAULT_MADRASAH_SETTINGS,
  allowAuto = false,
  autoLabel = "Otomatis Sesuai Unit Murid (Gabungan jika belum)",
  label = "Penandatangan:",
  className,
}: MadrasahSignatorySelectorProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2 sm:flex-row sm:items-center sm:justify-between print:hidden",
        className
      )}
    >
      <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
        <FileSignature className="size-3.5 text-primary" />
        <Label htmlFor="signatory-selector" className="text-xs font-semibold">
          {label}
        </Label>
      </div>
      <Select
        value={value}
        onValueChange={(next) => onChange(next as SignatoryChoiceValue)}
      >
        <SelectTrigger
          id="signatory-selector"
          className="h-8 w-full bg-card text-xs sm:w-[330px]"
        >
          <SelectValue placeholder="Pilih penandatangan" />
        </SelectTrigger>
        <SelectContent>
          {allowAuto && <SelectItem value="AUTO">{autoLabel}</SelectItem>}
          <SelectItem value="GABUNGAN">
            Gabungan 2 Kepala ({settings.kepalaMi01} &amp; {settings.kepalaMi02})
          </SelectItem>
          <SelectItem value="MI_01">
            Kepala MI 01 ({settings.kepalaMi01})
          </SelectItem>
          <SelectItem value="MI_02">
            Kepala MI 02 ({settings.kepalaMi02})
          </SelectItem>
          <SelectItem value="KETUA_PANITIA">
            Ketua Panitia ({settings.namaKetuaPanitia})
          </SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}

interface SingleSignerBlock {
  topPrefix?: string;
  roleLine: string;
  name: string;
  nip?: string | null;
  extraLine?: string | null;
  isPlaceholderName?: boolean;
}

function buildHeadBlocks(
  mode: SignatoryMode,
  settings: MadrasahSettingsData,
  dateLine?: string
): SingleSignerBlock[] {
  if (mode === "GABUNGAN") {
    return [
      {
        topPrefix: "Mengetahui,",
        roleLine: `Kepala ${settings.namaMi01}`,
        name: settings.kepalaMi01,
        nip: settings.nipKepalaMi01,
      },
      {
        topPrefix: dateLine || "Mengetahui,",
        roleLine: `Kepala ${settings.namaMi02}`,
        name: settings.kepalaMi02,
        nip: settings.nipKepalaMi02,
      },
    ];
  }

  if (mode === "MI_01") {
    return [
      {
        topPrefix: dateLine || "Mengetahui,",
        roleLine: `Kepala ${settings.namaMi01}`,
        name: settings.kepalaMi01,
        nip: settings.nipKepalaMi01,
      },
    ];
  }

  if (mode === "MI_02") {
    return [
      {
        topPrefix: dateLine || "Mengetahui,",
        roleLine: `Kepala ${settings.namaMi02}`,
        name: settings.kepalaMi02,
        nip: settings.nipKepalaMi02,
      },
    ];
  }

  return [
    {
      topPrefix: dateLine || "Mengetahui,",
      roleLine: "Ketua Panitia SPMB",
      name: settings.namaKetuaPanitia,
      nip: null,
    },
  ];
}

function SignerColumn({
  block,
  compact = false,
}: {
  block: SingleSignerBlock;
  compact?: boolean;
}) {
  return (
    <div className="text-center text-xs">
      {block.topPrefix && (
        <p className="text-muted-foreground">{block.topPrefix}</p>
      )}
      <p className="font-semibold text-foreground">{block.roleLine}</p>
      <div className={compact ? "h-12" : "h-14"} />
      <p
        className={cn(
          "font-bold text-foreground",
          !block.isPlaceholderName && "underline underline-offset-4"
        )}
      >
        {block.name}
      </p>
      {block.nip && block.nip !== "-" && (
        <p className="text-[11px] text-muted-foreground">NIP. {block.nip}</p>
      )}
      {block.extraLine && (
        <p className="text-[10px] text-muted-foreground">{block.extraLine}</p>
      )}
    </div>
  );
}

export interface MadrasahSignatoryBlockProps {
  mode: SignatoryMode;
  settings?: MadrasahSettingsData;
  dateLine?: string;
  leftSigner?: LeftSignerInfo;
  compact?: boolean;
  className?: string;
}

/**
 * Blok tanda tangan standar dokumen SPMB MI Bustanul Huda Dawuhan:
 * mendukung mode Gabungan (Kepala MI 01 & MI 02 berdampingan), Kepala MI 01,
 * Kepala MI 02, atau Ketua Panitia SPMB, dengan opsional penandatangan kiri (Pengawas/Petugas/Panitia).
 */
export function MadrasahSignatoryBlock({
  mode,
  settings = DEFAULT_MADRASAH_SETTINGS,
  dateLine,
  leftSigner,
  compact = false,
  className,
}: MadrasahSignatoryBlockProps) {
  const headBlocks = buildHeadBlocks(mode, settings, dateLine);

  if (!leftSigner) {
    if (headBlocks.length === 2) {
      return (
        <div
          className={cn(
            "grid grid-cols-1 gap-6 pt-4 sm:grid-cols-2 print:grid-cols-2",
            className
          )}
        >
          <SignerColumn block={headBlocks[0]} compact={compact} />
          <SignerColumn block={headBlocks[1]} compact={compact} />
        </div>
      );
    }

    return (
      <div className={cn("flex justify-end pt-3", className)}>
        <SignerColumn block={headBlocks[0]} compact={compact} />
      </div>
    );
  }

  const leftBlock: SingleSignerBlock = {
    topPrefix: leftSigner.topPrefix,
    roleLine: leftSigner.roleLine,
    name: leftSigner.name,
    nip: leftSigner.nip,
    extraLine: leftSigner.extraLine,
    isPlaceholderName: leftSigner.name.startsWith("("),
  };

  if (headBlocks.length === 2) {
    return (
      <div
        className={cn(
          "grid grid-cols-1 gap-4 pt-4 sm:grid-cols-3 print:grid-cols-3",
          className
        )}
      >
        <SignerColumn block={leftBlock} compact={compact} />
        <SignerColumn block={headBlocks[0]} compact={compact} />
        <SignerColumn block={headBlocks[1]} compact={compact} />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-6 pt-4 sm:grid-cols-2 print:grid-cols-2",
        className
      )}
    >
      <SignerColumn block={leftBlock} compact={compact} />
      <SignerColumn block={headBlocks[0]} compact={compact} />
    </div>
  );
}
