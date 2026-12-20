import { z } from "zod";

export const daftarUlangFilterSchema = z.enum(["ALL", "SUDAH", "BELUM"]);

export const diterimaSortFieldSchema = z.enum([
  "nomorPendaftaran",
  "namaLengkap",
  "kelasPenempatan",
  "nisMadrasah",
  "createdAt",
]);

export const diterimaFilterQuerySchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(100).default(""),
  gelombangId: z.string().trim().default("ALL"),
  daftarUlangFilter: daftarUlangFilterSchema.default("ALL"),
  kelasFilter: z.string().trim().max(30).default("ALL"),
  sortBy: diterimaSortFieldSchema.default("nomorPendaftaran"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
});

export const updateSingleDiterimaSchema = z.object({
  pendaftarId: z.string().min(1, "ID murid tidak valid."),
  isDaftarUlang: z.boolean(),
  kelasPenempatan: z
    .string()
    .trim()
    .max(20, "Nama kelas/rombel maksimal 20 karakter.")
    .default(""),
  nisMadrasah: z
    .string()
    .trim()
    .max(30, "NIS Madrasah maksimal 30 karakter.")
    .default(""),
  catatanDaftarUlang: z
    .string()
    .trim()
    .max(300, "Catatan daftar ulang maksimal 300 karakter.")
    .default(""),
});

export const bulkDiterimaActionTypeSchema = z.enum([
  "MARK_DAFTAR_ULANG",
  "UNMARK_DAFTAR_ULANG",
  "ASSIGN_KELAS",
  "AUTO_DISTRIBUTE_KELAS",
  "GENERATE_NIS",
]);

export const bulkProcessDiterimaSchema = z
  .object({
    pendaftarIds: z
      .array(z.string().min(1))
      .min(1, "Pilih minimal 1 murid diterima terlebih dahulu."),
    action: bulkDiterimaActionTypeSchema,
    kelasPenempatan: z.string().trim().max(20).optional(),
    kelasListRaw: z.string().trim().max(100).optional(),
    nisPrefix: z.string().trim().max(12).optional(),
  })
  .refine(
    (val) => {
      if (val.action === "ASSIGN_KELAS") {
        return Boolean(val.kelasPenempatan && val.kelasPenempatan.length >= 1);
      }
      return true;
    },
    {
      message: "Masukkan nama kelas tujuan (contoh: 1A atau 1B).",
      path: ["kelasPenempatan"],
    }
  )
  .refine(
    (val) => {
      if (val.action === "AUTO_DISTRIBUTE_KELAS") {
        const list = (val.kelasListRaw ?? "")
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean);
        return list.length >= 2;
      }
      return true;
    },
    {
      message: "Masukkan minimal 2 kelas dipisah koma (contoh: 1A, 1B).",
      path: ["kelasListRaw"],
    }
  );

export type DiterimaFilterQueryInput = z.infer<
  typeof diterimaFilterQuerySchema
>;
export type UpdateSingleDiterimaInput = z.infer<
  typeof updateSingleDiterimaSchema
>;
export type BulkProcessDiterimaInput = z.infer<
  typeof bulkProcessDiterimaSchema
>;
