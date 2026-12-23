import { z } from "zod";
import { PERMISSION_KEYS } from "@/lib/permissions";

const permissionEnum = z.enum(PERMISSION_KEYS);

export const rolePanitiaFormSchema = z.object({
  nama: z
    .string()
    .trim()
    .min(2, "Nama role minimal 2 karakter.")
    .max(80, "Nama role maksimal 80 karakter."),
  kode: z
    .string()
    .trim()
    .max(40, "Kode role maksimal 40 karakter.")
    .optional()
    .or(z.literal("")),
  deskripsi: z
    .string()
    .trim()
    .max(250, "Deskripsi maksimal 250 karakter.")
    .optional()
    .or(z.literal("")),
  permissions: z
    .array(permissionEnum)
    .min(1, "Pilih minimal 1 hak akses menu/aksi untuk role ini."),
  isActive: z.boolean().default(true),
});

export type RolePanitiaFormInput = z.input<typeof rolePanitiaFormSchema>;
export type RolePanitiaFormValues = z.output<typeof rolePanitiaFormSchema>;

export const updateRolePanitiaSchema = rolePanitiaFormSchema.extend({
  id: z.string().min(1, "ID role tidak valid."),
});

export type UpdateRolePanitiaInput = z.input<typeof updateRolePanitiaSchema>;
export type UpdateRolePanitiaValues = z.output<typeof updateRolePanitiaSchema>;

export const deleteRolePanitiaSchema = z.object({
  id: z.string().min(1, "ID role tidak valid."),
});

export type DeleteRolePanitiaInput = z.infer<typeof deleteRolePanitiaSchema>;

export const roleTableQuerySchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(5).max(100).default(10),
  search: z.string().trim().max(100).optional().default(""),
  sortBy: z.enum(["nama", "kode", "createdAt"]).default("nama"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
});

export type RoleTableQueryInput = z.infer<typeof roleTableQuerySchema>;

export const createPanitiaUserSchema = z.object({
  guruId: z.string().optional().or(z.literal("")),
  name: z
    .string()
    .trim()
    .min(2, "Nama lengkap minimal 2 karakter.")
    .max(120, "Nama maksimal 120 karakter."),
  email: z
    .string()
    .trim()
    .email("Format email tidak valid.")
    .transform((val) => val.toLowerCase()),
  password: z
    .string()
    .trim()
    .min(8, "Password minimal 8 karakter.")
    .max(100, "Password maksimal 100 karakter."),
  rolePanitiaId: z.string().min(1, "Pilih role panitia terlebih dahulu."),
  isActive: z.boolean().default(true),
});

export type CreatePanitiaUserInput = z.input<typeof createPanitiaUserSchema>;
export type CreatePanitiaUserValues = z.output<typeof createPanitiaUserSchema>;

export const updatePanitiaUserSchema = z.object({
  id: z.string().min(1, "ID akun tidak valid."),
  name: z
    .string()
    .trim()
    .min(2, "Nama lengkap minimal 2 karakter.")
    .max(120, "Nama maksimal 120 karakter."),
  email: z
    .string()
    .trim()
    .email("Format email tidak valid.")
    .transform((val) => val.toLowerCase()),
  rolePanitiaId: z.string().optional().or(z.literal("")),
  newPassword: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .refine(
      (val) => !val || val.length >= 8,
      "Password baru minimal 8 karakter."
    ),
  isActive: z.boolean().default(true),
});

export type UpdatePanitiaUserInput = z.input<typeof updatePanitiaUserSchema>;
export type UpdatePanitiaUserValues = z.output<typeof updatePanitiaUserSchema>;

export const deletePanitiaUserSchema = z.object({
  id: z.string().min(1, "ID akun tidak valid."),
});

export type DeletePanitiaUserInput = z.infer<typeof deletePanitiaUserSchema>;

export const userTableQuerySchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(5).max(100).default(10),
  search: z.string().trim().max(100).optional().default(""),
  rolePanitiaId: z.string().optional().default("ALL"),
  sortBy: z.enum(["name", "email", "createdAt"]).default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export type UserTableQueryInput = z.infer<typeof userTableQuerySchema>;

export const KOP_POSISI_LOGO_VALUES = [
  "KIRI",
  "KANAN",
  "KIRI_KANAN",
  "TANPA_LOGO",
] as const;

export type KopPosisiLogo = (typeof KOP_POSISI_LOGO_VALUES)[number];

export const KOP_PERATAAN_TEXT_VALUES = ["TENGAH", "KIRI"] as const;

export type KopPerataanText = (typeof KOP_PERATAAN_TEXT_VALUES)[number];

const logoDataUrlSchema = z
  .string()
  .trim()
  .max(
    450_000,
    "Ukuran file logo setelah kompresi terlalu besar (maks. ~300 KB)."
  )
  .refine(
    (val) =>
      val.length === 0 ||
      /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(val),
    "Format logo harus berupa gambar PNG, JPG, atau WEBP yang valid."
  );

export const madrasahSettingsSchema = z.object({
  namaMadrasah: z
    .string()
    .trim()
    .min(3, "Nama madrasah minimal 3 karakter.")
    .max(120, "Nama madrasah maksimal 120 karakter."),
  npsn: z
    .string()
    .trim()
    .min(4, "NPSN minimal 4 karakter.")
    .max(20, "NPSN maksimal 20 karakter."),
  alamatMadrasah: z
    .string()
    .trim()
    .min(5, "Alamat madrasah minimal 5 karakter.")
    .max(250, "Alamat madrasah maksimal 250 karakter."),
  noWaPanitia: z
    .string()
    .trim()
    .regex(
      /^(\+62|62|0)8[1-9][0-9]{7,12}$/,
      "Nomor WhatsApp panitia harus format Indonesia (contoh: 081234567890 atau 6281234567890)."
    ),
  jamLayanan: z
    .string()
    .trim()
    .min(3, "Jam layanan wajib diisi.")
    .max(120, "Jam layanan maksimal 120 karakter."),
  tahunAjaranAktif: z
    .string()
    .trim()
    .regex(/^\d{4}\/\d{4}$/, "Format tahun ajaran harus YYYY/YYYY (contoh: 2026/2027)."),
  namaKepalaMadrasah: z
    .string()
    .trim()
    .min(3, "Nama Kepala Madrasah minimal 3 karakter.")
    .max(120, "Nama Kepala Madrasah maksimal 120 karakter."),
  nipKepalaMadrasah: z
    .string()
    .trim()
    .max(30, "NIP maksimal 30 karakter.")
    .default("-"),
  namaKetuaPanitia: z
    .string()
    .trim()
    .min(3, "Nama Ketua Panitia minimal 3 karakter.")
    .max(120, "Nama Ketua Panitia maksimal 120 karakter."),
  kopBaris1: z
    .string()
    .trim()
    .max(140, "Baris 1 kop maksimal 140 karakter."),
  kopBaris2: z
    .string()
    .trim()
    .max(140, "Baris 2 kop maksimal 140 karakter."),
  kopKontak: z
    .string()
    .trim()
    .max(180, "Info kontak/website kop maksimal 180 karakter."),
  kopPosisiLogo: z.enum(KOP_POSISI_LOGO_VALUES),
  kopPerataanText: z.enum(KOP_PERATAAN_TEXT_VALUES),
  kopLogoKiriDataUrl: logoDataUrlSchema,
  kopLogoKananDataUrl: logoDataUrlSchema,
  namaMi01: z
    .string()
    .trim()
    .min(3, "Nama MI 01 minimal 3 karakter.")
    .max(120, "Nama MI 01 maksimal 120 karakter."),
  npsnMi01: z
    .string()
    .trim()
    .max(20, "NPSN MI 01 maksimal 20 karakter."),
  kepalaMi01: z
    .string()
    .trim()
    .min(3, "Nama Kepala MI 01 minimal 3 karakter.")
    .max(120, "Nama Kepala MI 01 maksimal 120 karakter."),
  nipKepalaMi01: z
    .string()
    .trim()
    .max(30, "NIP Kepala MI 01 maksimal 30 karakter."),
  namaMi02: z
    .string()
    .trim()
    .min(3, "Nama MI 02 minimal 3 karakter.")
    .max(120, "Nama MI 02 maksimal 120 karakter."),
  npsnMi02: z
    .string()
    .trim()
    .max(20, "NPSN MI 02 maksimal 20 karakter."),
  kepalaMi02: z
    .string()
    .trim()
    .min(3, "Nama Kepala MI 02 minimal 3 karakter.")
    .max(120, "Nama Kepala MI 02 maksimal 120 karakter."),
  nipKepalaMi02: z
    .string()
    .trim()
    .max(30, "NIP Kepala MI 02 maksimal 30 karakter."),
});

export type MadrasahSettingsInput = z.input<typeof madrasahSettingsSchema>;
export type MadrasahSettingsValues = z.output<typeof madrasahSettingsSchema>;

export interface MadrasahSettingsData {
  namaMadrasah: string;
  npsn: string;
  alamatMadrasah: string;
  noWaPanitia: string;
  jamLayanan: string;
  tahunAjaranAktif: string;
  namaKepalaMadrasah: string;
  nipKepalaMadrasah: string;
  namaKetuaPanitia: string;
  kopBaris1: string;
  kopBaris2: string;
  kopKontak: string;
  kopPosisiLogo: KopPosisiLogo;
  kopPerataanText: KopPerataanText;
  kopLogoKiriDataUrl: string;
  kopLogoKananDataUrl: string;
  namaMi01: string;
  npsnMi01: string;
  kepalaMi01: string;
  nipKepalaMi01: string;
  namaMi02: string;
  npsnMi02: string;
  kepalaMi02: string;
  nipKepalaMi02: string;
}

export const DEFAULT_MADRASAH_SETTINGS: MadrasahSettingsData = {
  namaMadrasah: "MI Bustanul Huda Dawuhan",
  npsn: "60711234",
  alamatMadrasah:
    "Desa Dawuhan, Kec. Wanayasa, Kab. Banjarnegara, Jawa Tengah 53457",
  noWaPanitia: "6281234567890",
  jamLayanan: "Senin – Sabtu pukul 07.30 – 13.00 WIB",
  tahunAjaranAktif: "2026/2027",
  namaKepalaMadrasah: "Afwah, S.Ag & Heni Fujiati, S.Pd.I",
  nipKepalaMadrasah: "-",
  namaKetuaPanitia: "Panitia Penerimaan Murid Baru",
  kopBaris1: "LEMBAGA PENDIDIKAN MA'ARIF NU",
  kopBaris2: "PANITIA SISTEM PENERIMAAN MURID BARU (SPMB)",
  kopKontak: "",
  kopPosisiLogo: "KIRI",
  kopPerataanText: "TENGAH",
  kopLogoKiriDataUrl: "",
  kopLogoKananDataUrl: "",
  namaMi01: "MI Bustanul Huda 01 Dawuhan",
  npsnMi01: "",
  kepalaMi01: "Afwah, S.Ag",
  nipKepalaMi01: "-",
  namaMi02: "MI Bustanul Huda 02 Dawuhan",
  npsnMi02: "",
  kepalaMi02: "Heni Fujiati, S.Pd.I",
  nipKepalaMi02: "-",
};

export interface UnitMadrasahResolved {
  lembagaKey: "MI_01" | "MI_02" | null;
  shortLabel: string;
  namaMadrasah: string;
  npsn: string;
  namaKepalaMadrasah: string;
  nipKepalaMadrasah: string;
}

/**
 * Mengembalikan identitas madrasah & kepala madrasah sesuai penempatan pasca-MATSAMA
 * (MI 01, MI 02, atau SPMB Gabungan bila belum ditentukan).
 */
export function resolveUnitMadrasahInfo(
  settings: MadrasahSettingsData = DEFAULT_MADRASAH_SETTINGS,
  lembagaTujuan?: "MI_01" | "MI_02" | null
): UnitMadrasahResolved {
  if (lembagaTujuan === "MI_01") {
    return {
      lembagaKey: "MI_01",
      shortLabel: "MI 01",
      namaMadrasah: settings.namaMi01 || "MI Bustanul Huda 01 Dawuhan",
      npsn: settings.npsnMi01.trim() || settings.npsn,
      namaKepalaMadrasah: settings.kepalaMi01 || "Afwah, S.Ag",
      nipKepalaMadrasah: settings.nipKepalaMi01 || "-",
    };
  }
  if (lembagaTujuan === "MI_02") {
    return {
      lembagaKey: "MI_02",
      shortLabel: "MI 02",
      namaMadrasah: settings.namaMi02 || "MI Bustanul Huda 02 Dawuhan",
      npsn: settings.npsnMi02.trim() || settings.npsn,
      namaKepalaMadrasah: settings.kepalaMi02 || "Heni Fujiati, S.Pd.I",
      nipKepalaMadrasah: settings.nipKepalaMi02 || "-",
    };
  }
  return {
    lembagaKey: null,
    shortLabel: "Belum Ditetapkan",
    namaMadrasah: settings.namaMadrasah,
    npsn: settings.npsn,
    namaKepalaMadrasah: settings.namaKepalaMadrasah,
    nipKepalaMadrasah: settings.nipKepalaMadrasah,
  };
}
