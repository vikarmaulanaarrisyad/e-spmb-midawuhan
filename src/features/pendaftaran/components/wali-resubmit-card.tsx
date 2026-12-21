"use client";

import * as React from "react";
import { Loader2, Send, UploadCloud } from "lucide-react";
import type { JenisDokumen } from "@/generated/prisma/client";
import { resubmitDokumenWaliAction } from "@/features/pendaftaran/actions";
import type {
  PendaftaranReceiptData,
  PendaftaranReceiptDocument,
} from "@/features/pendaftaran/service";
import { FileDropzone } from "@/components/molecules/file-dropzone";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { swalClose, swalError, swalLoading, swalSuccess } from "@/lib/swal";

export interface WaliResubmitCardProps {
  nomorPendaftaran: string;
  verifikasiIdentitas: string;
  existingDocs: PendaftaranReceiptDocument[];
  onResubmitted: (updated: PendaftaranReceiptData) => void;
}

interface ResubmitFilesState {
  kartuKeluarga: File | null;
  aktaKelahiran: File | null;
  pasFoto: File | null;
  ijazahTkRa: File | null;
}

/**
 * Form unggah ulang berkas perbaikan mandiri oleh wali murid di `/cek-status`
 * ketika status pendaftar adalah `PERLU_PERBAIKAN`.
 */
export function WaliResubmitCard({
  nomorPendaftaran,
  verifikasiIdentitas,
  existingDocs,
  onResubmitted,
}: WaliResubmitCardProps) {
  const [files, setFiles] = React.useState<ResubmitFilesState>({
    kartuKeluarga: null,
    aktaKelahiran: null,
    pasFoto: null,
    ijazahTkRa: null,
  });
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const docsByJenis = React.useMemo(() => {
    const map = new Map<JenisDokumen, PendaftaranReceiptDocument>();
    for (const doc of existingDocs) {
      map.set(doc.jenis, doc);
    }
    return map;
  }, [existingDocs]);

  const hasAnyFile = Boolean(
    files.kartuKeluarga ||
      files.aktaKelahiran ||
      files.pasFoto ||
      files.ijazahTkRa
  );

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!hasAnyFile) {
      await swalError(
        "Berkas Belum Dipilih",
        "Pilih minimal 1 berkas perbaikan (KK, Akta, Pas Foto, atau Ijazah TK/RA) untuk diunggah ulang."
      );
      return;
    }

    setIsSubmitting(true);
    swalLoading(
      "Mengunggah Berkas Perbaikan...",
      "Sedang mengganti dokumen di Google Drive dan mengajukan ulang ke Tim Verifikator."
    );

    try {
      const formData = new FormData();
      formData.append("nomorPendaftaran", nomorPendaftaran);
      formData.append("verifikasiIdentitas", verifikasiIdentitas);
      if (files.kartuKeluarga) {
        formData.append("kartuKeluarga", files.kartuKeluarga);
      }
      if (files.aktaKelahiran) {
        formData.append("aktaKelahiran", files.aktaKelahiran);
      }
      if (files.pasFoto) {
        formData.append("pasFoto", files.pasFoto);
      }
      if (files.ijazahTkRa) {
        formData.append("ijazahTkRa", files.ijazahTkRa);
      }

      const res = await resubmitDokumenWaliAction(formData);
      swalClose();

      if (!res.success || !res.data) {
        await swalError(
          "Gagal Mengunggah Perbaikan",
          res.error ?? "Terjadi kendala saat mengunggah ulang berkas."
        );
        return;
      }

      setFiles({
        kartuKeluarga: null,
        aktaKelahiran: null,
        pasFoto: null,
        ijazahTkRa: null,
      });
      onResubmitted(res.data);
      await swalSuccess(
        "Berkas Perbaikan Terkirim!",
        "Status pendaftaran kini kembali menjadi Menunggu Verifikasi untuk diperiksa ulang oleh panitia."
      );
    } catch {
      swalClose();
      await swalError(
        "Kendala Jaringan",
        "Gagal menghubungi server saat mengirim berkas perbaikan."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderSlotHint = (jenis: JenisDokumen): string | undefined => {
    const doc = docsByJenis.get(jenis);
    if (!doc) return undefined;
    if (doc.status === "TIDAK_VALID") {
      return `Perlu diperbaiki: ${doc.catatan || doc.namaFile}`;
    }
    return `Saat ini: ${doc.namaFile}`;
  };

  return (
    <Card className="border-accent/40 bg-accent/5 shadow-sm print:hidden">
      <CardHeader className="border-b border-accent/20 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex size-9 items-center justify-center rounded-xl bg-accent/15 text-accent">
            <UploadCloud className="size-5" />
          </div>
          <div>
            <CardTitle className="text-base">
              Unggah Ulang Berkas Perbaikan Mandiri
            </CardTitle>
            <CardDescription className="text-xs">
              Pilih berkas yang diminta untuk diperbaiki. Berkas lama akan
              diganti otomatis dan pendaftaran langsung diajukan ulang.
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-5">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <FileDropzone
              id="wali-resubmit-kk"
              label="Kartu Keluarga (KK)"
              value={files.kartuKeluarga}
              existingFileName={renderSlotHint("KARTU_KELUARGA")}
              disabled={isSubmitting}
              onFileSelect={(file) =>
                setFiles((prev) => ({ ...prev, kartuKeluarga: file }))
              }
            />
            <FileDropzone
              id="wali-resubmit-akta"
              label="Akta Kelahiran"
              value={files.aktaKelahiran}
              existingFileName={renderSlotHint("AKTA_KELAHIRAN")}
              disabled={isSubmitting}
              onFileSelect={(file) =>
                setFiles((prev) => ({ ...prev, aktaKelahiran: file }))
              }
            />
            <FileDropzone
              id="wali-resubmit-foto"
              label="Pas Foto Calon Murid"
              value={files.pasFoto}
              existingFileName={renderSlotHint("PAS_FOTO")}
              disabled={isSubmitting}
              onFileSelect={(file) =>
                setFiles((prev) => ({ ...prev, pasFoto: file }))
              }
            />
            <FileDropzone
              id="wali-resubmit-ijazah"
              label="Ijazah / SKL TK / RA (Opsional)"
              value={files.ijazahTkRa}
              existingFileName={renderSlotHint("IJAZAH_TK_RA")}
              disabled={isSubmitting}
              onFileSelect={(file) =>
                setFiles((prev) => ({ ...prev, ijazahTkRa: file }))
              }
            />
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={isSubmitting || !hasAnyFile}
              className="w-full gap-2 sm:w-auto"
            >
              {isSubmitting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Send className="size-4" />
              )}
              <span>Kirim Berkas Perbaikan ke Panitia</span>
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
