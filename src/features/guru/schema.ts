import { z } from "zod";

export const guruFormSchema = z.object({
  namaLengkap: z
    .string()
    .trim()
    .min(2, "Nama lengkap guru minimal 2 karakter.")
    .max(150, "Nama lengkap guru maksimal 150 karakter."),
  email: z
    .string()
    .trim()
    .email("Format email guru tidak valid.")
    .transform((val) => val.toLowerCase()),
  nip: z
    .string()
    .trim()
    .max(30, "NIP/NUPTK/PegID maksimal 30 karakter.")
    .optional()
    .or(z.literal("")),
  noHpWa: z
    .string()
    .trim()
    .max(25, "Nomor HP/WA maksimal 25 karakter.")
    .optional()
    .or(z.literal("")),
  jabatanSekolah: z
    .string()
    .trim()
    .max(100, "Jabatan madrasah maksimal 100 karakter.")
    .optional()
    .or(z.literal("")),
  statusKepegawaian: z
    .string()
    .trim()
    .max(50, "Status kepegawaian maksimal 50 karakter.")
    .optional()
    .or(z.literal("")),
  isActive: z.boolean().default(true),
});

export type GuruFormInput = z.input<typeof guruFormSchema>;
export type GuruFormValues = z.output<typeof guruFormSchema>;

export const updateGuruSchema = guruFormSchema.extend({
  id: z.string().min(1, "ID guru tidak valid."),
});

export type UpdateGuruInput = z.input<typeof updateGuruSchema>;
export type UpdateGuruValues = z.output<typeof updateGuruSchema>;

export const deleteGuruSchema = z.object({
  id: z.string().min(1, "ID guru tidak valid."),
});

export type DeleteGuruInput = z.infer<typeof deleteGuruSchema>;

export const guruTableQuerySchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(5).max(100).default(10),
  search: z.string().trim().max(120).optional().default(""),
  status: z
    .enum(["ALL", "ACTIVE", "INACTIVE", "PANITIA", "NON_PANITIA"])
    .default("ALL"),
  sortBy: z
    .enum(["namaLengkap", "email", "nip", "createdAt"])
    .default("namaLengkap"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
});

export type GuruTableQueryInput = z.infer<typeof guruTableQuerySchema>;

export const assignGuruRoleSchema = z.object({
  guruIds: z
    .array(z.string().min(1))
    .min(1, "Pilih minimal 1 guru untuk ditetapkan role panitianya."),
  rolePanitiaId: z
    .string()
    .min(1, "Pilih role panitia yang akan ditetapkan."),
  defaultPassword: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .refine(
      (val) => !val || val.length >= 8,
      "Password awal minimal 8 karakter."
    ),
});

export type AssignGuruRoleInput = z.infer<typeof assignGuruRoleSchema>;

export const importGuruOptionsSchema = z.object({
  autoCreateAccount: z.boolean().default(false),
  defaultPassword: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .refine(
      (val) => !val || val.length >= 8,
      "Password awal default minimal 8 karakter."
    ),
});

export type ImportGuruOptionsInput = z.infer<typeof importGuruOptionsSchema>;
