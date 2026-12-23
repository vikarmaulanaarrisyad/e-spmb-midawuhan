"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  ArrowLeft,
  CalendarRange,
  CheckCircle2,
  FileSpreadsheet,
  FileUp,
  Loader2,
  MapPin,
  Plus,
  Save,
  Send,
  User,
  Users,
} from "lucide-react";
import type { JenisDokumen } from "@/generated/prisma/client";
import {
  createPendaftarByAdminAction,
  updatePendaftarEmisAction,
} from "@/features/pendaftar-admin/actions";
import { ImportPendaftarDialog } from "@/features/pendaftar-admin/components/import-pendaftar-dialog";
import type { AdminWaveOption } from "@/features/pendaftar-admin/repository";
import {
  EMIS_CITA_CITA_OPTIONS,
  EMIS_HOBI_OPTIONS,
  EMIS_JARAK_OPTIONS,
  EMIS_PEKERJAAN_OPTIONS,
  EMIS_PENDIDIKAN_OPTIONS,
  EMIS_PENGHASILAN_OPTIONS,
  EMIS_STATUS_ORTU_OPTIONS,
  EMIS_TINGGAL_DENGAN_OPTIONS,
  EMIS_TRANSPORTASI_OPTIONS,
  adminOptionalFilesSchema,
  adminPendaftarEmisSchema,
  type AdminPendaftarEmisInput,
} from "@/features/pendaftar-admin/schema";
import type { AdminPendaftarEditData } from "@/features/pendaftar-admin/service";
import { swalClose, swalError, swalLoading, swalSuccess } from "@/lib/swal";
import { FileDropzone } from "@/components/molecules/file-dropzone";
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
import { Printer as PdfPrinterIcon } from "lucide-react";
import type { MadrasahSettingsData } from "@/features/pengaturan/schema";
import { getPendaftarPdfDataAction } from "@/features/pendaftar-admin/actions";
import {
  downloadBlankFormulirSpmbPdf,
  downloadPrefilledFormulirSpmbPdf,
} from "@/features/pendaftar-admin/pdf-form";

export interface AdminPendaftarEmisFormProps {
  waves: AdminWaveOption[];
  editData?: AdminPendaftarEditData | null;
  canVerify?: boolean;
  madrasahSettings?: MadrasahSettingsData;
}

interface OptionalFileState {
  kartuKeluarga: File | null;
  aktaKelahiran: File | null;
  pasFoto: File | null;
  ijazahTkRa: File | null;
  kipPkhKks: File | null;
}

const EMPTY_OPTION_VALUE = "__EMPTY__";

function SelectWithEmptyOption({
  id,
  value,
  onChange,
  placeholder,
  options,
}: {
  id: string;
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  options: readonly string[];
}) {
  const mergedOptions =
    value && !options.includes(value) ? [value, ...options] : options;

  return (
    <Select
      value={value || EMPTY_OPTION_VALUE}
      onValueChange={(next) =>
        onChange(next === EMPTY_OPTION_VALUE ? "" : next)
      }
    >
      <SelectTrigger id={id} className="w-full bg-background">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={EMPTY_OPTION_VALUE}>— Pilih —</SelectItem>
        {mergedOptions.map((opt) => (
          <SelectItem key={opt} value={opt}>
            {opt}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function getDefaultValues(
  waves: AdminWaveOption[],
  editData?: AdminPendaftarEditData | null,
  canVerify = true
): AdminPendaftarEmisInput {
  if (editData) {
    return editData.values;
  }

  const defaultWaveId =
    waves.find((w) => w.isActive)?.id ?? waves[0]?.id ?? "";

  return {
    gelombangId: defaultWaveId,
    status: canVerify ? "TERVERIFIKASI" : "DRAFT",
    catatanVerifikasi: "",
    namaLengkap: "",
    nik: "",
    nisn: "",
    noKk: "",
    noAktaLahir: "",
    tempatLahir: "",
    tanggalLahir: "",
    jenisKelamin: "LAKI_LAKI",
    agama: "Islam",
    kewarganegaraan: "WNI",
    anakKe: "",
    jumlahSaudara: "",
    citaCita: "",
    hobi: "",
    tinggalDengan: "Orang Tua Kandung",
    jarakKeSekolah: "",
    transportasi: "",
    asalSekolah: "",
    npsnAsal: "",
    noKip: "",
    alamat: "",
    rt: "",
    rw: "",
    desaKelurahan: "",
    kecamatan: "",
    kabupaten: "",
    provinsi: "Jawa Tengah",
    kodePos: "",
    namaKepalaKeluarga: "",
    namaAyah: "",
    statusAyah: "Masih Hidup",
    nikAyah: "",
    tempatLahirAyah: "",
    tanggalLahirAyah: "",
    pendidikanAyah: "",
    pekerjaanAyah: "",
    penghasilanAyah: "",
    namaIbu: "",
    statusIbu: "Masih Hidup",
    nikIbu: "",
    tempatLahirIbu: "",
    tanggalLahirIbu: "",
    pendidikanIbu: "",
    pekerjaanIbu: "",
    penghasilanIbu: "",
    namaWali: "",
    nikWali: "",
    hubunganWali: "",
    pendidikanWali: "",
    pekerjaanWali: "",
    penghasilanWali: "",
    noHpWa: "",
    emailOrtu: "",
  };
}

/**
 * Form input & edit lengkap data calon murid baru sesuai EMIS 4.0 Kemenag & Kartu Keluarga (KK)
 * untuk akun Panitia & Superadmin.
 */
export function AdminPendaftarEmisForm({
  waves,
  editData,
  canVerify = true,
  madrasahSettings,
}: AdminPendaftarEmisFormProps) {
  const router = useRouter();
  const isEditMode = Boolean(editData);

  const [files, setFiles] = React.useState<OptionalFileState>({
    kartuKeluarga: null,
    aktaKelahiran: null,
    pasFoto: null,
    ijazahTkRa: null,
    kipPkhKks: null,
  });
  const [fileError, setFileError] = React.useState<string | null>(null);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [importOpen, setImportOpen] = React.useState(false);
  const [importFeedback, setImportFeedback] = React.useState<string | null>(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = React.useState(false);
  const [savedSuccess, setSavedSuccess] = React.useState<{
    nomorPendaftaran: string;
    namaLengkap: string;
  } | null>(null);

  const handleDownloadBlankFormPdf = () => {
    downloadBlankFormulirSpmbPdf(madrasahSettings);
  };

  const handleDownloadPrefilledFormPdf = async () => {
    if (!editData?.id) {
      return;
    }
    setIsDownloadingPdf(true);
    swalLoading(
      "Menyiapkan Formulir PDF...",
      "Menyusun formulir SPMB lengkap sesuai biodata EMIS 4.0 & Kartu Keluarga."
    );
    try {
      const response = await getPendaftarPdfDataAction([editData.id]);
      swalClose();
      if (!response.success || !response.data || response.data.length === 0) {
        await swalError(
          "Gagal Membuat PDF",
          response.error ?? "Data formulir pendaftar tidak ditemukan."
        );
        return;
      }
      downloadPrefilledFormulirSpmbPdf(response.data, madrasahSettings);
      await swalSuccess(
        "Formulir PDF Siap",
        `Formulir SPMB ${response.data[0]?.namaLengkap ?? ""} berhasil diunduh.`
      );
    } catch {
      swalClose();
      await swalError(
        "Kendala Pembuatan PDF",
        "Terjadi kendala saat menyusun file PDF formulir SPMB."
      );
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const {
    register,
    control,
    handleSubmit,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AdminPendaftarEmisInput>({
    resolver: zodResolver(adminPendaftarEmisSchema),
    defaultValues: getDefaultValues(waves, editData, canVerify),
  });

  const existingDocsByJenis = React.useMemo(() => {
    const map = new Map<JenisDokumen, string>();
    for (const doc of editData?.existingDokumen ?? []) {
      map.set(doc.jenis, doc.namaFile);
    }
    return map;
  }, [editData]);

  const onSubmit = async (values: AdminPendaftarEmisInput) => {
    setSubmitError(null);
    setFileError(null);
    setSavedSuccess(null);

    const parsedFiles = adminOptionalFilesSchema.safeParse(files);
    if (!parsedFiles.success) {
      setFileError(
        parsedFiles.error.issues[0]?.message ??
          "Berkas unggahan tidak valid (maks. 2 MB)."
      );
      return;
    }

    const formData = new FormData();
    (
      Object.entries(values) as Array<[keyof AdminPendaftarEmisInput, string]>
    ).forEach(([key, value]) => {
      formData.append(key, value ?? "");
    });

    if (parsedFiles.data.kartuKeluarga) {
      formData.append("kartuKeluarga", parsedFiles.data.kartuKeluarga);
    }
    if (parsedFiles.data.aktaKelahiran) {
      formData.append("aktaKelahiran", parsedFiles.data.aktaKelahiran);
    }
    if (parsedFiles.data.pasFoto) {
      formData.append("pasFoto", parsedFiles.data.pasFoto);
    }
    if (parsedFiles.data.ijazahTkRa) {
      formData.append("ijazahTkRa", parsedFiles.data.ijazahTkRa);
    }
    if (parsedFiles.data.kipPkhKks) {
      formData.append("kipPkhKks", parsedFiles.data.kipPkhKks);
    }

    swalLoading(
      isEditMode ? "Menyimpan Perubahan EMIS..." : "Menyimpan Data Murid...",
      "Memproses biodata EMIS 4.0 dan berkas calon murid."
    );

    try {
      const response = editData
        ? await updatePendaftarEmisAction(editData.id, formData)
        : await createPendaftarByAdminAction(formData);

      swalClose();

      if (!response.success || !response.data) {
        const errMsg = response.error ?? "Gagal menyimpan data pendaftar.";
        setSubmitError(errMsg);
        window.scrollTo({ top: 0, behavior: "smooth" });
        await swalError("Gagal Menyimpan Data", errMsg);
        return;
      }

      setSavedSuccess({
        nomorPendaftaran: response.data.nomorPendaftaran,
        namaLengkap: response.data.namaLengkap,
      });
      setFiles({
        kartuKeluarga: null,
        aktaKelahiran: null,
        pasFoto: null,
        ijazahTkRa: null,
        kipPkhKks: null,
      });

      if (!isEditMode) {
        reset(getDefaultValues(waves, null, canVerify));
      }
      router.refresh();
      window.scrollTo({ top: 0, behavior: "smooth" });
      await swalSuccess(
        isEditMode ? "Data EMIS Diperbarui!" : "Murid Baru Tersimpan!",
        `${response.data.namaLengkap} (${response.data.nomorPendaftaran})`
      );
    } catch {
      swalClose();
      const fallback = "Terjadi kendala saat menyimpan data EMIS.";
      setSubmitError(fallback);
      await swalError("Kendala Sistem", fallback);
    }
  };

  const handleTeacherStatusSubmit = (
    targetStatus: "DRAFT" | "MENUNGGU_VERIFIKASI"
  ) => {
    setValue("status", targetStatus);
    void handleSubmit((values) =>
      onSubmit({ ...values, status: targetStatus })
    )();
  };

  const handleFormSubmitEvent = (event: React.FormEvent<HTMLFormElement>) => {
    if (!canVerify) {
      event.preventDefault();
      handleTeacherStatusSubmit("MENUNGGU_VERIFIKASI");
      return;
    }
    void handleSubmit(onSubmit)(event);
  };

  if (waves.length === 0) {
    return (
      <Card className="border-border bg-card">
        <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
          <AlertCircle className="size-8 text-accent" />
          <p className="text-sm font-semibold text-foreground">
            Belum Ada Gelombang Pendaftaran
          </p>
          <p className="max-w-md text-xs text-muted-foreground">
            Buat minimal 1 gelombang pendaftaran terlebih dahulu sebelum
            menginput data murid baru.
          </p>
          <Button asChild size="sm">
            <Link href="/admin/gelombang">Kelola Gelombang &amp; Kuota</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <form onSubmit={handleFormSubmitEvent} className="space-y-6" noValidate>
      {editData &&
        (editData.values.status === "PERLU_PERBAIKAN" ||
          editData.values.status === "DITOLAK") && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-xl border border-accent/40 bg-accent/10 p-4 text-xs"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-accent" />
            <div className="space-y-1">
              <p className="font-semibold text-accent">
                Catatan Pengembalian dari Tim Verifikator:
              </p>
              <p className="text-foreground">
                {editData.values.catatanVerifikasi ||
                  "Mohon periksa dan lengkapi kembali data calon murid beserta berkas pendukungnya, lalu klik Simpan & Ajukan Ulang ke Verifikator."}
              </p>
            </div>
          </div>
        )}

      {submitError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{submitError}</span>
        </div>
      )}

      {savedSuccess && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-xl border border-primary/40 bg-primary/10 p-4 text-xs sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-primary" />
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-primary">
                {isEditMode
                  ? "Data EMIS Murid Berhasil Diperbarui!"
                  : "Murid Baru Berhasil Didaftarkan!"}
              </p>
              <p className="text-foreground">
                No. Pendaftaran:{" "}
                <span className="font-mono font-bold">
                  {savedSuccess.nomorPendaftaran}
                </span>{" "}
                — {savedSuccess.namaLengkap}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" asChild>
              <Link href="/admin/pendaftar">Lihat Data Pendaftar</Link>
            </Button>
            {!isEditMode && (
              <Button
                type="button"
                size="sm"
                onClick={() => setSavedSuccess(null)}
              >
                <Plus className="size-3.5" />
                <span>Input Murid Lagi</span>
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Bagian 1: Gelombang & Status */}
      <Card className="border-border bg-card shadow-xs">
        <CardHeader className="border-b border-border pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <CalendarRange className="size-4" />
              </div>
              <div>
                <CardTitle className="text-base">
                  1. Gelombang &amp; Status Pendaftaran
                </CardTitle>
                <CardDescription className="text-xs">
                  Pilih gelombang pendaftaran dan status awal berkas calon
                  murid.
                </CardDescription>
              </div>
            </div>
            {editData && (
              <Badge variant="outline" className="font-mono text-primary">
                {editData.nomorPendaftaran}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 pt-5 md:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="emis-gelombang">
              Gelombang Pendaftaran <span className="text-destructive">*</span>
            </Label>
            <Controller
              name="gelombangId"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="emis-gelombang" className="w-full">
                    <SelectValue placeholder="Pilih gelombang" />
                  </SelectTrigger>
                  <SelectContent>
                    {waves.map((wave) => (
                      <SelectItem key={wave.id} value={wave.id}>
                        {wave.nama} ({wave.tahunAjaran}) — Sisa{" "}
                        {Math.max(0, wave.kuota - wave.terisiKuota)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.gelombangId && (
              <p className="text-xs text-destructive">
                {errors.gelombangId.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="emis-status">
              Status Pendaftaran <span className="text-destructive">*</span>
            </Label>
            <Controller
              name="status"
              control={control}
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={!canVerify}
                >
                  <SelectTrigger id="emis-status" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="DRAFT">
                      Draft (Belum Diajukan)
                    </SelectItem>
                    <SelectItem value="MENUNGGU_VERIFIKASI">
                      Menunggu Verifikasi (Diajukan)
                    </SelectItem>
                    <SelectItem value="PERLU_PERBAIKAN">
                      Perlu Perbaikan (Dikembalikan)
                    </SelectItem>
                    <SelectItem value="TERVERIFIKASI">
                      Valid (Terverifikasi)
                    </SelectItem>
                    <SelectItem value="DITERIMA">
                      Diterima (Tahap Berikutnya)
                    </SelectItem>
                    <SelectItem value="DITOLAK">Ditolak</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
            {!canVerify && (
              <p className="text-[11px] text-muted-foreground">
                Diperlukan izin Verifikasi Berkas untuk mengubah status.
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="emis-catatan">Catatan Panitia (Opsional)</Label>
            <Input
              id="emis-catatan"
              disabled={!canVerify}
              placeholder="Contoh: Diinput langsung oleh panitia dari KK asli"
              aria-invalid={Boolean(errors.catatanVerifikasi)}
              {...register("catatanVerifikasi")}
            />
            {errors.catatanVerifikasi && (
              <p className="text-xs text-destructive">
                {errors.catatanVerifikasi.message}
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Bagian 2: Identitas Calon Murid (KK & EMIS 4.0) */}
      <Card className="border-border bg-card shadow-xs">
        <CardHeader className="border-b border-border pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <User className="size-4" />
            </div>
            <div>
              <CardTitle className="text-base">
                2. Identitas Calon Murid (Sesuai KK &amp; EMIS 4.0)
              </CardTitle>
              <CardDescription className="text-xs">
                Isian lengkap biodata siswa sesuai Kartu Keluarga, Akta
                Kelahiran, dan kolom EMIS Kemenag.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 pt-5 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="emis-nama">
              Nama Lengkap Murid <span className="text-destructive">*</span>
            </Label>
            <Input
              id="emis-nama"
              placeholder="Sesuai Akta Kelahiran & KK"
              aria-invalid={Boolean(errors.namaLengkap)}
              {...register("namaLengkap")}
            />
            {errors.namaLengkap && (
              <p className="text-xs text-destructive">
                {errors.namaLengkap.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="emis-jk">
              Jenis Kelamin <span className="text-destructive">*</span>
            </Label>
            <Controller
              name="jenisKelamin"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="emis-jk" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="LAKI_LAKI">Laki-laki</SelectItem>
                    <SelectItem value="PEREMPUAN">Perempuan</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="emis-nik">
              NIK Siswa (16 Digit) <span className="text-destructive">*</span>
            </Label>
            <Input
              id="emis-nik"
              inputMode="numeric"
              maxLength={16}
              placeholder="3304xxxxxxxxxxxx"
              aria-invalid={Boolean(errors.nik)}
              {...register("nik")}
            />
            {errors.nik && (
              <p className="text-xs text-destructive">{errors.nik.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="emis-nokk">
              Nomor Kartu Keluarga (16 Digit){" "}
              <span className="text-destructive">*</span>
            </Label>
            <Input
              id="emis-nokk"
              inputMode="numeric"
              maxLength={16}
              placeholder="3304xxxxxxxxxxxx"
              aria-invalid={Boolean(errors.noKk)}
              {...register("noKk")}
            />
            {errors.noKk && (
              <p className="text-xs text-destructive">{errors.noKk.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="emis-nisn">NISN (10 Digit, jika ada)</Label>
            <Input
              id="emis-nisn"
              inputMode="numeric"
              maxLength={10}
              placeholder="01xxxxxxxx"
              aria-invalid={Boolean(errors.nisn)}
              {...register("nisn")}
            />
            {errors.nisn && (
              <p className="text-xs text-destructive">{errors.nisn.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="emis-tempat-lahir">
              Tempat Lahir <span className="text-destructive">*</span>
            </Label>
            <Input
              id="emis-tempat-lahir"
              placeholder="Contoh: Banjarnegara"
              aria-invalid={Boolean(errors.tempatLahir)}
              {...register("tempatLahir")}
            />
            {errors.tempatLahir && (
              <p className="text-xs text-destructive">
                {errors.tempatLahir.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="emis-tgl-lahir">
              Tanggal Lahir <span className="text-destructive">*</span>
            </Label>
            <Input
              id="emis-tgl-lahir"
              type="date"
              aria-invalid={Boolean(errors.tanggalLahir)}
              {...register("tanggalLahir")}
            />
            {errors.tanggalLahir && (
              <p className="text-xs text-destructive">
                {errors.tanggalLahir.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="emis-akta">No. Akta Kelahiran</Label>
            <Input
              id="emis-akta"
              placeholder="Contoh: 3304-LU-xxxxxx"
              {...register("noAktaLahir")}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="emis-agama">Agama</Label>
            <Input id="emis-agama" {...register("agama")} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="emis-wn">Kewarganegaraan</Label>
            <Input id="emis-wn" {...register("kewarganegaraan")} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="emis-anak-ke">Anak ke-</Label>
              <Input
                id="emis-anak-ke"
                inputMode="numeric"
                placeholder="1"
                aria-invalid={Boolean(errors.anakKe)}
                {...register("anakKe")}
              />
              {errors.anakKe && (
                <p className="text-xs text-destructive">
                  {errors.anakKe.message}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="emis-saudara">Jml Saudara</Label>
              <Input
                id="emis-saudara"
                inputMode="numeric"
                placeholder="2"
                aria-invalid={Boolean(errors.jumlahSaudara)}
                {...register("jumlahSaudara")}
              />
              {errors.jumlahSaudara && (
                <p className="text-xs text-destructive">
                  {errors.jumlahSaudara.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="emis-tinggal">Tinggal Bersama</Label>
            <Controller
              name="tinggalDengan"
              control={control}
              render={({ field }) => (
                <SelectWithEmptyOption
                  id="emis-tinggal"
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="Pilih status tinggal"
                  options={EMIS_TINGGAL_DENGAN_OPTIONS}
                />
              )}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="emis-jarak">Jarak ke Madrasah</Label>
            <Controller
              name="jarakKeSekolah"
              control={control}
              render={({ field }) => (
                <SelectWithEmptyOption
                  id="emis-jarak"
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="Pilih jarak"
                  options={EMIS_JARAK_OPTIONS}
                />
              )}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="emis-transport">Moda Transportasi</Label>
            <Controller
              name="transportasi"
              control={control}
              render={({ field }) => (
                <SelectWithEmptyOption
                  id="emis-transport"
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="Pilih transportasi"
                  options={EMIS_TRANSPORTASI_OPTIONS}
                />
              )}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="emis-cita">Cita-Cita</Label>
            <Controller
              name="citaCita"
              control={control}
              render={({ field }) => (
                <SelectWithEmptyOption
                  id="emis-cita"
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="Pilih cita-cita"
                  options={EMIS_CITA_CITA_OPTIONS}
                />
              )}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="emis-hobi">Hobi</Label>
            <Controller
              name="hobi"
              control={control}
              render={({ field }) => (
                <SelectWithEmptyOption
                  id="emis-hobi"
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="Pilih hobi"
                  options={EMIS_HOBI_OPTIONS}
                />
              )}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="emis-kip">No. KIP / PKH / KKS (Jika ada)</Label>
            <Input
              id="emis-kip"
              placeholder="Opsional"
              {...register("noKip")}
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="emis-asal">Asal TK / RA / PAUD</Label>
            <Input
              id="emis-asal"
              placeholder="Contoh: RA Bustanul Huda Dawuhan"
              {...register("asalSekolah")}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="emis-npsn">NPSN TK/RA Asal (8 Digit)</Label>
            <Input
              id="emis-npsn"
              inputMode="numeric"
              maxLength={8}
              placeholder="Opsional"
              aria-invalid={Boolean(errors.npsnAsal)}
              {...register("npsnAsal")}
            />
            {errors.npsnAsal && (
              <p className="text-xs text-destructive">
                {errors.npsnAsal.message}
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Bagian 3: Alamat Lengkap Sesuai Kartu Keluarga (KK) */}
      <Card className="border-border bg-card shadow-xs">
        <CardHeader className="border-b border-border pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <MapPin className="size-4" />
            </div>
            <div>
              <CardTitle className="text-base">
                3. Alamat Tempat Tinggal (Sesuai Kartu Keluarga)
              </CardTitle>
              <CardDescription className="text-xs">
                Isi rincian Dusun/Jalan, RT/RW, Desa, Kecamatan, Kabupaten,
                Provinsi, dan Kode Pos sesuai KK.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5 sm:col-span-2 lg:col-span-4">
            <Label htmlFor="emis-alamat">
              Alamat Dusun / Jalan / Dukuh{" "}
              <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="emis-alamat"
              rows={2}
              placeholder="Contoh: Dusun Dawuhan Krajan"
              aria-invalid={Boolean(errors.alamat)}
              {...register("alamat")}
            />
            {errors.alamat && (
              <p className="text-xs text-destructive">
                {errors.alamat.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="emis-rt">RT</Label>
              <Input
                id="emis-rt"
                inputMode="numeric"
                maxLength={3}
                placeholder="001"
                aria-invalid={Boolean(errors.rt)}
                {...register("rt")}
              />
              {errors.rt && (
                <p className="text-xs text-destructive">{errors.rt.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="emis-rw">RW</Label>
              <Input
                id="emis-rw"
                inputMode="numeric"
                maxLength={3}
                placeholder="002"
                aria-invalid={Boolean(errors.rw)}
                {...register("rw")}
              />
              {errors.rw && (
                <p className="text-xs text-destructive">{errors.rw.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="emis-desa">Desa / Kelurahan</Label>
            <Input
              id="emis-desa"
              placeholder="Contoh: Dawuhan"
              {...register("desaKelurahan")}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="emis-kec">Kecamatan</Label>
            <Input
              id="emis-kec"
              placeholder="Contoh: Wanayasa"
              {...register("kecamatan")}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="emis-kab">Kabupaten / Kota</Label>
            <Input
              id="emis-kab"
              placeholder="Contoh: Banjarnegara"
              {...register("kabupaten")}
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2 lg:col-span-2">
            <Label htmlFor="emis-prov">Provinsi</Label>
            <Input
              id="emis-prov"
              placeholder="Contoh: Jawa Tengah"
              {...register("provinsi")}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="emis-kodepos">Kode Pos (5 Digit)</Label>
            <Input
              id="emis-kodepos"
              inputMode="numeric"
              maxLength={5}
              placeholder="53457"
              aria-invalid={Boolean(errors.kodePos)}
              {...register("kodePos")}
            />
            {errors.kodePos && (
              <p className="text-xs text-destructive">
                {errors.kodePos.message}
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Bagian 4: Data Orang Tua & Wali (Sesuai KK & EMIS 4.0) */}
      <Card className="border-border bg-card shadow-xs">
        <CardHeader className="border-b border-border pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-accent/15 text-accent">
              <Users className="size-4" />
            </div>
            <div>
              <CardTitle className="text-base">
                4. Data Kepala Keluarga, Orang Tua &amp; Wali (Sesuai KK &amp;
                EMIS 4.0)
              </CardTitle>
              <CardDescription className="text-xs">
                Lengkapi NIK, tempat/tanggal lahir, pendidikan, pekerjaan, dan
                penghasilan orang tua sesuai Kartu Keluarga.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6 pt-5">
          {/* Kepala Keluarga & Kontak */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="emis-kk-kepala">Nama Kepala Keluarga (KK)</Label>
              <Input
                id="emis-kk-kepala"
                placeholder="Sesuai baris atas Kartu Keluarga"
                {...register("namaKepalaKeluarga")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="emis-wa">
                No. HP / WhatsApp Aktif{" "}
                <span className="text-destructive">*</span>
              </Label>
              <Input
                id="emis-wa"
                type="tel"
                inputMode="tel"
                placeholder="081234567890"
                aria-invalid={Boolean(errors.noHpWa)}
                {...register("noHpWa")}
              />
              {errors.noHpWa && (
                <p className="text-xs text-destructive">
                  {errors.noHpWa.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="emis-email">Email Orang Tua (Opsional)</Label>
              <Input
                id="emis-email"
                type="email"
                placeholder="email@contoh.com"
                aria-invalid={Boolean(errors.emailOrtu)}
                {...register("emailOrtu")}
              />
              {errors.emailOrtu && (
                <p className="text-xs text-destructive">
                  {errors.emailOrtu.message}
                </p>
              )}
            </div>
          </div>

          <Separator />

          {/* Data Ayah */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold tracking-wider text-primary uppercase">
              A. Data Ayah Kandung
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="emis-ayah-nama">
                  Nama Ayah Kandung <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="emis-ayah-nama"
                  placeholder="Sesuai KK"
                  aria-invalid={Boolean(errors.namaAyah)}
                  {...register("namaAyah")}
                />
                {errors.namaAyah && (
                  <p className="text-xs text-destructive">
                    {errors.namaAyah.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="emis-ayah-status">Status Ayah</Label>
                <Controller
                  name="statusAyah"
                  control={control}
                  render={({ field }) => (
                    <SelectWithEmptyOption
                      id="emis-ayah-status"
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="Pilih status"
                      options={EMIS_STATUS_ORTU_OPTIONS}
                    />
                  )}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="emis-ayah-nik">NIK Ayah (16 Digit)</Label>
                <Input
                  id="emis-ayah-nik"
                  inputMode="numeric"
                  maxLength={16}
                  placeholder="3304xxxxxxxxxxxx"
                  aria-invalid={Boolean(errors.nikAyah)}
                  {...register("nikAyah")}
                />
                {errors.nikAyah && (
                  <p className="text-xs text-destructive">
                    {errors.nikAyah.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="emis-ayah-tmplahir">Tempat Lahir Ayah</Label>
                <Input
                  id="emis-ayah-tmplahir"
                  placeholder="Kabupaten/Kota"
                  {...register("tempatLahirAyah")}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="emis-ayah-tgllahir">Tanggal Lahir Ayah</Label>
                <Input
                  id="emis-ayah-tgllahir"
                  type="date"
                  aria-invalid={Boolean(errors.tanggalLahirAyah)}
                  {...register("tanggalLahirAyah")}
                />
                {errors.tanggalLahirAyah && (
                  <p className="text-xs text-destructive">
                    {errors.tanggalLahirAyah.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="emis-ayah-pend">Pendidikan Ayah</Label>
                <Controller
                  name="pendidikanAyah"
                  control={control}
                  render={({ field }) => (
                    <SelectWithEmptyOption
                      id="emis-ayah-pend"
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="Pilih pendidikan"
                      options={EMIS_PENDIDIKAN_OPTIONS}
                    />
                  )}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="emis-ayah-pek">Pekerjaan Ayah</Label>
                <Controller
                  name="pekerjaanAyah"
                  control={control}
                  render={({ field }) => (
                    <SelectWithEmptyOption
                      id="emis-ayah-pek"
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="Pilih pekerjaan"
                      options={EMIS_PEKERJAAN_OPTIONS}
                    />
                  )}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="emis-ayah-gaji">
                  Penghasilan Bulanan Ayah
                </Label>
                <Controller
                  name="penghasilanAyah"
                  control={control}
                  render={({ field }) => (
                    <SelectWithEmptyOption
                      id="emis-ayah-gaji"
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="Pilih rentang penghasilan"
                      options={EMIS_PENGHASILAN_OPTIONS}
                    />
                  )}
                />
              </div>
            </div>
          </div>

          <Separator />

          {/* Data Ibu */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold tracking-wider text-primary uppercase">
              B. Data Ibu Kandung
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="emis-ibu-nama">
                  Nama Ibu Kandung <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="emis-ibu-nama"
                  placeholder="Sesuai KK"
                  aria-invalid={Boolean(errors.namaIbu)}
                  {...register("namaIbu")}
                />
                {errors.namaIbu && (
                  <p className="text-xs text-destructive">
                    {errors.namaIbu.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="emis-ibu-status">Status Ibu</Label>
                <Controller
                  name="statusIbu"
                  control={control}
                  render={({ field }) => (
                    <SelectWithEmptyOption
                      id="emis-ibu-status"
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="Pilih status"
                      options={EMIS_STATUS_ORTU_OPTIONS}
                    />
                  )}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="emis-ibu-nik">NIK Ibu (16 Digit)</Label>
                <Input
                  id="emis-ibu-nik"
                  inputMode="numeric"
                  maxLength={16}
                  placeholder="3304xxxxxxxxxxxx"
                  aria-invalid={Boolean(errors.nikIbu)}
                  {...register("nikIbu")}
                />
                {errors.nikIbu && (
                  <p className="text-xs text-destructive">
                    {errors.nikIbu.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="emis-ibu-tmplahir">Tempat Lahir Ibu</Label>
                <Input
                  id="emis-ibu-tmplahir"
                  placeholder="Kabupaten/Kota"
                  {...register("tempatLahirIbu")}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="emis-ibu-tgllahir">Tanggal Lahir Ibu</Label>
                <Input
                  id="emis-ibu-tgllahir"
                  type="date"
                  aria-invalid={Boolean(errors.tanggalLahirIbu)}
                  {...register("tanggalLahirIbu")}
                />
                {errors.tanggalLahirIbu && (
                  <p className="text-xs text-destructive">
                    {errors.tanggalLahirIbu.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="emis-ibu-pend">Pendidikan Ibu</Label>
                <Controller
                  name="pendidikanIbu"
                  control={control}
                  render={({ field }) => (
                    <SelectWithEmptyOption
                      id="emis-ibu-pend"
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="Pilih pendidikan"
                      options={EMIS_PENDIDIKAN_OPTIONS}
                    />
                  )}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="emis-ibu-pek">Pekerjaan Ibu</Label>
                <Controller
                  name="pekerjaanIbu"
                  control={control}
                  render={({ field }) => (
                    <SelectWithEmptyOption
                      id="emis-ibu-pek"
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="Pilih pekerjaan"
                      options={EMIS_PEKERJAAN_OPTIONS}
                    />
                  )}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="emis-ibu-gaji">Penghasilan Bulanan Ibu</Label>
                <Controller
                  name="penghasilanIbu"
                  control={control}
                  render={({ field }) => (
                    <SelectWithEmptyOption
                      id="emis-ibu-gaji"
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="Pilih rentang penghasilan"
                      options={EMIS_PENGHASILAN_OPTIONS}
                    />
                  )}
                />
              </div>
            </div>
          </div>

          <Separator />

          {/* Data Wali (Opsional) */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
              C. Data Wali (Isi jika tidak tinggal bersama orang tua kandung)
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="emis-wali-nama">Nama Wali</Label>
                <Input
                  id="emis-wali-nama"
                  placeholder="Kosongkan jika bersama orang tua"
                  {...register("namaWali")}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="emis-wali-nik">NIK Wali (16 Digit)</Label>
                <Input
                  id="emis-wali-nik"
                  inputMode="numeric"
                  maxLength={16}
                  placeholder="Opsional"
                  aria-invalid={Boolean(errors.nikWali)}
                  {...register("nikWali")}
                />
                {errors.nikWali && (
                  <p className="text-xs text-destructive">
                    {errors.nikWali.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="emis-wali-hub">Hubungan Keluarga</Label>
                <Input
                  id="emis-wali-hub"
                  placeholder="Contoh: Kakek / Paman"
                  {...register("hubunganWali")}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="emis-wali-pend">Pendidikan Wali</Label>
                <Controller
                  name="pendidikanWali"
                  control={control}
                  render={({ field }) => (
                    <SelectWithEmptyOption
                      id="emis-wali-pend"
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="Pilih pendidikan"
                      options={EMIS_PENDIDIKAN_OPTIONS}
                    />
                  )}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="emis-wali-pek">Pekerjaan Wali</Label>
                <Controller
                  name="pekerjaanWali"
                  control={control}
                  render={({ field }) => (
                    <SelectWithEmptyOption
                      id="emis-wali-pek"
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="Pilih pekerjaan"
                      options={EMIS_PEKERJAAN_OPTIONS}
                    />
                  )}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="emis-wali-gaji">Penghasilan Wali</Label>
                <Controller
                  name="penghasilanWali"
                  control={control}
                  render={({ field }) => (
                    <SelectWithEmptyOption
                      id="emis-wali-gaji"
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="Pilih penghasilan"
                      options={EMIS_PENGHASILAN_OPTIONS}
                    />
                  )}
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Bagian 5: Berkas Pendukung Opsional */}
      <Card className="border-border bg-card shadow-xs">
        <CardHeader className="border-b border-border pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <FileUp className="size-4" />
            </div>
            <div>
              <CardTitle className="text-base">
                5. Berkas Pendukung Google Drive (Opsional untuk Input Panitia)
              </CardTitle>
              <CardDescription className="text-xs">
                Jika berkas fisik sudah dipindai, Anda dapat langsung
                mengunggahnya di sini (JPG/PNG/PDF maks. 2 MB). Kosongkan jika
                hanya menginput biodata EMIS.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 pt-5">
          {fileError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
            >
              <AlertCircle className="size-4 shrink-0" />
              <span>{fileError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <FileDropzone
              id="admin-doc-kk"
              label="Kartu Keluarga (KK)"
              value={files.kartuKeluarga}
              existingFileName={existingDocsByJenis.get("KARTU_KELUARGA")}
              disabled={isSubmitting}
              onFileSelect={(file) =>
                setFiles((prev) => ({ ...prev, kartuKeluarga: file }))
              }
            />
            <FileDropzone
              id="admin-doc-akta"
              label="Akta Kelahiran"
              value={files.aktaKelahiran}
              existingFileName={existingDocsByJenis.get("AKTA_KELAHIRAN")}
              disabled={isSubmitting}
              onFileSelect={(file) =>
                setFiles((prev) => ({ ...prev, aktaKelahiran: file }))
              }
            />
            <FileDropzone
              id="admin-doc-foto"
              label="Pas Foto Calon Murid"
              value={files.pasFoto}
              existingFileName={existingDocsByJenis.get("PAS_FOTO")}
              disabled={isSubmitting}
              onFileSelect={(file) =>
                setFiles((prev) => ({ ...prev, pasFoto: file }))
              }
            />
            <FileDropzone
              id="admin-doc-ijazah"
              label="Ijazah / SKL TK / RA"
              value={files.ijazahTkRa}
              existingFileName={existingDocsByJenis.get("IJAZAH_TK_RA")}
              disabled={isSubmitting}
              onFileSelect={(file) =>
                setFiles((prev) => ({ ...prev, ijazahTkRa: file }))
              }
            />
            <FileDropzone
              id="admin-doc-kip"
              label="Kartu KIP / PKH / KKS"
              value={files.kipPkhKks}
              existingFileName={existingDocsByJenis.get("KIP_PKH_KKS")}
              disabled={isSubmitting}
              onFileSelect={(file) =>
                setFiles((prev) => ({ ...prev, kipPkhKks: file }))
              }
            />
          </div>
        </CardContent>
      </Card>

      {/* Footer Actions */}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button variant="outline" asChild className="w-full bg-card sm:w-auto">
          <Link href="/admin/pendaftar">
            <ArrowLeft className="size-4" />
            <span>Kembali ke Data Pendaftar</span>
          </Link>
        </Button>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {editData ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => void handleDownloadPrefilledFormPdf()}
              disabled={isSubmitting || isDownloadingPdf}
              className="w-full gap-2 bg-card sm:w-auto"
            >
              <PdfPrinterIcon className="size-4 text-primary" />
              <span>Download Formulir PDF (Terisi)</span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              onClick={handleDownloadBlankFormPdf}
              disabled={isSubmitting}
              className="w-full gap-2 bg-card sm:w-auto"
            >
              <PdfPrinterIcon className="size-4 text-primary" />
              <span>Form Kosong (PDF)</span>
            </Button>
          )}
          {!isEditMode && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setImportOpen(true)}
              disabled={isSubmitting}
              className="w-full gap-2 bg-card sm:w-auto"
            >
              <FileSpreadsheet className="size-4 text-primary" />
              <span>Import Excel Template</span>
            </Button>
          )}

          {!canVerify ? (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={() => handleTeacherStatusSubmit("DRAFT")}
                className="w-full gap-2 bg-card sm:w-auto"
              >
                <Save className="size-4 text-primary" />
                <span>Simpan sebagai Draft</span>
              </Button>
              <Button
                type="button"
                size="lg"
                disabled={isSubmitting}
                onClick={() =>
                  handleTeacherStatusSubmit("MENUNGGU_VERIFIKASI")
                }
                className="w-full gap-2 font-semibold sm:w-auto"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>Mengajukan Data...</span>
                  </>
                ) : (
                  <>
                    <Send className="size-4" />
                    <span>
                      {editData?.values.status === "PERLU_PERBAIKAN"
                        ? "Simpan & Ajukan Ulang ke Verifikator"
                        : "Simpan & Ajukan ke Verifikator"}
                    </span>
                  </>
                )}
              </Button>
            </>
          ) : (
            <Button
              type="submit"
              size="lg"
              disabled={isSubmitting}
              className="w-full gap-2 font-semibold sm:w-auto"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>Menyimpan Data EMIS...</span>
                </>
              ) : (
                <>
                  <Save className="size-4" />
                  <span>
                    {isEditMode
                      ? "Simpan Perubahan EMIS"
                      : "Simpan Pendaftar Baru"}
                  </span>
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {importFeedback && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-primary/40 bg-primary/10 px-3 py-2 text-xs text-primary"
        >
          <CheckCircle2 className="size-4 shrink-0" />
          <span>{importFeedback}</span>
        </div>
      )}

      <ImportPendaftarDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        waves={waves}
        onImported={(summary) => {
          setImportFeedback(
            `Import Excel selesai: ${summary.insertedCount} calon murid masuk (${summary.skippedCount} gagal).`
          );
          router.refresh();
        }}
      />
    </form>
  );
}
