import { z } from "zod";

export const daftarUlangFilterSchema = z.enum(["ALL", "SUDAH", "BELUM"]);

export const perlengkapanFilterSchema = z.enum([
  "ALL",
  "LENGKAP",
  "SEBAGIAN",
  "BELUM_DAPAT",
  "BELUM_SERAGAM",
  "BELUM_KERUDUNG",
  "BELUM_BAHAN",
]);

export const perlengkapanItemSchema = z.enum(["SERAGAM", "KERUDUNG", "BAHAN"]);

export const lembagaFilterSchema = z.enum([
  "ALL",
  "UNASSIGNED",
  "MI_01",
  "MI_02",
]);

export const lembagaTujuanInputSchema = z.enum(["UNSET", "MI_01", "MI_02"]);

export const diterimaSortFieldSchema = z.enum([
  "nomorPendaftaran",
  "namaLengkap",
  "lembagaTujuan",
  "kelasPenempatan",
  "nisMadrasah",
  "ruangTesAkademik",
  "noPesertaTes",
  "createdAt",
]);

export const diterimaFilterQuerySchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(100).default(""),
  gelombangId: z.string().trim().default("ALL"),
  daftarUlangFilter: daftarUlangFilterSchema.default("ALL"),
  perlengkapanFilter: perlengkapanFilterSchema.default("ALL"),
  lembagaFilter: lembagaFilterSchema.default("ALL"),
  kelasFilter: z.string().trim().max(30).default("ALL"),
  ruangTesFilter: z.string().trim().max(40).default("ALL"),
  sortBy: diterimaSortFieldSchema.default("nomorPendaftaran"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
});

export const updateSectionSchema = z.enum([
  "ALL",
  "DAFTAR_ULANG",
  "PERLENGKAPAN",
  "RUANG_TES",
  "PENEMPATAN",
]);

export const updateSingleDiterimaSchema = z.object({
  pendaftarId: z.string().min(1, "ID murid tidak valid."),
  updateSection: updateSectionSchema.default("ALL"),
  isDaftarUlang: z.boolean(),
  lembagaTujuan: lembagaTujuanInputSchema.default("UNSET"),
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
  dapatSeragamSekolah: z.boolean().default(false),
  dapatKerudung: z.boolean().default(false),
  dapatBahanSeragam: z.boolean().default(false),
  ukuranSeragam: z
    .string()
    .trim()
    .max(20, "Ukuran seragam maksimal 20 karakter.")
    .default(""),
  catatanPerlengkapan: z
    .string()
    .trim()
    .max(300, "Catatan perlengkapan maksimal 300 karakter.")
    .default(""),
  ruangTesAkademik: z
    .string()
    .trim()
    .max(40, "Nama ruang tes maksimal 40 karakter.")
    .default(""),
  noPesertaTes: z
    .string()
    .trim()
    .max(30, "Nomor peserta tes maksimal 30 karakter.")
    .default(""),
  jadwalTesAkademik: z
    .string()
    .trim()
    .max(120, "Jadwal tes maksimal 120 karakter.")
    .default(""),
  catatanTesAkademik: z
    .string()
    .trim()
    .max(300, "Catatan tes akademik maksimal 300 karakter.")
    .default(""),
});

export const togglePerlengkapanItemSchema = z.object({
  pendaftarId: z.string().min(1, "ID murid tidak valid."),
  item: perlengkapanItemSchema,
  value: z.boolean(),
});

export const bulkDiterimaActionTypeSchema = z.enum([
  "MARK_DAFTAR_ULANG",
  "UNMARK_DAFTAR_ULANG",
  "ASSIGN_KELAS",
  "AUTO_DISTRIBUTE_KELAS",
  "GENERATE_NIS",
  "MARK_ALL_PERLENGKAPAN",
  "MARK_SERAGAM",
  "MARK_KERUDUNG",
  "MARK_BAHAN",
  "RESET_PERLENGKAPAN",
  "ASSIGN_MI_01",
  "ASSIGN_MI_02",
  "AUTO_DISTRIBUTE_LEMBAGA",
  "RESET_LEMBAGA",
  "ASSIGN_RUANG_TES",
  "AUTO_DISTRIBUTE_RUANG_TES",
  "RESET_RUANG_TES",
]);

export const bulkTargetScopeSchema = z.enum([
  "SELECTED",
  "UNASSIGNED_RUANG",
  "ALL_DITERIMA",
]);

export const ruangDistributionModeSchema = z.enum(["BY_CAPACITY", "BY_LIST"]);

export const bulkProcessDiterimaSchema = z
  .object({
    pendaftarIds: z.array(z.string().min(1)).default([]),
    targetScope: bulkTargetScopeSchema.default("SELECTED"),
    gelombangId: z.string().trim().optional(),
    action: bulkDiterimaActionTypeSchema,
    kelasPenempatan: z.string().trim().max(20).optional(),
    kelasListRaw: z.string().trim().max(100).optional(),
    nisPrefix: z.string().trim().max(12).optional(),
    ruangTesAkademik: z.string().trim().max(40).optional(),
    ruangListRaw: z.string().trim().max(200).optional(),
    distributionMode: ruangDistributionModeSchema.default("BY_LIST"),
    maxPerRoom: z.number().int().min(1).max(200).default(20),
    roomPrefix: z.string().trim().max(25).default("Ruang "),
    jadwalTesAkademik: z.string().trim().max(120).optional(),
    noPesertaPrefix: z.string().trim().max(12).optional(),
  })
  .refine(
    (val) => {
      if (val.targetScope === "SELECTED") {
        return val.pendaftarIds.length >= 1;
      }
      return true;
    },
    {
      message: "Pilih minimal 1 murid diterima terlebih dahulu.",
      path: ["pendaftarIds"],
    }
  )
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
  )
  .refine(
    (val) => {
      if (val.action === "ASSIGN_RUANG_TES") {
        return Boolean(
          val.ruangTesAkademik && val.ruangTesAkademik.trim().length >= 1
        );
      }
      return true;
    },
    {
      message: "Masukkan nama ruang tes (contoh: Ruang 01).",
      path: ["ruangTesAkademik"],
    }
  )
  .refine(
    (val) => {
      if (
        val.action === "AUTO_DISTRIBUTE_RUANG_TES" &&
        val.distributionMode === "BY_LIST"
      ) {
        const list = (val.ruangListRaw ?? "")
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean);
        return list.length >= 1;
      }
      return true;
    },
    {
      message:
        "Masukkan minimal 1 nama ruang tes (contoh: Ruang 01, Ruang 02).",
      path: ["ruangListRaw"],
    }
  );

export type DiterimaFilterQueryInput = z.input<
  typeof diterimaFilterQuerySchema
>;
export type DiterimaFilterQueryValues = z.output<
  typeof diterimaFilterQuerySchema
>;
export type UpdateSingleDiterimaInput = z.input<
  typeof updateSingleDiterimaSchema
>;
export type UpdateSingleDiterimaValues = z.output<
  typeof updateSingleDiterimaSchema
>;
export type TogglePerlengkapanItemInput = z.infer<
  typeof togglePerlengkapanItemSchema
>;
export type PerlengkapanItemKey = z.infer<typeof perlengkapanItemSchema>;
export type PerlengkapanFilterKey = z.infer<typeof perlengkapanFilterSchema>;
export type LembagaFilterKey = z.infer<typeof lembagaFilterSchema>;
export type LembagaTujuanInputValue = z.infer<typeof lembagaTujuanInputSchema>;
export type BulkProcessDiterimaInput = z.input<
  typeof bulkProcessDiterimaSchema
>;
export type BulkProcessDiterimaValues = z.output<
  typeof bulkProcessDiterimaSchema
>;

export const ruangPengawasAssignmentSchema = z.object({
  guruId: z.string().min(1, "ID guru tidak valid."),
  peran: z
    .string()
    .trim()
    .min(2, "Peran pengawas minimal 2 karakter.")
    .max(60, "Peran pengawas maksimal 60 karakter.")
    .default("Pengawas Ruang"),
});

export const saveRuangTesPengawasSchema = z.object({
  ruangNama: z
    .string()
    .trim()
    .min(1, "Nama ruang tes wajib diisi.")
    .max(40, "Nama ruang tes maksimal 40 karakter."),
  lokasiRuang: z
    .string()
    .trim()
    .max(100, "Lokasi ruang maksimal 100 karakter.")
    .optional()
    .or(z.literal("")),
  jadwalTes: z
    .string()
    .trim()
    .max(120, "Jadwal tes maksimal 120 karakter.")
    .optional()
    .or(z.literal("")),
  catatan: z
    .string()
    .trim()
    .max(300, "Catatan ruang maksimal 300 karakter.")
    .optional()
    .or(z.literal("")),
  assignments: z
    .array(ruangPengawasAssignmentSchema)
    .max(5, "Maksimal 5 guru penanggung jawab per ruang.")
    .default([]),
});

export const autoAssignPengawasSchema = z.object({
  overwriteExisting: z.boolean().default(false),
  defaultPeran: z
    .string()
    .trim()
    .min(2, "Peran pengawas minimal 2 karakter.")
    .max(60, "Peran maksimal 60 karakter.")
    .default("Pengawas Ruang"),
  jadwalTes: z
    .string()
    .trim()
    .max(120, "Jadwal tes maksimal 120 karakter.")
    .optional()
    .or(z.literal("")),
});

export type SaveRuangTesPengawasInput = z.input<
  typeof saveRuangTesPengawasSchema
>;
export type SaveRuangTesPengawasValues = z.output<
  typeof saveRuangTesPengawasSchema
>;
export type AutoAssignPengawasInput = z.input<typeof autoAssignPengawasSchema>;
export type AutoAssignPengawasValues = z.output<
  typeof autoAssignPengawasSchema
>;
