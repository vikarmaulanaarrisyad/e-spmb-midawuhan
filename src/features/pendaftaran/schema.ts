import { z } from "zod";

export const MAX_PENDAFTARAN_FILE_BYTES = 2 * 1024 * 1024; // 2 MB sesuai RULES.md
export const ALLOWED_PENDAFTARAN_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "application/pdf",
] as const;

const NIK_16_REGEX = /^\d{16}$/;
const NISN_10_REGEX = /^\d{10}$/;
const DATE_YYYY_MM_DD_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const WA_NUMBER_REGEX = /^(?:\+62|62|0)8[1-9][0-9]{6,11}$/;
const NOMOR_PENDAFTARAN_REGEX = /^SPMB-\d{4}-\d{4}$/;

function isValidPastOrTodayDate(dateStr: string): boolean {
  if (!DATE_YYYY_MM_DD_REGEX.test(dateStr)) {
    return false;
  }
  const [yearStr, monthStr, dayStr] = dateStr.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() + 1 !== month ||
    date.getUTCDate() !== day
  ) {
    return false;
  }
  const todayEnd = new Date();
  todayEnd.setUTCHours(23, 59, 59, 999);
  return date <= todayEnd;
}

export const pendaftaranBiodataSchema = z.object({
  // Data Calon Murid
  namaLengkap: z
    .string()
    .trim()
    .min(3, "Nama lengkap calon murid minimal 3 karakter.")
    .max(120, "Nama lengkap maksimal 120 karakter."),
  nik: z
    .string()
    .trim()
    .regex(NIK_16_REGEX, "NIK harus terdiri dari 16 digit angka."),
  nisn: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || NISN_10_REGEX.test(value),
      "NISN harus terdiri dari 10 digit angka jika diisi."
    ),
  noKk: z
    .string()
    .trim()
    .regex(NIK_16_REGEX, "Nomor KK harus terdiri dari 16 digit angka."),
  tempatLahir: z
    .string()
    .trim()
    .min(2, "Tempat lahir wajib diisi.")
    .max(80, "Tempat lahir maksimal 80 karakter."),
  tanggalLahir: z
    .string()
    .regex(DATE_YYYY_MM_DD_REGEX, "Tanggal lahir wajib diisi (YYYY-MM-DD).")
    .refine(isValidPastOrTodayDate, "Tanggal lahir tidak valid."),
  jenisKelamin: z.enum(["LAKI_LAKI", "PEREMPUAN"], {
    message: "Pilih jenis kelamin calon murid.",
  }),
  asalSekolah: z
    .string()
    .trim()
    .max(120, "Nama asal TK/RA maksimal 120 karakter."),
  alamat: z
    .string()
    .trim()
    .min(5, "Alamat lengkap wajib diisi (minimal 5 karakter).")
    .max(300, "Alamat maksimal 300 karakter."),

  // Data Orang Tua / Wali
  namaAyah: z
    .string()
    .trim()
    .min(2, "Nama ayah kandung wajib diisi.")
    .max(120, "Nama ayah maksimal 120 karakter."),
  pekerjaanAyah: z
    .string()
    .trim()
    .max(80, "Pekerjaan ayah maksimal 80 karakter."),
  namaIbu: z
    .string()
    .trim()
    .min(2, "Nama ibu kandung wajib diisi.")
    .max(120, "Nama ibu maksimal 120 karakter."),
  pekerjaanIbu: z
    .string()
    .trim()
    .max(80, "Pekerjaan ibu maksimal 80 karakter."),
  namaWali: z.string().trim().max(120, "Nama wali maksimal 120 karakter."),
  noHpWa: z
    .string()
    .trim()
    .transform((val) => val.replace(/[\s-]/g, ""))
    .refine(
      (val) => WA_NUMBER_REGEX.test(val),
      "Nomor WhatsApp tidak valid (contoh: 081234567890)."
    ),
  emailOrtu: z
    .string()
    .trim()
    .refine(
      (val) => val === "" || z.string().email().safeParse(val).success,
      "Format email orang tua tidak valid."
    ),
});

function validateUploadedFile(
  file: unknown,
  label: string,
  required: boolean
): file is File {
  if (file === null || file === undefined) {
    return !required;
  }
  if (!(file instanceof File) || file.size === 0) {
    return !required;
  }
  if (
    !(ALLOWED_PENDAFTARAN_MIME_TYPES as readonly string[]).includes(file.type)
  ) {
    throw new Error(
      `${label}: Format file tidak didukung. Gunakan JPG, PNG, atau PDF.`
    );
  }
  if (file.size > MAX_PENDAFTARAN_FILE_BYTES) {
    throw new Error(`${label}: Ukuran file melebihi batas maksimal 2 MB.`);
  }
  return true;
}

function createRequiredDocumentSchema(label: string) {
  return z
    .custom<File>((value) => value instanceof File && value.size > 0, {
      message: `${label} wajib diunggah.`,
    })
    .refine(
      (file) =>
        (ALLOWED_PENDAFTARAN_MIME_TYPES as readonly string[]).includes(
          file.type
        ),
      {
        message: `${label}: Format file harus JPG, PNG, atau PDF.`,
      }
    )
    .refine((file) => file.size <= MAX_PENDAFTARAN_FILE_BYTES, {
      message: `${label}: Ukuran file maksimal 2 MB.`,
    });
}

function createOptionalDocumentSchema(label: string) {
  return z
    .custom<File | null | undefined>(
      (value) =>
        value === null ||
        value === undefined ||
        (value instanceof File && value.size > 0),
      {
        message: `${label}: File tidak valid.`,
      }
    )
    .refine(
      (file) =>
        !file ||
        (ALLOWED_PENDAFTARAN_MIME_TYPES as readonly string[]).includes(
          file.type
        ),
      {
        message: `${label}: Format file harus JPG, PNG, atau PDF.`,
      }
    )
    .refine((file) => !file || file.size <= MAX_PENDAFTARAN_FILE_BYTES, {
      message: `${label}: Ukuran file maksimal 2 MB.`,
    })
    .optional()
    .nullable();
}

export const pendaftaranFilesSchema = z.object({
  kartuKeluarga: createRequiredDocumentSchema("Kartu Keluarga (KK)"),
  aktaKelahiran: createRequiredDocumentSchema("Akta Kelahiran"),
  pasFoto: createRequiredDocumentSchema("Pas Foto Calon Murid"),
  ijazahTkRa: createOptionalDocumentSchema("Ijazah / SKL TK/RA"),
});

export const pendaftaranFullSchema = pendaftaranBiodataSchema.extend(
  pendaftaranFilesSchema.shape
);

export const cekStatusSchema = z.object({
  nomorPendaftaran: z
    .string()
    .trim()
    .toUpperCase()
    .regex(
      NOMOR_PENDAFTARAN_REGEX,
      "Format nomor pendaftaran harus SPMB-YYYY-XXXX (contoh: SPMB-2026-0001)."
    ),
  verifikasiIdentitas: z
    .string()
    .trim()
    .refine(
      (val) =>
        NIK_16_REGEX.test(val) ||
        (DATE_YYYY_MM_DD_REGEX.test(val) && isValidPastOrTodayDate(val)),
      "Masukkan NIK (16 digit angka) atau Tanggal Lahir yang valid (YYYY-MM-DD)."
    ),
});

export type PendaftaranBiodataInput = z.infer<typeof pendaftaranBiodataSchema>;
export type PendaftaranFilesInput = z.infer<typeof pendaftaranFilesSchema>;
export type PendaftaranFullInput = z.infer<typeof pendaftaranFullSchema>;
export type CekStatusInput = z.infer<typeof cekStatusSchema>;

export const resubmitDokumenWaliSchema = cekStatusSchema
  .extend({
    kartuKeluarga: createOptionalDocumentSchema("Kartu Keluarga (KK)"),
    aktaKelahiran: createOptionalDocumentSchema("Akta Kelahiran"),
    pasFoto: createOptionalDocumentSchema("Pas Foto Calon Murid"),
    ijazahTkRa: createOptionalDocumentSchema("Ijazah / SKL TK/RA"),
  })
  .refine(
    (data) =>
      Boolean(
        data.kartuKeluarga ||
          data.aktaKelahiran ||
          data.pasFoto ||
          data.ijazahTkRa
      ),
    {
      message: "Unggah minimal 1 berkas perbaikan terlebih dahulu.",
      path: ["kartuKeluarga"],
    }
  );

export type ResubmitDokumenWaliInput = z.infer<
  typeof resubmitDokumenWaliSchema
>;

export { validateUploadedFile };
