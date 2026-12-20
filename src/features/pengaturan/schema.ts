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
