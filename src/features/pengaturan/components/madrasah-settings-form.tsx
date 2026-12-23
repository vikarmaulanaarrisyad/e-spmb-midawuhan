"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Building2,
  Eye,
  ImagePlus,
  Loader2,
  Save,
  Trash2,
} from "lucide-react";
import { updateMadrasahSettingsAction } from "@/features/pengaturan/actions";
import {
  DEFAULT_MADRASAH_SETTINGS,
  KOP_PERATAAN_TEXT_VALUES,
  KOP_POSISI_LOGO_VALUES,
  madrasahSettingsSchema,
  type KopPerataanText,
  type KopPosisiLogo,
  type MadrasahSettingsData,
  type MadrasahSettingsInput,
} from "@/features/pengaturan/schema";
import { MadrasahKopSurat } from "@/components/molecules/madrasah-kop-surat";
import { swalClose, swalError, swalLoading, swalSuccess } from "@/lib/swal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export interface MadrasahSettingsFormProps {
  initialSettings: MadrasahSettingsData;
  onSaved?: (saved: MadrasahSettingsData) => void;
}

const KOP_POSISI_LABELS: Record<KopPosisiLogo, string> = {
  KIRI: "1 Logo di Kiri",
  KANAN: "1 Logo di Kanan",
  KIRI_KANAN: "2 Logo (Kiri & Kanan)",
  TANPA_LOGO: "Tanpa Logo (Teks Saja)",
};

const KOP_PERATAAN_LABELS: Record<KopPerataanText, string> = {
  TENGAH: "Rata Tengah (Resmi)",
  KIRI: "Rata Kiri",
};

const MAX_LOGO_UPLOAD_BYTES = 5 * 1024 * 1024;
const MAX_LOGO_DIMENSION_PX = 240;
const MAX_DATA_URL_LENGTH = 360_000;

/**
 * Mengubah file gambar logo menjadi Data URL PNG/JPEG terkompresi agar ringan di database
 * dan siap dipakai langsung baik pada surat cetak HTML maupun PDF jsPDF.
 */
async function compressLogoFileToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("File logo harus berupa gambar (PNG, JPG, atau WEBP).");
  }
  if (file.size > MAX_LOGO_UPLOAD_BYTES) {
    throw new Error("Ukuran file logo maksimal 5 MB sebelum kompresi.");
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new window.Image();
      element.onload = () => resolve(element);
      element.onerror = () =>
        reject(new Error("File gambar logo tidak dapat dibaca."));
      element.src = objectUrl;
    });

    const scale = Math.min(
      1,
      MAX_LOGO_DIMENSION_PX / Math.max(img.width || 1, img.height || 1)
    );
    const targetW = Math.max(1, Math.round(img.width * scale));
    const targetH = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Browser tidak mendukung pemrosesan kanvas logo.");
    }
    ctx.clearRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const pngDataUrl = canvas.toDataURL("image/png");
    if (pngDataUrl.length <= MAX_DATA_URL_LENGTH) {
      return pngDataUrl;
    }

    // Fallback ke JPEG bila PNG melebihi batas ukuran aman
    const jpegCanvas = document.createElement("canvas");
    jpegCanvas.width = targetW;
    jpegCanvas.height = targetH;
    const jpegCtx = jpegCanvas.getContext("2d");
    if (jpegCtx) {
      jpegCtx.fillStyle = "rgb(255, 255, 255)";
      jpegCtx.fillRect(0, 0, targetW, targetH);
      jpegCtx.drawImage(img, 0, 0, targetW, targetH);
      const jpegDataUrl = jpegCanvas.toDataURL("image/jpeg", 0.85);
      if (jpegDataUrl.length <= MAX_DATA_URL_LENGTH) {
        return jpegDataUrl;
      }
    }

    throw new Error(
      "Resolusi atau kompleksitas gambar logo terlalu besar. Gunakan logo yang lebih sederhana."
    );
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function LogoSlotUploader({
  id,
  label,
  helperText,
  value,
  isSlotActive,
  onChange,
}: {
  id: string;
  label: string;
  helperText: string;
  value: string;
  isSlotActive: boolean;
  onChange: (nextValue: string) => void;
}) {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const [isProcessing, setIsProcessing] = React.useState(false);

  const handleFileSelected = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    setIsProcessing(true);
    try {
      const dataUrl = await compressLogoFileToDataUrl(file);
      onChange(dataUrl);
    } catch (error: unknown) {
      const msg =
        error instanceof Error
          ? error.message
          : "Gagal memproses gambar logo.";
      await swalError("Logo Tidak Valid", msg);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-xl border p-4 transition-colors",
        isSlotActive
          ? "border-primary/40 bg-primary/5"
          : "border-border bg-muted/20 opacity-75"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-foreground">{label}</p>
          <p className="text-xs text-muted-foreground">{helperText}</p>
        </div>
        <Badge variant={isSlotActive ? "default" : "outline"} className="text-[10px]">
          {isSlotActive ? "Aktif di Kop" : "Tidak Ditampilkan"}
        </Badge>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-card p-1">
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={value}
              alt={label}
              className="h-full w-full object-contain"
            />
          ) : (
            <ImagePlus className="size-6 text-muted-foreground" />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            id={id}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => void handleFileSelected(e)}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isProcessing}
            onClick={() => inputRef.current?.click()}
            className="gap-1.5 bg-card"
          >
            {isProcessing ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <ImagePlus className="size-3.5 text-primary" />
            )}
            <span>{value ? "Ganti Logo" : "Upload Logo"}</span>
          </Button>

          {value && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onChange("")}
              className="gap-1 text-destructive hover:text-destructive"
            >
              <Trash2 className="size-3.5" />
              <span>Hapus</span>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Form pengaturan Profil Madrasah, Kop Surat dinamis (logo kiri/kanan/dua logo),
 * Nomor WhatsApp resmi panitia, dan penanda tangan SK.
 */
export function MadrasahSettingsForm({
  initialSettings,
  onSaved,
}: MadrasahSettingsFormProps) {
  const router = useRouter();
  const {
    register,
    control,
    setValue,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<MadrasahSettingsInput>({
    resolver: zodResolver(madrasahSettingsSchema),
    defaultValues: initialSettings,
  });

  const watchedValues = useWatch({ control });
  const previewSettings: MadrasahSettingsData = {
    namaMadrasah:
      watchedValues.namaMadrasah || DEFAULT_MADRASAH_SETTINGS.namaMadrasah,
    npsn: watchedValues.npsn || DEFAULT_MADRASAH_SETTINGS.npsn,
    alamatMadrasah:
      watchedValues.alamatMadrasah || DEFAULT_MADRASAH_SETTINGS.alamatMadrasah,
    noWaPanitia:
      watchedValues.noWaPanitia || DEFAULT_MADRASAH_SETTINGS.noWaPanitia,
    jamLayanan:
      watchedValues.jamLayanan || DEFAULT_MADRASAH_SETTINGS.jamLayanan,
    tahunAjaranAktif:
      watchedValues.tahunAjaranAktif ||
      DEFAULT_MADRASAH_SETTINGS.tahunAjaranAktif,
    namaKepalaMadrasah:
      watchedValues.namaKepalaMadrasah ||
      DEFAULT_MADRASAH_SETTINGS.namaKepalaMadrasah,
    nipKepalaMadrasah:
      watchedValues.nipKepalaMadrasah ??
      DEFAULT_MADRASAH_SETTINGS.nipKepalaMadrasah,
    namaKetuaPanitia:
      watchedValues.namaKetuaPanitia ||
      DEFAULT_MADRASAH_SETTINGS.namaKetuaPanitia,
    kopBaris1: watchedValues.kopBaris1 ?? "",
    kopBaris2: watchedValues.kopBaris2 ?? "",
    kopKontak: watchedValues.kopKontak ?? "",
    kopPosisiLogo:
      watchedValues.kopPosisiLogo ?? DEFAULT_MADRASAH_SETTINGS.kopPosisiLogo,
    kopPerataanText:
      watchedValues.kopPerataanText ??
      DEFAULT_MADRASAH_SETTINGS.kopPerataanText,
    kopLogoKiriDataUrl: watchedValues.kopLogoKiriDataUrl ?? "",
    kopLogoKananDataUrl: watchedValues.kopLogoKananDataUrl ?? "",
    namaMi01: watchedValues.namaMi01 || DEFAULT_MADRASAH_SETTINGS.namaMi01,
    npsnMi01: watchedValues.npsnMi01 ?? DEFAULT_MADRASAH_SETTINGS.npsnMi01,
    kepalaMi01:
      watchedValues.kepalaMi01 || DEFAULT_MADRASAH_SETTINGS.kepalaMi01,
    nipKepalaMi01:
      watchedValues.nipKepalaMi01 ?? DEFAULT_MADRASAH_SETTINGS.nipKepalaMi01,
    namaMi02: watchedValues.namaMi02 || DEFAULT_MADRASAH_SETTINGS.namaMi02,
    npsnMi02: watchedValues.npsnMi02 ?? DEFAULT_MADRASAH_SETTINGS.npsnMi02,
    kepalaMi02:
      watchedValues.kepalaMi02 || DEFAULT_MADRASAH_SETTINGS.kepalaMi02,
    nipKepalaMi02:
      watchedValues.nipKepalaMi02 ?? DEFAULT_MADRASAH_SETTINGS.nipKepalaMi02,
  };

  const leftActive =
    previewSettings.kopPosisiLogo === "KIRI" ||
    previewSettings.kopPosisiLogo === "KIRI_KANAN";
  const rightActive =
    previewSettings.kopPosisiLogo === "KANAN" ||
    previewSettings.kopPosisiLogo === "KIRI_KANAN";

  const onSubmit = async (values: MadrasahSettingsInput) => {
    swalLoading(
      "Menyimpan Profil & Kop Surat...",
      "Memperbarui kop surat, logo, kontak WhatsApp, dan penanda tangan SK."
    );
    try {
      const response = await updateMadrasahSettingsAction(values);
      swalClose();

      if (!response.success || !response.data) {
        await swalError(
          "Gagal Menyimpan Pengaturan",
          response.error ?? "Gagal memperbarui profil madrasah."
        );
        return;
      }

      reset(response.data);
      onSaved?.(response.data);
      router.refresh();
      await swalSuccess(
        "Profil & Kop Surat Tersimpan!",
        "Tampilan Kop Surat, logo kiri/kanan, dan informasi madrasah telah diperbarui di seluruh surat dan formulir PDF."
      );
    } catch {
      swalClose();
      await swalError(
        "Kendala Sistem",
        "Terjadi gangguan saat menyimpan pengaturan madrasah."
      );
    }
  };

  return (
    <Card className="border-border bg-card shadow-xs">
      <CardHeader className="border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Building2 className="size-5" />
          </div>
          <div>
            <CardTitle className="text-base">
              Profil Madrasah, Kop Surat Dinamis &amp; Penanda Tangan SK
            </CardTitle>
            <CardDescription className="text-xs">
              Pengaturan ini otomatis tampil pada seluruh Kop Surat (Surat
              Sosialisasi TK/RA, Surat Tugas, SK Diterima, Daftar Hadir, Bukti
              Pendaftaran, dan Formulir PDF F4).
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-5">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
          {/* Identitas & Pejabat */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="set-nama-madrasah">Nama Madrasah *</Label>
              <Input
                id="set-nama-madrasah"
                aria-invalid={Boolean(errors.namaMadrasah)}
                {...register("namaMadrasah")}
              />
              {errors.namaMadrasah && (
                <p className="text-xs text-destructive">
                  {errors.namaMadrasah.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-npsn">NPSN Madrasah *</Label>
              <Input
                id="set-npsn"
                aria-invalid={Boolean(errors.npsn)}
                {...register("npsn")}
              />
              {errors.npsn && (
                <p className="text-xs text-destructive">{errors.npsn.message}</p>
              )}
            </div>

            <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
              <Label htmlFor="set-alamat">Alamat Lengkap Madrasah *</Label>
              <Textarea
                id="set-alamat"
                rows={2}
                aria-invalid={Boolean(errors.alamatMadrasah)}
                {...register("alamatMadrasah")}
              />
              {errors.alamatMadrasah && (
                <p className="text-xs text-destructive">
                  {errors.alamatMadrasah.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-wa">Nomor WhatsApp Resmi Panitia *</Label>
              <Input
                id="set-wa"
                placeholder="081234567890 atau 6281234567890"
                aria-invalid={Boolean(errors.noWaPanitia)}
                {...register("noWaPanitia")}
              />
              {errors.noWaPanitia && (
                <p className="text-xs text-destructive">
                  {errors.noWaPanitia.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-jam">Jam Layanan Sekretariat *</Label>
              <Input
                id="set-jam"
                aria-invalid={Boolean(errors.jamLayanan)}
                {...register("jamLayanan")}
              />
              {errors.jamLayanan && (
                <p className="text-xs text-destructive">
                  {errors.jamLayanan.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-ta">Tahun Ajaran Aktif *</Label>
              <Input
                id="set-ta"
                placeholder="2026/2027"
                aria-invalid={Boolean(errors.tahunAjaranAktif)}
                {...register("tahunAjaranAktif")}
              />
              {errors.tahunAjaranAktif && (
                <p className="text-xs text-destructive">
                  {errors.tahunAjaranAktif.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-kepala">
                Kepala Gabungan / Koordinator (Fallback) *
              </Label>
              <Input
                id="set-kepala"
                aria-invalid={Boolean(errors.namaKepalaMadrasah)}
                {...register("namaKepalaMadrasah")}
              />
              <p className="text-[11px] text-muted-foreground">
                Dokumen gabungan otomatis menampilkan Kepala MI 01 &amp; MI 02
                di bawah, atau dapat dipilih per penandatangan saat cetak.
              </p>
              {errors.namaKepalaMadrasah && (
                <p className="text-xs text-destructive">
                  {errors.namaKepalaMadrasah.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-nip-kepala">NIP Kepala Gabungan</Label>
              <Input id="set-nip-kepala" {...register("nipKepalaMadrasah")} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-ketua">
                Nama Ketua Panitia SPMB *
              </Label>
              <Input
                id="set-ketua"
                aria-invalid={Boolean(errors.namaKetuaPanitia)}
                {...register("namaKetuaPanitia")}
              />
              {errors.namaKetuaPanitia && (
                <p className="text-xs text-destructive">
                  {errors.namaKetuaPanitia.message}
                </p>
              )}
            </div>
          </div>

          <Separator />

          {/* Data 2 Lembaga Tujuan Pasca-MATSAMA / MATAMUDA */}
          <div className="space-y-4">
            <div className="flex flex-col gap-1">
              <h3 className="text-sm font-bold text-foreground">
                Identitas 2 Lembaga Tujuan Pasca-MATSAMA / MATAMUDA (MI 01 &amp;
                MI 02)
              </h3>
              <p className="text-xs text-muted-foreground">
                SPMB dilaksanakan terpadu terlebih dahulu. Setelah kegiatan
                MATSAMA/MATAMUDA selesai, murid ditempatkan ke MI 01 atau MI 02
                dan SK Diterima otomatis memakai Kepala Madrasah unit masing-masing.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {/* Unit MI 01 */}
              <div className="space-y-3 rounded-xl border border-primary/25 bg-primary/5 p-4">
                <Badge variant="default">Lembaga Unit 01 (MI 01)</Badge>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="set-nama-mi01">Nama Lembaga MI 01 *</Label>
                    <Input
                      id="set-nama-mi01"
                      aria-invalid={Boolean(errors.namaMi01)}
                      {...register("namaMi01")}
                    />
                    {errors.namaMi01 && (
                      <p className="text-xs text-destructive">
                        {errors.namaMi01.message}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="set-kepala-mi01">
                      Kepala Madrasah MI 01 *
                    </Label>
                    <Input
                      id="set-kepala-mi01"
                      aria-invalid={Boolean(errors.kepalaMi01)}
                      {...register("kepalaMi01")}
                    />
                    {errors.kepalaMi01 && (
                      <p className="text-xs text-destructive">
                        {errors.kepalaMi01.message}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="set-nip-mi01">NIP Kepala MI 01</Label>
                    <Input id="set-nip-mi01" {...register("nipKepalaMi01")} />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="set-npsn-mi01">
                      NPSN MI 01 (Opsional)
                    </Label>
                    <Input
                      id="set-npsn-mi01"
                      placeholder="Kosongkan bila mengikuti NPSN default"
                      {...register("npsnMi01")}
                    />
                  </div>
                </div>
              </div>

              {/* Unit MI 02 */}
              <div className="space-y-3 rounded-xl border border-accent/30 bg-accent/5 p-4">
                <Badge
                  variant="secondary"
                  className="bg-accent text-accent-foreground"
                >
                  Lembaga Unit 02 (MI 02)
                </Badge>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="set-nama-mi02">Nama Lembaga MI 02 *</Label>
                    <Input
                      id="set-nama-mi02"
                      aria-invalid={Boolean(errors.namaMi02)}
                      {...register("namaMi02")}
                    />
                    {errors.namaMi02 && (
                      <p className="text-xs text-destructive">
                        {errors.namaMi02.message}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="set-kepala-mi02">
                      Kepala Madrasah MI 02 *
                    </Label>
                    <Input
                      id="set-kepala-mi02"
                      aria-invalid={Boolean(errors.kepalaMi02)}
                      {...register("kepalaMi02")}
                    />
                    {errors.kepalaMi02 && (
                      <p className="text-xs text-destructive">
                        {errors.kepalaMi02.message}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="set-nip-mi02">NIP Kepala MI 02</Label>
                    <Input id="set-nip-mi02" {...register("nipKepalaMi02")} />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="set-npsn-mi02">
                      NPSN MI 02 (Opsional)
                    </Label>
                    <Input
                      id="set-npsn-mi02"
                      placeholder="Kosongkan bila mengikuti NPSN default"
                      {...register("npsnMi02")}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <Separator />

          {/* Bagian Kop Surat Dinamis */}
          <div className="space-y-4">
            <div className="flex flex-col gap-1">
              <h3 className="text-sm font-bold text-foreground">
                Kustomisasi Kop Surat &amp; Posisi Logo
              </h3>
              <p className="text-xs text-muted-foreground">
                Atur teks kop dan pilih apakah menggunakan logo kiri, logo kanan,
                dua logo sekaligus (kiri &amp; kanan), atau tanpa logo.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="set-kop-baris1">
                  Baris 1 Kop (Instansi / Yayasan)
                </Label>
                <Input
                  id="set-kop-baris1"
                  placeholder="Contoh: KEMENTERIAN AGAMA RI / LP MA'ARIF NU"
                  {...register("kopBaris1")}
                />
                {errors.kopBaris1 && (
                  <p className="text-xs text-destructive">
                    {errors.kopBaris1.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="set-kop-baris2">
                  Baris 2 Kop (Unit / Panitia)
                </Label>
                <Input
                  id="set-kop-baris2"
                  placeholder="Contoh: PANITIA SPMB"
                  {...register("kopBaris2")}
                />
                {errors.kopBaris2 && (
                  <p className="text-xs text-destructive">
                    {errors.kopBaris2.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="set-kop-kontak">
                  Kontak / Email / Website di Kop (Opsional)
                </Label>
                <Input
                  id="set-kop-kontak"
                  placeholder="Email: info@madrasah.sch.id | Telp: (0286)..."
                  {...register("kopKontak")}
                />
                {errors.kopKontak && (
                  <p className="text-xs text-destructive">
                    {errors.kopKontak.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="set-kop-posisi">Posisi Logo Kop Surat</Label>
                <Select
                  value={previewSettings.kopPosisiLogo}
                  onValueChange={(val) =>
                    setValue(
                      "kopPosisiLogo",
                      val as KopPosisiLogo,
                      { shouldDirty: true }
                    )
                  }
                >
                  <SelectTrigger id="set-kop-posisi" className="w-full">
                    <SelectValue placeholder="Pilih posisi logo" />
                  </SelectTrigger>
                  <SelectContent>
                    {KOP_POSISI_LOGO_VALUES.map((mode) => (
                      <SelectItem key={mode} value={mode}>
                        {KOP_POSISI_LABELS[mode]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="set-kop-align">Perataan Teks Kop Surat</Label>
                <Select
                  value={previewSettings.kopPerataanText}
                  onValueChange={(val) =>
                    setValue(
                      "kopPerataanText",
                      val as KopPerataanText,
                      { shouldDirty: true }
                    )
                  }
                >
                  <SelectTrigger id="set-kop-align" className="w-full">
                    <SelectValue placeholder="Pilih perataan teks" />
                  </SelectTrigger>
                  <SelectContent>
                    {KOP_PERATAAN_TEXT_VALUES.map((align) => (
                      <SelectItem key={align} value={align}>
                        {KOP_PERATAAN_LABELS[align]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Upload Dua Logo (Kiri & Kanan) */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <LogoSlotUploader
                id="upload-kop-logo-kiri"
                label="Logo Kiri Kop Surat"
                helperText="Mis. Logo Kementerian Agama / LP Ma'arif / Logo Yayasan (PNG transparan disarankan)"
                value={previewSettings.kopLogoKiriDataUrl}
                isSlotActive={leftActive}
                onChange={(nextVal) =>
                  setValue("kopLogoKiriDataUrl", nextVal, { shouldDirty: true })
                }
              />

              <LogoSlotUploader
                id="upload-kop-logo-kanan"
                label="Logo Kanan Kop Surat"
                helperText="Mis. Logo Madrasah atau Logo SPMB (aktif jika memilih Logo Kanan atau 2 Logo)"
                value={previewSettings.kopLogoKananDataUrl}
                isSlotActive={rightActive}
                onChange={(nextVal) =>
                  setValue("kopLogoKananDataUrl", nextVal, {
                    shouldDirty: true,
                  })
                }
              />
            </div>
            {(errors.kopLogoKiriDataUrl || errors.kopLogoKananDataUrl) && (
              <div className="space-y-1 text-xs text-destructive">
                {errors.kopLogoKiriDataUrl && (
                  <p>{errors.kopLogoKiriDataUrl.message}</p>
                )}
                {errors.kopLogoKananDataUrl && (
                  <p>{errors.kopLogoKananDataUrl.message}</p>
                )}
              </div>
            )}

            {/* Live Preview Kop Surat */}
            <div className="space-y-2 rounded-xl border border-dashed border-primary/40 bg-background p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                  <Eye className="size-3.5" />
                  <span>Pratinjau Langsung Kop Surat</span>
                </div>
                <span className="text-[11px] text-muted-foreground">
                  {KOP_POSISI_LABELS[previewSettings.kopPosisiLogo]} •{" "}
                  {KOP_PERATAAN_LABELS[previewSettings.kopPerataanText]}
                </span>
              </div>

              <div className="rounded-lg border border-border bg-card p-4 sm:p-6">
                <MadrasahKopSurat
                  settings={previewSettings}
                  subtitle={`Tahun Ajaran ${previewSettings.tahunAjaranAktif} • WA Panitia: ${previewSettings.noWaPanitia}`}
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={isSubmitting} className="gap-2">
              {isSubmitting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              <span>Simpan Profil &amp; Kop Surat</span>
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
