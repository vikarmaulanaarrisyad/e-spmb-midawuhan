import { z } from "zod";

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TAHUN_AJARAN_REGEX = /^\d{4}\/\d{4}$/;

const gelombangBaseObject = z.object({
  nama: z
    .string()
    .trim()
    .min(2, "Nama gelombang minimal 2 karakter.")
    .max(100, "Nama gelombang maksimal 100 karakter."),
  tahunAjaran: z
    .string()
    .trim()
    .regex(
      TAHUN_AJARAN_REGEX,
      "Format tahun ajaran harus YYYY/YYYY (contoh: 2026/2027)."
    ),
  tanggalMulai: z
    .string()
    .regex(DATE_REGEX, "Tanggal buka wajib diisi (YYYY-MM-DD)."),
  tanggalSelesai: z
    .string()
    .regex(DATE_REGEX, "Tanggal tutup wajib diisi (YYYY-MM-DD)."),
  kuota: z
    .number({ message: "Kuota wajib berupa angka." })
    .int("Kuota harus berupa bilangan bulat.")
    .min(1, "Kuota minimal 1 murid.")
    .max(2000, "Kuota maksimal 2000 murid."),
  isActive: z.boolean(),
  deskripsi: z
    .string()
    .trim()
    .max(500, "Deskripsi maksimal 500 karakter.")
    .optional(),
});

function isValidDateRange(data: {
  tanggalMulai: string;
  tanggalSelesai: string;
}): boolean {
  const start = new Date(`${data.tanggalMulai}T00:00:00.000Z`);
  const end = new Date(`${data.tanggalSelesai}T00:00:00.000Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return false;
  }
  return end >= start;
}

const DATE_RANGE_ERROR = {
  message: "Tanggal tutup tidak boleh lebih awal dari tanggal buka.",
  path: ["tanggalSelesai"],
};

export const gelombangFormSchema = gelombangBaseObject.refine(
  isValidDateRange,
  DATE_RANGE_ERROR
);

export const updateGelombangSchema = gelombangBaseObject
  .extend({
    id: z.string().min(1, "ID gelombang tidak valid."),
  })
  .refine(isValidDateRange, DATE_RANGE_ERROR);

export const toggleGelombangStatusSchema = z.object({
  id: z.string().min(1, "ID gelombang tidak valid."),
  isActive: z.boolean(),
});

export const deleteGelombangSchema = z.object({
  id: z.string().min(1, "ID gelombang tidak valid."),
});

export const gelombangSortFieldSchema = z.enum([
  "nama",
  "tahunAjaran",
  "tanggalMulai",
  "tanggalSelesai",
  "kuota",
  "isActive",
  "createdAt",
]);

export const gelombangTableQuerySchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(100).default(""),
  status: z.enum(["ALL", "ACTIVE", "INACTIVE"]).default("ALL"),
  sortBy: gelombangSortFieldSchema.default("tanggalMulai"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export type GelombangFormInput = z.infer<typeof gelombangFormSchema>;
export type UpdateGelombangInput = z.infer<typeof updateGelombangSchema>;
export type ToggleGelombangStatusInput = z.infer<
  typeof toggleGelombangStatusSchema
>;
export type DeleteGelombangInput = z.infer<typeof deleteGelombangSchema>;
export type GelombangSortField = z.infer<typeof gelombangSortFieldSchema>;
export type GelombangTableQueryInput = z.infer<typeof gelombangTableQuerySchema>;
