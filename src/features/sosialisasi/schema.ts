import { z } from "zod";

export const STATUS_SOSIALISASI_VALUES = [
  "RENCANA",
  "TERKIRIM",
  "SELESAI",
  "DIBATALKAN",
] as const;

export const statusSosialisasiSchema = z.enum(STATUS_SOSIALISASI_VALUES);

export const sosialisasiFilterQuerySchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(100).default(""),
  status: z
    .enum(["ALL", "RENCANA", "TERKIRIM", "SELESAI", "DIBATALKAN"])
    .default("ALL"),
  guruId: z.string().trim().default("ALL"),
  sortBy: z
    .enum(["tanggalKunjungan", "namaTkRa", "nomorSurat", "status", "createdAt"])
    .default("tanggalKunjungan"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
});

export const petugasAssignmentSchema = z.object({
  guruId: z.string().min(1),
  peran: z
    .string()
    .trim()
    .min(1, "Peran petugas wajib diisi.")
    .max(60, "Peran petugas maksimal 60 karakter.")
    .default("Petugas Sosialisasi"),
});

export const sosialisasiFormSchema = z.object({
  nomorSurat: z
    .string()
    .trim()
    .max(80, "Nomor surat maksimal 80 karakter.")
    .optional()
    .or(z.literal("")),
  namaTkRa: z
    .string()
    .trim()
    .min(3, "Nama TK / RA tujuan minimal 3 karakter.")
    .max(150, "Nama TK / RA maksimal 150 karakter."),
  npsn: z
    .string()
    .trim()
    .max(20, "NPSN maksimal 20 karakter.")
    .optional()
    .or(z.literal("")),
  alamat: z
    .string()
    .trim()
    .min(5, "Alamat TK / RA minimal 5 karakter.")
    .max(300, "Alamat maksimal 300 karakter."),
  namaKepalaTk: z
    .string()
    .trim()
    .max(120, "Nama Kepala TK/RA maksimal 120 karakter.")
    .optional()
    .or(z.literal("")),
  noHpKontak: z
    .string()
    .trim()
    .max(25, "Nomor HP / WhatsApp maksimal 25 karakter.")
    .optional()
    .or(z.literal("")),
  tanggalKunjungan: z
    .string()
    .trim()
    .refine((val) => {
      if (!val) return true;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
      const [y, m, d] = val.split("-").map(Number);
      const dt = new Date(Date.UTC(y, m - 1, d));
      return (
        dt.getUTCFullYear() === y &&
        dt.getUTCMonth() === m - 1 &&
        dt.getUTCDate() === d
      );
    }, "Tanggal kunjungan harus valid (format YYYY-MM-DD).")
    .optional()
    .or(z.literal("")),
  waktuKunjungan: z
    .string()
    .trim()
    .max(60, "Waktu kunjungan maksimal 60 karakter.")
    .optional()
    .or(z.literal("")),
  tempat: z
    .string()
    .trim()
    .max(120, "Tempat kegiatan maksimal 120 karakter.")
    .optional()
    .or(z.literal("")),
  timPelaksana: z
    .string()
    .trim()
    .max(200, "Nama tim pelaksana maksimal 200 karakter.")
    .optional()
    .or(z.literal("")),
  petugasAssignments: z.array(petugasAssignmentSchema).default([]),
  perihal: z
    .string()
    .trim()
    .min(5, "Perihal surat minimal 5 karakter.")
    .max(200, "Perihal surat maksimal 200 karakter."),
  isiTambahan: z
    .string()
    .trim()
    .max(800, "Isi / catatan tambahan surat maksimal 800 karakter.")
    .optional()
    .or(z.literal("")),
  jumlahSiswaTk: z
    .string()
    .trim()
    .refine(
      (val) => val === "" || (/^\d+$/.test(val) && Number(val) <= 1000),
      "Perkiraan siswa TK harus berupa angka wajar (0-1000)."
    ),
  status: statusSosialisasiSchema.default("RENCANA"),
  catatanHasil: z
    .string()
    .trim()
    .max(500, "Catatan hasil maksimal 500 karakter.")
    .optional()
    .or(z.literal("")),
});

export const updateSosialisasiSchema = sosialisasiFormSchema.extend({
  id: z.string().min(1, "ID target sosialisasi tidak valid."),
});

export const deleteSosialisasiSchema = z.object({
  id: z.string().min(1, "ID target sosialisasi tidak valid."),
});

export const bulkStatusSosialisasiSchema = z.object({
  ids: z
    .array(z.string().min(1))
    .min(1, "Pilih minimal 1 TK/RA tujuan terlebih dahulu."),
  status: statusSosialisasiSchema,
});

export type SosialisasiFilterQueryInput = z.infer<
  typeof sosialisasiFilterQuerySchema
>;
export type SosialisasiFormInput = z.input<typeof sosialisasiFormSchema>;
export type SosialisasiFormValues = z.output<typeof sosialisasiFormSchema>;
export type UpdateSosialisasiInput = z.input<typeof updateSosialisasiSchema>;
export type UpdateSosialisasiValues = z.output<typeof updateSosialisasiSchema>;
export type BulkStatusSosialisasiInput = z.infer<
  typeof bulkStatusSosialisasiSchema
>;
