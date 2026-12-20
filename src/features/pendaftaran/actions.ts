"use server";

import { revalidatePath } from "next/cache";
import {
  cekStatusSchema,
  pendaftaranFullSchema,
  type CekStatusInput,
} from "@/features/pendaftaran/schema";
import {
  cekStatusPendaftaran,
  submitPendaftaran,
  type PendaftaranReceiptData,
} from "@/features/pendaftaran/service";

export interface ActionResponse<T = undefined> {
  success: boolean;
  data?: T;
  error?: string;
}

function getFormString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function getFormFile(formData: FormData, key: string): File | null {
  const value = formData.get(key);
  if (value instanceof File && value.size > 0) {
    return value;
  }
  return null;
}

const SAFE_PUBLIC_ERROR_PREFIXES = [
  "Saat ini belum ada",
  "Pendaftaran ",
  "Masa pendaftaran",
  "Mohon maaf,",
  "NIK ",
  "Gelombang pendaftaran",
  "Kartu Keluarga",
  "Akta Kelahiran",
  "Pas Foto",
  "Ijazah",
  "Data pendaftaran tidak ditemukan",
];

function extractSafePublicError(
  error: unknown,
  fallbackMessage: string
): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    const msg = error.message.trim();
    if (SAFE_PUBLIC_ERROR_PREFIXES.some((prefix) => msg.startsWith(prefix))) {
      return msg;
    }
    return fallbackMessage;
  }
  return fallbackMessage;
}

/**
 * Server Action publik untuk mengirimkan formulir pendaftaran & dokumen ke Google Drive + PostgreSQL.
 */
export async function submitPendaftaranAction(
  formData: FormData
): Promise<ActionResponse<PendaftaranReceiptData>> {
  const rawPayload = {
    namaLengkap: getFormString(formData, "namaLengkap"),
    nik: getFormString(formData, "nik"),
    nisn: getFormString(formData, "nisn"),
    noKk: getFormString(formData, "noKk"),
    tempatLahir: getFormString(formData, "tempatLahir"),
    tanggalLahir: getFormString(formData, "tanggalLahir"),
    jenisKelamin: getFormString(formData, "jenisKelamin"),
    asalSekolah: getFormString(formData, "asalSekolah"),
    alamat: getFormString(formData, "alamat"),
    namaAyah: getFormString(formData, "namaAyah"),
    pekerjaanAyah: getFormString(formData, "pekerjaanAyah"),
    namaIbu: getFormString(formData, "namaIbu"),
    pekerjaanIbu: getFormString(formData, "pekerjaanIbu"),
    namaWali: getFormString(formData, "namaWali"),
    noHpWa: getFormString(formData, "noHpWa"),
    emailOrtu: getFormString(formData, "emailOrtu"),
    kartuKeluarga: getFormFile(formData, "kartuKeluarga"),
    aktaKelahiran: getFormFile(formData, "aktaKelahiran"),
    pasFoto: getFormFile(formData, "pasFoto"),
    ijazahTkRa: getFormFile(formData, "ijazahTkRa"),
  };

  const parsed = pendaftaranFullSchema.safeParse(rawPayload);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ??
        "Mohon periksa kembali data dan dokumen pendaftaran Anda.",
    };
  }

  try {
    const {
      kartuKeluarga,
      aktaKelahiran,
      pasFoto,
      ijazahTkRa,
      ...biodata
    } = parsed.data;

    const receipt = await submitPendaftaran(biodata, {
      kartuKeluarga,
      aktaKelahiran,
      pasFoto,
      ijazahTkRa: ijazahTkRa ?? null,
    });

    revalidatePath("/daftar");
    revalidatePath("/cek-status");
    revalidatePath("/admin");
    revalidatePath("/admin/gelombang");
    revalidatePath("/admin/pendaftar");

    return {
      success: true,
      data: receipt,
    };
  } catch (error: unknown) {
    console.error("[submitPendaftaranAction] Error:", error);
    return {
      success: false,
      error: extractSafePublicError(
        error,
        "Terjadi kesalahan saat menyimpan pendaftaran. Silakan coba beberapa saat lagi."
      ),
    };
  }
}

/**
 * Server Action publik untuk mengecek status verifikasi berdasarkan Nomor Pendaftaran & NIK/Tanggal Lahir.
 */
export async function cekStatusPendaftaranAction(
  rawInput: CekStatusInput
): Promise<ActionResponse<PendaftaranReceiptData>> {
  const parsed = cekStatusSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ??
        "Nomor pendaftaran atau identitas verifikasi tidak valid.",
    };
  }

  try {
    const result = await cekStatusPendaftaran(parsed.data);
    return {
      success: true,
      data: result,
    };
  } catch (error: unknown) {
    console.error("[cekStatusPendaftaranAction] Error:", error);
    return {
      success: false,
      error: extractSafePublicError(
        error,
        "Gagal memeriksa status pendaftaran. Silakan coba lagi."
      ),
    };
  }
}
