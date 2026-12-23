"use client";

import * as React from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  FileUp,
  Loader2,
  Send,
  User,
  Users,
} from "lucide-react";
import { submitPendaftaranAction } from "@/features/pendaftaran/actions";
import {
  pendaftaranBiodataSchema,
  pendaftaranFilesSchema,
  type PendaftaranBiodataInput,
} from "@/features/pendaftaran/schema";
import type { PendaftaranReceiptData } from "@/features/pendaftaran/service";
import type { MadrasahSettingsData } from "@/features/pengaturan/schema";
import { PendaftaranReceiptCard } from "@/features/pendaftaran/components/pendaftaran-receipt-card";
import { swalClose, swalError, swalLoading, swalSuccess } from "@/lib/swal";
import { FileDropzone } from "@/components/molecules/file-dropzone";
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
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type StepNumber = 1 | 2 | 3;

const STEPS: Array<{
  step: StepNumber;
  title: string;
  shortTitle: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    step: 1,
    title: "Data Calon Murid",
    shortTitle: "Data Murid",
    subtitle: "Identitas siswa",
    icon: User,
  },
  {
    step: 2,
    title: "Orang Tua / Wali",
    shortTitle: "Orang Tua",
    subtitle: "Kontak aktif WA",
    icon: Users,
  },
  {
    step: 3,
    title: "Unggah Berkas",
    shortTitle: "Berkas",
    subtitle: "KK, Akta & Foto",
    icon: FileUp,
  },
];

const STEP_1_FIELDS: Array<keyof PendaftaranBiodataInput> = [
  "namaLengkap",
  "nik",
  "nisn",
  "noKk",
  "tempatLahir",
  "tanggalLahir",
  "jenisKelamin",
  "asalSekolah",
  "alamat",
];

const STEP_2_FIELDS: Array<keyof PendaftaranBiodataInput> = [
  "namaAyah",
  "pekerjaanAyah",
  "namaIbu",
  "pekerjaanIbu",
  "namaWali",
  "noHpWa",
  "emailOrtu",
];

interface FileState {
  kartuKeluarga: File | null;
  aktaKelahiran: File | null;
  pasFoto: File | null;
  ijazahTkRa: File | null;
}

interface FileErrors {
  kartuKeluarga?: string;
  aktaKelahiran?: string;
  pasFoto?: string;
  ijazahTkRa?: string;
}

export interface PendaftaranFormProps {
  madrasahSettings?: MadrasahSettingsData;
}

/**
 * Formulir Pendaftaran Murid Baru (Multi-Step Wizard ramah mobile)
 * menggunakan React Hook Form + Zod terpusat + FileDropzone (kompresi gambar client).
 */
export function PendaftaranForm({ madrasahSettings }: PendaftaranFormProps) {
  const [currentStep, setCurrentStep] = React.useState<StepNumber>(1);
  const [files, setFiles] = React.useState<FileState>({
    kartuKeluarga: null,
    aktaKelahiran: null,
    pasFoto: null,
    ijazahTkRa: null,
  });
  const [fileErrors, setFileErrors] = React.useState<FileErrors>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [receipt, setReceipt] = React.useState<PendaftaranReceiptData | null>(
    null
  );

  const {
    register,
    control,
    trigger,
    handleSubmit,
    formState: { errors },
  } = useForm<PendaftaranBiodataInput>({
    resolver: zodResolver(pendaftaranBiodataSchema),
    mode: "onTouched",
    defaultValues: {
      namaLengkap: "",
      nik: "",
      nisn: "",
      noKk: "",
      tempatLahir: "",
      tanggalLahir: "",
      jenisKelamin: undefined,
      asalSekolah: "",
      alamat: "",
      namaAyah: "",
      pekerjaanAyah: "",
      namaIbu: "",
      pekerjaanIbu: "",
      namaWali: "",
      noHpWa: "",
      emailOrtu: "",
    },
  });

  if (receipt) {
    return (
      <PendaftaranReceiptCard
        data={receipt}
        madrasahSettings={madrasahSettings}
        isNewSubmission
      />
    );
  }

  const handleNextStep = async () => {
    setSubmitError(null);
    if (currentStep === 1) {
      const valid = await trigger(STEP_1_FIELDS);
      if (valid) {
        setCurrentStep(2);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      return;
    }

    if (currentStep === 2) {
      const valid = await trigger(STEP_2_FIELDS);
      if (valid) {
        setCurrentStep(3);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }
  };

  const handlePrevStep = () => {
    setSubmitError(null);
    if (currentStep === 3) {
      setCurrentStep(2);
    } else if (currentStep === 2) {
      setCurrentStep(1);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const onSubmitForm = async (biodata: PendaftaranBiodataInput) => {
    setSubmitError(null);

    const parsedFiles = pendaftaranFilesSchema.safeParse({
      kartuKeluarga: files.kartuKeluarga,
      aktaKelahiran: files.aktaKelahiran,
      pasFoto: files.pasFoto,
      ijazahTkRa: files.ijazahTkRa,
    });

    if (!parsedFiles.success) {
      const nextErrors: FileErrors = {};
      for (const issue of parsedFiles.error.issues) {
        const key = issue.path[0];
        if (
          key === "kartuKeluarga" ||
          key === "aktaKelahiran" ||
          key === "pasFoto" ||
          key === "ijazahTkRa"
        ) {
          nextErrors[key] = issue.message;
        }
      }
      setFileErrors(nextErrors);
      setSubmitError(
        parsedFiles.error.issues[0]?.message ??
          "Mohon lengkapi berkas persyaratan yang wajib diunggah."
      );
      return;
    }

    setFileErrors({});
    setIsSubmitting(true);
    swalLoading(
      "Mengirim Pendaftaran...",
      "Sedang menyimpan biodata dan mengunggah berkas ke arsip Google Drive."
    );

    try {
      const formData = new FormData();
      (
        Object.entries(biodata) as Array<
          [keyof PendaftaranBiodataInput, string]
        >
      ).forEach(([key, value]) => {
        formData.append(key, value ?? "");
      });

      formData.append("kartuKeluarga", parsedFiles.data.kartuKeluarga);
      formData.append("aktaKelahiran", parsedFiles.data.aktaKelahiran);
      formData.append("pasFoto", parsedFiles.data.pasFoto);
      if (parsedFiles.data.ijazahTkRa) {
        formData.append("ijazahTkRa", parsedFiles.data.ijazahTkRa);
      }

      const result = await submitPendaftaranAction(formData);
      swalClose();

      if (!result.success || !result.data) {
        const message =
          result.error ?? "Gagal mengirim pendaftaran. Silakan coba lagi.";
        setSubmitError(message);
        await swalError("Pendaftaran Belum Berhasil", message);
        return;
      }

      setReceipt(result.data);
      window.scrollTo({ top: 0, behavior: "smooth" });
      await swalSuccess(
        "Pendaftaran Berhasil!",
        `Nomor Pendaftaran Ananda: ${result.data.nomorPendaftaran}. Silakan simpan atau cetak bukti pendaftaran.`
      );
    } catch {
      swalClose();
      const message =
        "Terjadi kendala jaringan saat mengunggah berkas. Silakan coba lagi.";
      setSubmitError(message);
      await swalError("Kendala Jaringan", message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Stepper Header */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        {STEPS.map((item) => {
          const Icon = item.icon;
          const isCompleted = currentStep > item.step;
          const isCurrent = currentStep === item.step;

          return (
            <div
              key={item.step}
              className={cn(
                "flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-center transition-colors sm:flex-row sm:gap-2.5 sm:p-3 sm:text-left",
                isCurrent
                  ? "border-primary bg-primary/5"
                  : isCompleted
                    ? "border-primary/40 bg-card"
                    : "border-border bg-card/60"
              )}
            >
              <div
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                  isCurrent || isCompleted
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground"
                )}
              >
                {isCompleted ? (
                  <Check className="size-4" />
                ) : (
                  <Icon className="size-4" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-[11px] leading-tight font-semibold text-foreground sm:hidden">
                  {item.shortTitle}
                </p>
                <p className="hidden truncate text-xs font-semibold text-foreground sm:block sm:text-sm">
                  {item.title}
                </p>
                <p className="hidden truncate text-[11px] text-muted-foreground sm:block">
                  {item.subtitle}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Form Card */}
      <Card className="border-border bg-card shadow-sm">
        <CardHeader className="border-b border-border pb-4">
          <CardTitle className="text-lg">
            {currentStep === 1
              ? "Langkah 1: Data Calon Murid"
              : currentStep === 2
                ? "Langkah 2: Data Orang Tua / Wali & Kontak"
                : "Langkah 3: Unggah Berkas Persyaratan"}
          </CardTitle>
          <CardDescription>
            {currentStep === 1
              ? "Isi biodata calon murid sesuai Kartu Keluarga (KK) dan Akta Kelahiran."
              : currentStep === 2
                ? "Masukkan nama orang tua/wali dan nomor WhatsApp aktif untuk informasi verifikasi."
                : "Unggah foto atau scan dokumen yang jelas. Foto dari HP akan dikompres otomatis agar cepat diunggah."}
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-6">
          <form
            onSubmit={handleSubmit(onSubmitForm)}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                currentStep < 3 &&
                event.target instanceof HTMLElement &&
                event.target.tagName !== "TEXTAREA" &&
                event.target.tagName !== "BUTTON"
              ) {
                event.preventDefault();
                void handleNextStep();
              }
            }}
            className="space-y-6"
            noValidate
          >
            {submitError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/10 p-3.5 text-xs text-destructive"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{submitError}</span>
              </div>
            )}

            {/* Step 1: Data Calon Murid */}
            {currentStep === 1 && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="namaLengkap">
                    Nama Lengkap Calon Murid{" "}
                    <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="namaLengkap"
                    placeholder="Sesuai Akta Kelahiran / KK"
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
                  <Label htmlFor="nik">
                    NIK Calon Murid (16 Digit){" "}
                    <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="nik"
                    inputMode="numeric"
                    maxLength={16}
                    placeholder="35xxxxxxxxxxxxxx"
                    aria-invalid={Boolean(errors.nik)}
                    {...register("nik")}
                  />
                  {errors.nik && (
                    <p className="text-xs text-destructive">
                      {errors.nik.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="noKk">
                    Nomor Kartu Keluarga (16 Digit){" "}
                    <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="noKk"
                    inputMode="numeric"
                    maxLength={16}
                    placeholder="35xxxxxxxxxxxxxx"
                    aria-invalid={Boolean(errors.noKk)}
                    {...register("noKk")}
                  />
                  {errors.noKk && (
                    <p className="text-xs text-destructive">
                      {errors.noKk.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="nisn">NISN (Opsional)</Label>
                  <Input
                    id="nisn"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="10 digit jika memiliki dari TK/RA"
                    aria-invalid={Boolean(errors.nisn)}
                    {...register("nisn")}
                  />
                  {errors.nisn && (
                    <p className="text-xs text-destructive">
                      {errors.nisn.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="jenisKelamin">
                    Jenis Kelamin <span className="text-destructive">*</span>
                  </Label>
                  <Controller
                    name="jenisKelamin"
                    control={control}
                    render={({ field }) => (
                      <Select
                        value={field.value ?? ""}
                        onValueChange={field.onChange}
                      >
                        <SelectTrigger id="jenisKelamin" className="w-full">
                          <SelectValue placeholder="Pilih jenis kelamin" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="LAKI_LAKI">Laki-laki</SelectItem>
                          <SelectItem value="PEREMPUAN">Perempuan</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  />
                  {errors.jenisKelamin && (
                    <p className="text-xs text-destructive">
                      {errors.jenisKelamin.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="tempatLahir">
                    Tempat Lahir <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="tempatLahir"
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
                  <Label htmlFor="tanggalLahir">
                    Tanggal Lahir <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="tanggalLahir"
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

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="asalSekolah">
                    Asal TK / RA / PAUD (Opsional)
                  </Label>
                  <Input
                    id="asalSekolah"
                    placeholder="Contoh: RA Bustanul Huda Dawuhan"
                    aria-invalid={Boolean(errors.asalSekolah)}
                    {...register("asalSekolah")}
                  />
                  {errors.asalSekolah && (
                    <p className="text-xs text-destructive">
                      {errors.asalSekolah.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="alamat">
                    Alamat Lengkap Tempat Tinggal{" "}
                    <span className="text-destructive">*</span>
                  </Label>
                  <Textarea
                    id="alamat"
                    rows={3}
                    placeholder="Dusun / Jalan, RT/RW, Desa/Kelurahan, Kecamatan"
                    aria-invalid={Boolean(errors.alamat)}
                    {...register("alamat")}
                  />
                  {errors.alamat && (
                    <p className="text-xs text-destructive">
                      {errors.alamat.message}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Step 2: Data Orang Tua / Wali */}
            {currentStep === 2 && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="namaAyah">
                    Nama Ayah Kandung{" "}
                    <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="namaAyah"
                    placeholder="Nama lengkap ayah"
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
                  <Label htmlFor="pekerjaanAyah">Pekerjaan Ayah</Label>
                  <Input
                    id="pekerjaanAyah"
                    placeholder="Contoh: Petani / Wiraswasta"
                    {...register("pekerjaanAyah")}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="namaIbu">
                    Nama Ibu Kandung{" "}
                    <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="namaIbu"
                    placeholder="Nama lengkap ibu"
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
                  <Label htmlFor="pekerjaanIbu">Pekerjaan Ibu</Label>
                  <Input
                    id="pekerjaanIbu"
                    placeholder="Contoh: Ibu Rumah Tangga / Guru"
                    {...register("pekerjaanIbu")}
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="namaWali">
                    Nama Wali (Jika tinggal bersama wali)
                  </Label>
                  <Input
                    id="namaWali"
                    placeholder="Kosongkan jika bersama orang tua kandung"
                    {...register("namaWali")}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="noHpWa">
                    Nomor WhatsApp Aktif{" "}
                    <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="noHpWa"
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
                  <Label htmlFor="emailOrtu">Email Orang Tua (Opsional)</Label>
                  <Input
                    id="emailOrtu"
                    type="email"
                    placeholder="contoh@email.com"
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
            )}

            {/* Step 3: Upload Dokumen (tetap terpasang di DOM agar kompresi & status file tidak hilang saat kembali ke langkah sebelumnya) */}
            <div
              className={
                currentStep === 3
                  ? "grid grid-cols-1 gap-5 md:grid-cols-2"
                  : "hidden"
              }
            >
              <FileDropzone
                id="doc-kk"
                label="Kartu Keluarga (KK)"
                required
                value={files.kartuKeluarga}
                error={fileErrors.kartuKeluarga}
                disabled={isSubmitting}
                onFileSelect={(file) => {
                  setFiles((prev) => ({ ...prev, kartuKeluarga: file }));
                  setFileErrors((prev) => ({
                    ...prev,
                    kartuKeluarga: undefined,
                  }));
                }}
              />

              <FileDropzone
                id="doc-akta"
                label="Akta Kelahiran"
                required
                value={files.aktaKelahiran}
                error={fileErrors.aktaKelahiran}
                disabled={isSubmitting}
                onFileSelect={(file) => {
                  setFiles((prev) => ({ ...prev, aktaKelahiran: file }));
                  setFileErrors((prev) => ({
                    ...prev,
                    aktaKelahiran: undefined,
                  }));
                }}
              />

              <FileDropzone
                id="doc-foto"
                label="Pas Foto Calon Murid"
                description="Foto rapi latar merah/biru (JPG/PNG/PDF, maks. 2 MB)."
                required
                value={files.pasFoto}
                error={fileErrors.pasFoto}
                disabled={isSubmitting}
                onFileSelect={(file) => {
                  setFiles((prev) => ({ ...prev, pasFoto: file }));
                  setFileErrors((prev) => ({ ...prev, pasFoto: undefined }));
                }}
              />

              <FileDropzone
                id="doc-ijazah"
                label="Ijazah / Surat Keterangan TK/RA (Opsional)"
                description="Unggah jika sudah tersedia (JPG, PNG, atau PDF maks. 2 MB)."
                value={files.ijazahTkRa}
                error={fileErrors.ijazahTkRa}
                disabled={isSubmitting}
                onFileSelect={(file) => {
                  setFiles((prev) => ({ ...prev, ijazahTkRa: file }));
                  setFileErrors((prev) => ({
                    ...prev,
                    ijazahTkRa: undefined,
                  }));
                }}
              />
            </div>

            {/* Navigation Footer */}
            <div className="flex flex-col-reverse gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
              {currentStep > 1 ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handlePrevStep}
                  disabled={isSubmitting}
                  className="w-full gap-2 sm:w-auto"
                >
                  <ArrowLeft className="size-4" />
                  <span>Sebelumnya</span>
                </Button>
              ) : (
                <div className="hidden sm:block" />
              )}

              {currentStep < 3 ? (
                <Button
                  type="button"
                  onClick={() => void handleNextStep()}
                  className="w-full gap-2 sm:w-auto"
                >
                  <span>Lanjut ke Langkah {currentStep + 1}</span>
                  <ArrowRight className="size-4" />
                </Button>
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
                      <span>Mengunggah Berkas &amp; Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <Send className="size-4" />
                      <span>Kirim Pendaftaran</span>
                    </>
                  )}
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
