"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Loader2, Search, ShieldCheck } from "lucide-react";
import { cekStatusPendaftaranAction } from "@/features/pendaftaran/actions";
import {
  cekStatusSchema,
  type CekStatusInput,
} from "@/features/pendaftaran/schema";
import type { PendaftaranReceiptData } from "@/features/pendaftaran/service";
import { PendaftaranReceiptCard } from "@/features/pendaftaran/components/pendaftaran-receipt-card";
import type { MadrasahSettingsData } from "@/features/pengaturan/service";
import { swalClose, swalError, swalLoading, swalToast } from "@/lib/swal";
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
import { cn } from "@/lib/utils";

export interface CekStatusViewProps {
  initialNomor?: string;
  madrasahSettings?: MadrasahSettingsData;
}

export function CekStatusView({
  initialNomor = "",
  madrasahSettings,
}: CekStatusViewProps) {
  const [identityMode, setIdentityMode] = React.useState<"nik" | "dob">("nik");
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [verifiedIdentity, setVerifiedIdentity] = React.useState<{
    nomorPendaftaran: string;
    verifikasiIdentitas: string;
  } | null>(null);
  const [resultData, setResultData] =
    React.useState<PendaftaranReceiptData | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<CekStatusInput>({
    resolver: zodResolver(cekStatusSchema),
    defaultValues: {
      nomorPendaftaran: initialNomor,
      verifikasiIdentitas: "",
    },
  });

  const handleModeSwitch = (mode: "nik" | "dob") => {
    setIdentityMode(mode);
    setValue("verifikasiIdentitas", "", { shouldValidate: false });
    clearErrors("verifikasiIdentitas");
    setServerError(null);
  };

  const onSubmit = async (values: CekStatusInput) => {
    setServerError(null);
    swalLoading(
      "Memeriksa Status Pendaftaran...",
      "Mencocokkan nomor pendaftaran dan identitas calon murid."
    );
    try {
      const response = await cekStatusPendaftaranAction(values);
      swalClose();

      if (!response.success || !response.data) {
        setResultData(null);
        setVerifiedIdentity(null);
        const msg = response.error ?? "Data pendaftaran tidak ditemukan.";
        setServerError(msg);
        await swalError("Data Tidak Ditemukan", msg);
        return;
      }

      setVerifiedIdentity({
        nomorPendaftaran: values.nomorPendaftaran.toUpperCase().trim(),
        verifikasiIdentitas: values.verifikasiIdentitas.trim(),
      });
      setResultData(response.data);
      swalToast("success", `Data ${response.data.namaLengkap} ditemukan`);
    } catch {
      swalClose();
      const msg = "Gagal menghubungi server. Silakan coba kembali.";
      setServerError(msg);
      await swalError("Kendala Jaringan", msg);
    }
  };

  return (
    <div className="space-y-8">
      <Card className="border-border bg-card shadow-sm print:hidden">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <ShieldCheck className="size-5 text-primary" />
            <span>Cek Status &amp; Cetak Bukti Pendaftaran</span>
          </CardTitle>
          <CardDescription>
            Masukkan Nomor Pendaftaran serta NIK atau Tanggal Lahir calon murid
            untuk menjaga kerahasiaan data.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="space-y-4"
            noValidate
          >
            {serverError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{serverError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="cek-nomor">
                  Nomor Pendaftaran <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="cek-nomor"
                  placeholder="SPMB-2026-0001"
                  className="font-mono uppercase"
                  aria-invalid={Boolean(errors.nomorPendaftaran)}
                  {...register("nomorPendaftaran")}
                />
                {errors.nomorPendaftaran && (
                  <p className="text-xs text-destructive">
                    {errors.nomorPendaftaran.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="cek-identitas">
                    {identityMode === "nik"
                      ? "NIK Calon Murid (16 Digit)"
                      : "Tanggal Lahir Calon Murid"}{" "}
                    <span className="text-destructive">*</span>
                  </Label>

                  <div className="inline-flex rounded-lg border border-border bg-muted p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => handleModeSwitch("nik")}
                      className={cn(
                        "rounded-md px-2 py-0.5 font-medium transition-colors",
                        identityMode === "nik"
                          ? "bg-card text-foreground shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      Pakai NIK
                    </button>
                    <button
                      type="button"
                      onClick={() => handleModeSwitch("dob")}
                      className={cn(
                        "rounded-md px-2 py-0.5 font-medium transition-colors",
                        identityMode === "dob"
                          ? "bg-card text-foreground shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      Tgl Lahir
                    </button>
                  </div>
                </div>

                {identityMode === "nik" ? (
                  <Input
                    id="cek-identitas"
                    inputMode="numeric"
                    maxLength={16}
                    placeholder="35xxxxxxxxxxxxxx"
                    aria-invalid={Boolean(errors.verifikasiIdentitas)}
                    {...register("verifikasiIdentitas")}
                  />
                ) : (
                  <Input
                    id="cek-identitas"
                    type="date"
                    aria-invalid={Boolean(errors.verifikasiIdentitas)}
                    {...register("verifikasiIdentitas")}
                  />
                )}

                {errors.verifikasiIdentitas && (
                  <p className="text-xs text-destructive">
                    {errors.verifikasiIdentitas.message}
                  </p>
                )}
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full gap-2 sm:w-auto"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>Mencari Data...</span>
                  </>
                ) : (
                  <>
                    <Search className="size-4" />
                    <span>Periksa Status</span>
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {resultData && (
        <PendaftaranReceiptCard
          data={resultData}
          madrasahSettings={madrasahSettings}
          verifiedIdentity={verifiedIdentity}
          onResubmitted={(updated) => setResultData(updated)}
        />
      )}
    </div>
  );
}
