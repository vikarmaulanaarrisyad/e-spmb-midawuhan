import { z } from "zod";

export const statusPendaftarFilterSchema = z.enum([
  "ALL",
  "DRAFT",
  "MENUNGGU_VERIFIKASI",
  "PERLU_PERBAIKAN",
  "TERVERIFIKASI",
  "DITERIMA",
  "DITOLAK",
]);

export const statusPendaftarValueSchema = z.enum([
  "DRAFT",
  "MENUNGGU_VERIFIKASI",
  "PERLU_PERBAIKAN",
  "TERVERIFIKASI",
  "DITERIMA",
  "DITOLAK",
]);

export const statusDokumenValueSchema = z.enum([
  "BELUM_DIVERIFIKASI",
  "VALID",
  "TIDAK_VALID",
]);

export const pendaftarSortFieldSchema = z.enum([
  "createdAt",
  "nomorPendaftaran",
  "namaLengkap",
  "status",
  "tanggalLahir",
]);

export const pendaftarFilterQuerySchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(10),
  search: z.string().trim().max(100).default(""),
  status: statusPendaftarFilterSchema.default("ALL"),
  gelombangId: z.string().trim().default("ALL"),
  penanggungJawabId: z.string().trim().default("ALL"),
  sortBy: pendaftarSortFieldSchema.default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export const updateStatusPendaftarSchema = z
  .object({
    pendaftarId: z.string().min(1, "ID pendaftar tidak valid."),
    status: statusPendaftarValueSchema,
    catatanVerifikasi: z
      .string()
      .trim()
      .max(500, "Catatan panitia maksimal 500 karakter.")
      .optional(),
  })
  .refine(
    (data) => {
      if (data.status === "PERLU_PERBAIKAN" || data.status === "DITOLAK") {
        return Boolean(
          data.catatanVerifikasi && data.catatanVerifikasi.trim().length >= 3
        );
      }
      return true;
    },
    {
      message:
        "Catatan verifikasi wajib diisi (minimal 3 karakter) untuk status Perlu Perbaikan atau Ditolak.",
      path: ["catatanVerifikasi"],
    }
  );

export const submitPendaftarToVerifikatorSchema = z.object({
  pendaftarIds: z
    .array(z.string().min(1))
    .min(1, "Pilih minimal 1 siswa untuk diajukan ke Tim Verifikator."),
});

export const bulkAdvanceStageSchema = z.object({
  pendaftarIds: z
    .array(z.string().min(1))
    .min(1, "Pilih minimal 1 siswa untuk diproses."),
  targetStatus: z.enum(["TERVERIFIKASI", "DITERIMA"]),
});

export const updateDokumenStatusSchema = z.object({
  dokumenId: z.string().min(1, "ID dokumen tidak valid."),
  status: statusDokumenValueSchema,
  catatan: z
    .string()
    .trim()
    .max(300, "Catatan dokumen maksimal 300 karakter.")
    .optional(),
});

export const deletePendaftarSchema = z.object({
  pendaftarId: z.string().min(1, "ID pendaftar tidak valid."),
});

export const auditLogQuerySchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(15),
  search: z.string().trim().max(100).default(""),
  action: z.string().trim().default("ALL"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export type PendaftarFilterQueryInput = z.infer<
  typeof pendaftarFilterQuerySchema
>;
export type UpdateStatusPendaftarInput = z.infer<
  typeof updateStatusPendaftarSchema
>;
export type SubmitPendaftarToVerifikatorInput = z.infer<
  typeof submitPendaftarToVerifikatorSchema
>;
export type BulkAdvanceStageInput = z.infer<typeof bulkAdvanceStageSchema>;
export type UpdateDokumenStatusInput = z.infer<
  typeof updateDokumenStatusSchema
>;
export type DeletePendaftarInput = z.infer<typeof deletePendaftarSchema>;
export type AuditLogQueryInput = z.infer<typeof auditLogQuerySchema>;
