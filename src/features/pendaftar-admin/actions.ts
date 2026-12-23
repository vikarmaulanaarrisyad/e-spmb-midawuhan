"use server";

import { revalidatePath } from "next/cache";
import {
  getAuthorizedAdminUser,
  getAuthorizedAdminUserAny,
} from "@/lib/auth";
import { canViewAllPendaftar, hasPermission } from "@/lib/permissions";
import {
  importPendaftarFromExcelBuffer,
  type ImportPendaftarSummary,
} from "@/features/pendaftar-admin/excel";
import {
  adminOptionalFilesSchema,
  adminPendaftarEmisSchema,
  importPendaftarOptionsSchema,
  pendaftarPdfBatchSchema,
  type PendaftarPdfFormData,
} from "@/features/pendaftar-admin/schema";
import {
  createPendaftarByAdmin,
  getPendaftarsForPdf,
  updatePendaftarEmisByAdmin,
  type AdminPendaftarSavedResult,
} from "@/features/pendaftar-admin/service";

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

function revalidateAdminPendaftarPaths(pendaftarId?: string): void {
  revalidatePath("/admin");
  revalidatePath("/admin/pendaftar");
  revalidatePath("/admin/verifikasi");
  revalidatePath("/admin/gelombang");
  revalidatePath("/admin/audit-log");
  if (pendaftarId) {
    revalidatePath(`/admin/pendaftar/${pendaftarId}/edit`);
  }
  revalidatePath("/daftar");
  revalidatePath("/cek-status");
}

function extractSafeAdminError(
  error: unknown,
  fallbackMessage: string
): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    if (
      error.message.includes("prisma") ||
      error.message.includes("Prisma") ||
      error.message.includes("Unique constraint") ||
      error.message.includes("SELECT ") ||
      error.message.includes("INSERT ")
    ) {
      return fallbackMessage;
    }
    return error.message;
  }
  return fallbackMessage;
}

function parseFormDataPayload(formData: FormData) {
  const rawBiodata = {
    gelombangId: getFormString(formData, "gelombangId"),
    status: getFormString(formData, "status"),
    catatanVerifikasi: getFormString(formData, "catatanVerifikasi"),
    namaLengkap: getFormString(formData, "namaLengkap"),
    nik: getFormString(formData, "nik"),
    nisn: getFormString(formData, "nisn"),
    noKk: getFormString(formData, "noKk"),
    noAktaLahir: getFormString(formData, "noAktaLahir"),
    tempatLahir: getFormString(formData, "tempatLahir"),
    tanggalLahir: getFormString(formData, "tanggalLahir"),
    jenisKelamin: getFormString(formData, "jenisKelamin"),
    agama: getFormString(formData, "agama"),
    kewarganegaraan: getFormString(formData, "kewarganegaraan"),
    anakKe: getFormString(formData, "anakKe"),
    jumlahSaudara: getFormString(formData, "jumlahSaudara"),
    citaCita: getFormString(formData, "citaCita"),
    hobi: getFormString(formData, "hobi"),
    tinggalDengan: getFormString(formData, "tinggalDengan"),
    jarakKeSekolah: getFormString(formData, "jarakKeSekolah"),
    transportasi: getFormString(formData, "transportasi"),
    asalSekolah: getFormString(formData, "asalSekolah"),
    npsnAsal: getFormString(formData, "npsnAsal"),
    noKip: getFormString(formData, "noKip"),
    alamat: getFormString(formData, "alamat"),
    rt: getFormString(formData, "rt"),
    rw: getFormString(formData, "rw"),
    desaKelurahan: getFormString(formData, "desaKelurahan"),
    kecamatan: getFormString(formData, "kecamatan"),
    kabupaten: getFormString(formData, "kabupaten"),
    provinsi: getFormString(formData, "provinsi"),
    kodePos: getFormString(formData, "kodePos"),
    namaKepalaKeluarga: getFormString(formData, "namaKepalaKeluarga"),
    namaAyah: getFormString(formData, "namaAyah"),
    statusAyah: getFormString(formData, "statusAyah"),
    nikAyah: getFormString(formData, "nikAyah"),
    tempatLahirAyah: getFormString(formData, "tempatLahirAyah"),
    tanggalLahirAyah: getFormString(formData, "tanggalLahirAyah"),
    pendidikanAyah: getFormString(formData, "pendidikanAyah"),
    pekerjaanAyah: getFormString(formData, "pekerjaanAyah"),
    penghasilanAyah: getFormString(formData, "penghasilanAyah"),
    namaIbu: getFormString(formData, "namaIbu"),
    statusIbu: getFormString(formData, "statusIbu"),
    nikIbu: getFormString(formData, "nikIbu"),
    tempatLahirIbu: getFormString(formData, "tempatLahirIbu"),
    tanggalLahirIbu: getFormString(formData, "tanggalLahirIbu"),
    pendidikanIbu: getFormString(formData, "pendidikanIbu"),
    pekerjaanIbu: getFormString(formData, "pekerjaanIbu"),
    penghasilanIbu: getFormString(formData, "penghasilanIbu"),
    namaWali: getFormString(formData, "namaWali"),
    nikWali: getFormString(formData, "nikWali"),
    hubunganWali: getFormString(formData, "hubunganWali"),
    pendidikanWali: getFormString(formData, "pendidikanWali"),
    pekerjaanWali: getFormString(formData, "pekerjaanWali"),
    penghasilanWali: getFormString(formData, "penghasilanWali"),
    noHpWa: getFormString(formData, "noHpWa"),
    emailOrtu: getFormString(formData, "emailOrtu"),
  };

  const rawFiles = {
    kartuKeluarga: getFormFile(formData, "kartuKeluarga"),
    aktaKelahiran: getFormFile(formData, "aktaKelahiran"),
    pasFoto: getFormFile(formData, "pasFoto"),
    ijazahTkRa: getFormFile(formData, "ijazahTkRa"),
    kipPkhKks: getFormFile(formData, "kipPkhKks"),
  };

  return { rawBiodata, rawFiles };
}

/**
 * Server Action bagi PANITIA / SUPERADMIN untuk menginputkan murid baru lengkap (EMIS 4.0 & KK).
 */
export async function createPendaftarByAdminAction(
  formData: FormData
): Promise<ActionResponse<AdminPendaftarSavedResult>> {
  const adminUser = await getAuthorizedAdminUser("PENDAFTAR_WRITE");
  if (!adminUser) {
    return {
      success: false,
      error:
        "Akses ditolak. Anda tidak memiliki izin input atau edit data murid.",
    };
  }

  const { rawBiodata, rawFiles } = parseFormDataPayload(formData);
  const parsedData = adminPendaftarEmisSchema.safeParse(rawBiodata);
  if (!parsedData.success) {
    return {
      success: false,
      error:
        parsedData.error.issues[0]?.message ??
        "Mohon periksa kembali isian data calon murid dan orang tua.",
    };
  }

  const parsedFiles = adminOptionalFilesSchema.safeParse(rawFiles);
  if (!parsedFiles.success) {
    return {
      success: false,
      error:
        parsedFiles.error.issues[0]?.message ??
        "Format atau ukuran berkas tidak sesuai (maks. 2 MB).",
    };
  }

  try {
    const canVerify = hasPermission(
      adminUser.role,
      adminUser.permissions,
      "VERIFIKASI_MANAGE"
    );
    const created = await createPendaftarByAdmin(
      parsedData.data,
      parsedFiles.data,
      adminUser.id,
      canVerify
    );
    revalidateAdminPendaftarPaths();
    return { success: true, data: created };
  } catch (error: unknown) {
    console.error("[createPendaftarByAdminAction] Error:", error);
    return {
      success: false,
      error: extractSafeAdminError(
        error,
        "Gagal menyimpan data calon murid baru."
      ),
    };
  }
}

/**
 * Server Action bagi PANITIA / SUPERADMIN untuk melengkapi atau mengubah data EMIS 4.0 & KK pendaftar.
 */
export async function updatePendaftarEmisAction(
  pendaftarId: string,
  formData: FormData
): Promise<ActionResponse<AdminPendaftarSavedResult>> {
  const adminUser = await getAuthorizedAdminUser("PENDAFTAR_WRITE");
  if (!adminUser) {
    return {
      success: false,
      error:
        "Akses ditolak. Anda tidak memiliki izin input atau edit data murid.",
    };
  }

  if (!pendaftarId || pendaftarId.trim().length === 0) {
    return {
      success: false,
      error: "ID pendaftar tidak valid.",
    };
  }

  const { rawBiodata, rawFiles } = parseFormDataPayload(formData);
  const parsedData = adminPendaftarEmisSchema.safeParse(rawBiodata);
  if (!parsedData.success) {
    return {
      success: false,
      error:
        parsedData.error.issues[0]?.message ??
        "Mohon periksa kembali isian data calon murid dan orang tua.",
    };
  }

  const parsedFiles = adminOptionalFilesSchema.safeParse(rawFiles);
  if (!parsedFiles.success) {
    return {
      success: false,
      error:
        parsedFiles.error.issues[0]?.message ??
        "Format atau ukuran berkas tidak sesuai (maks. 2 MB).",
    };
  }

  try {
    const canVerify = hasPermission(
      adminUser.role,
      adminUser.permissions,
      "VERIFIKASI_MANAGE"
    );
    const canViewAll = canViewAllPendaftar(
      adminUser.role,
      adminUser.permissions
    );
    const updated = await updatePendaftarEmisByAdmin(
      pendaftarId,
      parsedData.data,
      parsedFiles.data,
      adminUser.id,
      canVerify,
      canViewAll
    );
    revalidateAdminPendaftarPaths(pendaftarId);
    return { success: true, data: updated };
  } catch (error: unknown) {
    console.error("[updatePendaftarEmisAction] Error:", error);
    return {
      success: false,
      error: extractSafeAdminError(
        error,
        "Gagal memperbarui data EMIS pendaftar."
      ),
    };
  }
}

const MAX_IMPORT_EXCEL_BYTES = 5 * 1024 * 1024;

/**
 * Server Action bagi Tim Guru / Panitia untuk mengimpor calon murid baru dari template Excel EMIS 4.0 & KK.
 */
export async function importPendaftarExcelAction(
  formData: FormData
): Promise<ActionResponse<ImportPendaftarSummary>> {
  const adminUser = await getAuthorizedAdminUser("PENDAFTAR_WRITE");
  if (!adminUser) {
    return {
      success: false,
      error:
        "Akses ditolak. Anda tidak memiliki izin mengimpor data murid baru.",
    };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return {
      success: false,
      error: "Pilih file template Excel (.xlsx) terlebih dahulu.",
    };
  }

  if (!file.name.toLowerCase().endsWith(".xlsx")) {
    return {
      success: false,
      error: "Format file tidak didukung. Gunakan file Excel (.xlsx).",
    };
  }

  if (file.size > MAX_IMPORT_EXCEL_BYTES) {
    return {
      success: false,
      error: "Ukuran file Excel maksimal 5 MB.",
    };
  }

  const parsedOptions = importPendaftarOptionsSchema.safeParse({
    gelombangId: getFormString(formData, "gelombangId"),
    submitMode: getFormString(formData, "submitMode") || "DRAFT",
  });

  if (!parsedOptions.success) {
    return {
      success: false,
      error:
        parsedOptions.error.issues[0]?.message ??
        "Pengaturan import tidak valid.",
    };
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const summary = await importPendaftarFromExcelBuffer(
      buffer,
      parsedOptions.data,
      adminUser.id
    );
    revalidateAdminPendaftarPaths();
    return { success: true, data: summary };
  } catch (error: unknown) {
    console.error("[importPendaftarExcelAction] Error:", error);
    return {
      success: false,
      error: extractSafeAdminError(
        error,
        "Gagal memproses file Excel data calon murid."
      ),
    };
  }
}

/**
 * Mengambil data lengkap EMIS 4.0 & KK untuk pencetakan PDF Formulir SPMB terisi (1 atau banyak siswa).
 */
export async function getPendaftarPdfDataAction(
  pendaftarIds: string[]
): Promise<ActionResponse<PendaftarPdfFormData[]>> {
  const adminUser = await getAuthorizedAdminUserAny([
    "PENDAFTAR_READ",
    "PENDAFTAR_READ_ALL",
    "PENDAFTAR_WRITE",
    "VERIFIKASI_MANAGE",
  ]);
  if (!adminUser) {
    return {
      success: false,
      error:
        "Akses ditolak. Anda tidak memiliki izin mencetak formulir pendaftar.",
    };
  }

  const parsed = pendaftarPdfBatchSchema.safeParse({ pendaftarIds });
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? "Pilih minimal 1 calon murid.",
    };
  }

  try {
    const scopeUserId = canViewAllPendaftar(
      adminUser.role,
      adminUser.permissions
    )
      ? undefined
      : adminUser.id;
    const rows = await getPendaftarsForPdf(
      parsed.data.pendaftarIds,
      scopeUserId
    );
    if (rows.length === 0) {
      return {
        success: false,
        error: "Data calon murid tidak ditemukan atau bukan tanggung jawab Anda.",
      };
    }
    return { success: true, data: rows };
  } catch (error: unknown) {
    console.error("[getPendaftarPdfDataAction] Error:", error);
    return {
      success: false,
      error: "Gagal mengambil data formulir PDF.",
    };
  }
}
