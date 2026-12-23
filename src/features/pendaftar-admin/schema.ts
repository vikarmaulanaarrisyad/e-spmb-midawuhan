import { z } from "zod";
import {
  ALLOWED_PENDAFTARAN_MIME_TYPES,
  MAX_PENDAFTARAN_FILE_BYTES,
} from "@/features/pendaftaran/schema";

const NIK_16_REGEX = /^\d{16}$/;
const NISN_10_REGEX = /^\d{10}$/;
const NPSN_8_REGEX = /^\d{8}$/;
const KODE_POS_5_REGEX = /^\d{5}$/;
const DATE_YYYY_MM_DD_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const WA_NUMBER_REGEX = /^(?:\+62|62|0)8[1-9][0-9]{6,11}$/;
const DIGITS_ONLY_REGEX = /^\d+$/;

export const EMIS_STATUS_ORTU_OPTIONS = [
  "Masih Hidup",
  "Sudah Meninggal",
  "Tidak Diketahui",
] as const;

export const EMIS_PENDIDIKAN_OPTIONS = [
  "Tidak Sekolah",
  "SD / Sederajat",
  "SMP / Sederajat",
  "SMA / Sederajat",
  "D1",
  "D2",
  "D3",
  "D4 / S1",
  "S2",
  "S3",
] as const;

export const EMIS_PEKERJAAN_OPTIONS = [
  "Tidak Bekerja",
  "Ibu Rumah Tangga",
  "Petani / Pekebun",
  "Nelayan",
  "Pedagang / Wiraswasta",
  "Karyawan Swasta",
  "PNS / TNI / Polri",
  "Guru / Dosen",
  "Buruh Harian Lepas",
  "Pensiunan",
  "Lainnya",
] as const;

export const EMIS_PENGHASILAN_OPTIONS = [
  "Tidak Berpenghasilan",
  "Kurang dari Rp 500.000",
  "Rp 500.000 - Rp 1.000.000",
  "Rp 1.000.001 - Rp 2.000.000",
  "Rp 2.000.001 - Rp 3.000.000",
  "Rp 3.000.001 - Rp 5.000.000",
  "Lebih dari Rp 5.000.000",
] as const;

export const EMIS_TINGGAL_DENGAN_OPTIONS = [
  "Orang Tua Kandung",
  "Wali / Kerabat",
  "Panti Asuhan / Pondok",
  "Lainnya",
] as const;

export const EMIS_JARAK_OPTIONS = [
  "Kurang dari 1 km",
  "1 - 3 km",
  "3 - 5 km",
  "5 - 10 km",
  "Lebih dari 10 km",
] as const;

export const EMIS_TRANSPORTASI_OPTIONS = [
  "Jalan Kaki",
  "Sepeda",
  "Sepeda Motor / Antar Jemput",
  "Angkutan Umum",
  "Mobil Pribadi",
  "Lainnya",
] as const;

export const EMIS_CITA_CITA_OPTIONS = [
  "Guru / Dosen",
  "Dokter / Tenaga Kesehatan",
  "PNS / TNI / Polri",
  "Pengusaha / Wiraswasta",
  "Ulama / Dai / Hafidz",
  "Ilmuwan / Insinyur",
  "Seniman / Olahragawan",
  "Lainnya",
] as const;

export const EMIS_HOBI_OPTIONS = [
  "Membaca",
  "Menulis / Menggambar",
  "Olahraga",
  "Kesenian / Musik Islami",
  "Mengaji / Tilawah",
  "Sains / Eksperimen",
  "Lainnya",
] as const;

function optionalDigitsRegex(regex: RegExp, message: string) {
  return z
    .string()
    .trim()
    .refine((value) => value === "" || regex.test(value), message);
}

function isStrictCalendarDate(value: string, mustNotBeFuture = false): boolean {
  if (!DATE_YYYY_MM_DD_REGEX.test(value)) {
    return false;
  }
  const [yearStr, monthStr, dayStr] = value.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() + 1 !== month ||
    parsed.getUTCDate() !== day
  ) {
    return false;
  }

  if (mustNotBeFuture) {
    const now = new Date();
    const todayUtc = Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate()
    );
    if (parsed.getTime() > todayUtc) {
      return false;
    }
  }

  return true;
}

function optionalDateSchema(message: string) {
  return z
    .string()
    .trim()
    .refine(
      (value) => value === "" || isStrictCalendarDate(value, true),
      message
    );
}

const adminPendaftarEmisBaseSchema = z.object({
  // Jalur Gelombang & Status
  gelombangId: z.string().min(1, "Gelombang pendaftaran wajib dipilih."),
  status: z.enum([
    "DRAFT",
    "MENUNGGU_VERIFIKASI",
    "PERLU_PERBAIKAN",
    "TERVERIFIKASI",
    "DITERIMA",
    "DITOLAK",
  ]),
  catatanVerifikasi: z
    .string()
    .trim()
    .max(500, "Catatan verifikasi maksimal 500 karakter."),

  // Identitas Calon Murid (Sesuai KK & EMIS 4.0)
  namaLengkap: z
    .string()
    .trim()
    .min(3, "Nama lengkap calon murid minimal 3 karakter.")
    .max(120, "Nama lengkap maksimal 120 karakter."),
  nik: z
    .string()
    .trim()
    .regex(NIK_16_REGEX, "NIK calon murid harus 16 digit angka."),
  nisn: optionalDigitsRegex(
    NISN_10_REGEX,
    "NISN harus 10 digit angka jika diisi."
  ),
  noKk: z
    .string()
    .trim()
    .regex(NIK_16_REGEX, "Nomor Kartu Keluarga (KK) harus 16 digit angka."),
  noAktaLahir: z
    .string()
    .trim()
    .max(60, "Nomor Akta Kelahiran maksimal 60 karakter."),
  tempatLahir: z
    .string()
    .trim()
    .min(2, "Tempat lahir wajib diisi.")
    .max(80, "Tempat lahir maksimal 80 karakter."),
  tanggalLahir: z
    .string()
    .refine(
      (value) => isStrictCalendarDate(value, true),
      "Tanggal lahir wajib valid (YYYY-MM-DD) dan tidak melebihi hari ini."
    ),
  jenisKelamin: z.enum(["LAKI_LAKI", "PEREMPUAN"], {
    message: "Pilih jenis kelamin calon murid.",
  }),
  agama: z.string().trim().min(1, "Agama wajib diisi.").max(30),
  kewarganegaraan: z
    .string()
    .trim()
    .min(1, "Kewarganegaraan wajib diisi.")
    .max(30),
  anakKe: optionalDigitsRegex(
    DIGITS_ONLY_REGEX,
    "Anak ke- harus berupa angka."
  ),
  jumlahSaudara: optionalDigitsRegex(
    DIGITS_ONLY_REGEX,
    "Jumlah saudara harus berupa angka."
  ),
  citaCita: z.string().trim().max(60),
  hobi: z.string().trim().max(60),
  tinggalDengan: z.string().trim().max(60),
  jarakKeSekolah: z.string().trim().max(60),
  transportasi: z.string().trim().max(60),
  asalSekolah: z.string().trim().max(120),
  npsnAsal: optionalDigitsRegex(
    NPSN_8_REGEX,
    "NPSN TK/RA asal harus 8 digit angka jika diisi."
  ),
  noKip: z.string().trim().max(40),

  // Alamat Lengkap Sesuai Kartu Keluarga (KK)
  alamat: z
    .string()
    .trim()
    .min(5, "Alamat Dusun/Jalan wajib diisi (minimal 5 karakter).")
    .max(300, "Alamat maksimal 300 karakter."),
  rt: optionalDigitsRegex(/^\d{1,3}$/, "RT maksimal 3 digit angka."),
  rw: optionalDigitsRegex(/^\d{1,3}$/, "RW maksimal 3 digit angka."),
  desaKelurahan: z.string().trim().max(80),
  kecamatan: z.string().trim().max(80),
  kabupaten: z.string().trim().max(80),
  provinsi: z.string().trim().max(80),
  kodePos: optionalDigitsRegex(
    KODE_POS_5_REGEX,
    "Kode pos harus 5 digit angka jika diisi."
  ),

  // Kepala Keluarga & Data Ayah (Sesuai KK & EMIS 4.0)
  namaKepalaKeluarga: z.string().trim().max(120),
  namaAyah: z
    .string()
    .trim()
    .min(2, "Nama ayah kandung wajib diisi.")
    .max(120, "Nama ayah maksimal 120 karakter."),
  statusAyah: z.string().trim().max(40),
  nikAyah: optionalDigitsRegex(
    NIK_16_REGEX,
    "NIK ayah harus 16 digit angka jika diisi."
  ),
  tempatLahirAyah: z.string().trim().max(80),
  tanggalLahirAyah: optionalDateSchema("Tanggal lahir ayah tidak valid."),
  pendidikanAyah: z.string().trim().max(50),
  pekerjaanAyah: z.string().trim().max(80),
  penghasilanAyah: z.string().trim().max(60),

  // Data Ibu (Sesuai KK & EMIS 4.0)
  namaIbu: z
    .string()
    .trim()
    .min(2, "Nama ibu kandung wajib diisi.")
    .max(120, "Nama ibu maksimal 120 karakter."),
  statusIbu: z.string().trim().max(40),
  nikIbu: optionalDigitsRegex(
    NIK_16_REGEX,
    "NIK ibu harus 16 digit angka jika diisi."
  ),
  tempatLahirIbu: z.string().trim().max(80),
  tanggalLahirIbu: optionalDateSchema("Tanggal lahir ibu tidak valid."),
  pendidikanIbu: z.string().trim().max(50),
  pekerjaanIbu: z.string().trim().max(80),
  penghasilanIbu: z.string().trim().max(60),

  // Data Wali & Kontak Aktif
  namaWali: z.string().trim().max(120),
  nikWali: optionalDigitsRegex(
    NIK_16_REGEX,
    "NIK wali harus 16 digit angka jika diisi."
  ),
  hubunganWali: z.string().trim().max(60),
  pendidikanWali: z.string().trim().max(50),
  pekerjaanWali: z.string().trim().max(80),
  penghasilanWali: z.string().trim().max(60),
  noHpWa: z
    .string()
    .trim()
    .transform((val) => val.replace(/[\s-]/g, ""))
    .refine(
      (val) => WA_NUMBER_REGEX.test(val),
      "Nomor WhatsApp aktif tidak valid (contoh: 081234567890)."
    ),
  emailOrtu: z
    .string()
    .trim()
    .refine(
      (val) => val === "" || z.string().email().safeParse(val).success,
      "Format email orang tua tidak valid."
    ),
});

export const adminPendaftarEmisSchema = adminPendaftarEmisBaseSchema.superRefine(
  (data, ctx) => {
    if (
      (data.status === "PERLU_PERBAIKAN" || data.status === "DITOLAK") &&
      data.catatanVerifikasi.trim().length < 3
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["catatanVerifikasi"],
        message:
          "Catatan verifikasi wajib diisi (minimal 3 karakter) untuk status Perlu Perbaikan atau Ditolak.",
      });
    }
  }
);

function createOptionalAdminDocumentSchema(label: string) {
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

export const adminOptionalFilesSchema = z.object({
  kartuKeluarga: createOptionalAdminDocumentSchema("Kartu Keluarga (KK)"),
  aktaKelahiran: createOptionalAdminDocumentSchema("Akta Kelahiran"),
  pasFoto: createOptionalAdminDocumentSchema("Pas Foto"),
  ijazahTkRa: createOptionalAdminDocumentSchema("Ijazah / SKL TK/RA"),
  kipPkhKks: createOptionalAdminDocumentSchema("Kartu KIP / PKH / KKS"),
});

export type AdminPendaftarEmisInput = z.infer<typeof adminPendaftarEmisSchema>;
export type AdminOptionalFilesInput = z.infer<typeof adminOptionalFilesSchema>;

export const importPendaftarOptionsSchema = z.object({
  gelombangId: z.string().min(1, "Gelombang pendaftaran wajib dipilih."),
  submitMode: z.enum(["DRAFT", "MENUNGGU_VERIFIKASI"]).default("DRAFT"),
});

export type ImportPendaftarOptionsInput = z.infer<
  typeof importPendaftarOptionsSchema
>;

export const pendaftarPdfBatchSchema = z.object({
  pendaftarIds: z
    .array(z.string().min(1))
    .min(1, "Pilih minimal 1 pendaftar untuk dicetak ke PDF."),
});

export interface PendaftarPdfFormData {
  id: string;
  nomorPendaftaran: string;
  gelombangNama: string;
  tahunAjaran: string;
  status: string;
  penanggungJawabName: string | null;
  createdAtIso: string;
  namaLengkap: string;
  nik: string;
  nisn: string;
  noKk: string;
  noAktaLahir: string;
  tempatLahir: string;
  tanggalLahir: string;
  jenisKelamin: "LAKI_LAKI" | "PEREMPUAN";
  agama: string;
  kewarganegaraan: string;
  anakKe: string;
  jumlahSaudara: string;
  citaCita: string;
  hobi: string;
  tinggalDengan: string;
  jarakKeSekolah: string;
  transportasi: string;
  asalSekolah: string;
  npsnAsal: string;
  noKip: string;
  alamat: string;
  rt: string;
  rw: string;
  desaKelurahan: string;
  kecamatan: string;
  kabupaten: string;
  provinsi: string;
  kodePos: string;
  namaKepalaKeluarga: string;
  namaAyah: string;
  statusAyah: string;
  nikAyah: string;
  tempatLahirAyah: string;
  tanggalLahirAyah: string;
  pendidikanAyah: string;
  pekerjaanAyah: string;
  penghasilanAyah: string;
  namaIbu: string;
  statusIbu: string;
  nikIbu: string;
  tempatLahirIbu: string;
  tanggalLahirIbu: string;
  pendidikanIbu: string;
  pekerjaanIbu: string;
  penghasilanIbu: string;
  namaWali: string;
  nikWali: string;
  hubunganWali: string;
  pendidikanWali: string;
  pekerjaanWali: string;
  penghasilanWali: string;
  noHpWa: string;
  emailOrtu: string;
  dokumenJenisList: string[];
}
