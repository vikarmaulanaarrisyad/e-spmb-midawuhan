"use server";

import { revalidatePath } from "next/cache";
import { getAuthorizedAdminUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import {
  assignGuruRoleSchema,
  deleteGuruSchema,
  guruFormSchema,
  guruTableQuerySchema,
  importGuruOptionsSchema,
  updateGuruSchema,
  type AssignGuruRoleInput,
  type DeleteGuruInput,
  type GuruFormInput,
  type GuruTableQueryInput,
  type UpdateGuruInput,
} from "@/features/guru/schema";
import {
  assignGuruRoleAccounts,
  createGuru,
  deleteGuru,
  getGuruTableData,
  importGuruFromExcelBuffer,
  updateGuru,
  type AssignGuruRoleResult,
  type GuruListItem,
  type GuruTableResult,
  type ImportGuruSummary,
} from "@/features/guru/service";

export interface ActionResponse<T = undefined> {
  success: boolean;
  data?: T;
  error?: string;
}

const MAX_EXCEL_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXCEL_EXTENSIONS = [".xlsx"];

function revalidateGuruPaths(): void {
  revalidatePath("/admin/guru");
  revalidatePath("/admin/pengaturan");
  revalidatePath("/admin/audit-log");
  revalidatePath("/admin");
}

function extractSafeGuruError(
  error: unknown,
  fallbackMessage: string
): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    if (
      error.message.includes("prisma") ||
      error.message.includes("Prisma") ||
      error.message.includes("SELECT ") ||
      error.message.includes("INSERT ")
    ) {
      return fallbackMessage;
    }
    return error.message;
  }
  return fallbackMessage;
}

export async function getGuruTableAction(
  rawQuery: Partial<GuruTableQueryInput>
): Promise<ActionResponse<GuruTableResult>> {
  const adminUser = await getAuthorizedAdminUser("GURU_MANAGE");
  if (!adminUser) {
    return {
      success: false,
      error: "Akses ditolak. Anda tidak memiliki izin mengelola Master Guru.",
    };
  }

  const parsed = guruTableQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Parameter pencarian tidak valid.",
    };
  }

  try {
    const data = await getGuruTableData(parsed.data);
    return { success: true, data };
  } catch (error: unknown) {
    console.error("[getGuruTableAction] Error:", error);
    return {
      success: false,
      error: "Gagal memuat data Master Guru.",
    };
  }
}

export async function createGuruAction(
  rawInput: GuruFormInput
): Promise<ActionResponse<GuruListItem>> {
  const adminUser = await getAuthorizedAdminUser("GURU_MANAGE");
  if (!adminUser) {
    return {
      success: false,
      error: "Akses ditolak. Anda tidak memiliki izin menambah data guru.",
    };
  }

  const parsed = guruFormSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Data guru tidak valid.",
    };
  }

  try {
    const created = await createGuru(parsed.data, adminUser.id);
    revalidateGuruPaths();
    return { success: true, data: created };
  } catch (error: unknown) {
    console.error("[createGuruAction] Error:", error);
    return {
      success: false,
      error: extractSafeGuruError(error, "Gagal menyimpan data guru."),
    };
  }
}

export async function updateGuruAction(
  rawInput: UpdateGuruInput
): Promise<ActionResponse<GuruListItem>> {
  const adminUser = await getAuthorizedAdminUser("GURU_MANAGE");
  if (!adminUser) {
    return {
      success: false,
      error: "Akses ditolak. Anda tidak memiliki izin mengubah data guru.",
    };
  }

  const parsed = updateGuruSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Data pembaruan tidak valid.",
    };
  }

  try {
    const updated = await updateGuru(parsed.data, adminUser.id, adminUser.role);
    revalidateGuruPaths();
    return { success: true, data: updated };
  } catch (error: unknown) {
    console.error("[updateGuruAction] Error:", error);
    return {
      success: false,
      error: extractSafeGuruError(error, "Gagal memperbarui data guru."),
    };
  }
}

export async function deleteGuruAction(
  rawInput: DeleteGuruInput
): Promise<ActionResponse> {
  const adminUser = await getAuthorizedAdminUser("GURU_MANAGE");
  if (!adminUser) {
    return {
      success: false,
      error: "Akses ditolak. Anda tidak memiliki izin menghapus data guru.",
    };
  }

  const parsed = deleteGuruSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "ID guru tidak valid.",
    };
  }

  try {
    await deleteGuru(parsed.data.id, adminUser.id, adminUser.role);
    revalidateGuruPaths();
    return { success: true };
  } catch (error: unknown) {
    console.error("[deleteGuruAction] Error:", error);
    return {
      success: false,
      error: extractSafeGuruError(error, "Gagal menghapus data guru."),
    };
  }
}

export async function assignGuruRoleAction(
  rawInput: AssignGuruRoleInput
): Promise<ActionResponse<AssignGuruRoleResult>> {
  const adminUser = await getAuthorizedAdminUser("GURU_MANAGE");
  if (
    !adminUser ||
    !hasPermission(adminUser.role, adminUser.permissions, "ROLE_USER_MANAGE")
  ) {
    return {
      success: false,
      error:
        "Akses ditolak. Anda memerlukan izin Master Guru dan Role/Akun Panitia untuk menugaskan role.",
    };
  }

  const parsed = assignGuruRoleSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Data penugasan role tidak valid.",
    };
  }

  try {
    const result = await assignGuruRoleAccounts(
      parsed.data,
      adminUser.id,
      adminUser.role,
      adminUser.permissions
    );
    revalidateGuruPaths();
    return { success: true, data: result };
  } catch (error: unknown) {
    console.error("[assignGuruRoleAction] Error:", error);
    return {
      success: false,
      error: extractSafeGuruError(
        error,
        "Gagal menetapkan role panitia untuk guru terpilih."
      ),
    };
  }
}

export async function importGuruExcelAction(
  formData: FormData
): Promise<ActionResponse<ImportGuruSummary>> {
  const adminUser = await getAuthorizedAdminUser("GURU_MANAGE");
  if (!adminUser) {
    return {
      success: false,
      error:
        "Akses ditolak. Anda tidak memiliki izin melakukan import data guru.",
    };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return {
      success: false,
      error: "Pilih file template Excel (.xlsx) terlebih dahulu.",
    };
  }

  const lowerName = file.name.toLowerCase();
  if (!ALLOWED_EXCEL_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) {
    return {
      success: false,
      error: "Format file tidak didukung. Gunakan file template Excel (.xlsx).",
    };
  }

  if (file.size > MAX_EXCEL_SIZE_BYTES) {
    return {
      success: false,
      error: "Ukuran file Excel maksimal 5 MB.",
    };
  }

  const autoCreateAccount = formData.get("autoCreateAccount") === "true";
  if (
    autoCreateAccount &&
    !hasPermission(adminUser.role, adminUser.permissions, "ROLE_USER_MANAGE")
  ) {
    return {
      success: false,
      error:
        "Akses ditolak. Pembuatan akun panitia otomatis memerlukan izin Kelola Role & Akun Panitia.",
    };
  }

  const defaultPasswordRaw = formData.get("defaultPassword");
  const defaultPassword =
    typeof defaultPasswordRaw === "string" ? defaultPasswordRaw : "";

  const parsedOptions = importGuruOptionsSchema.safeParse({
    autoCreateAccount,
    defaultPassword,
  });

  if (!parsedOptions.success) {
    return {
      success: false,
      error:
        parsedOptions.error.issues[0]?.message ??
        "Pengaturan import guru tidak valid.",
    };
  }

  try {
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const summary = await importGuruFromExcelBuffer(
      buffer,
      parsedOptions.data,
      adminUser.id,
      adminUser.role,
      adminUser.permissions
    );
    revalidateGuruPaths();
    return { success: true, data: summary };
  } catch (error: unknown) {
    console.error("[importGuruExcelAction] Error:", error);
    return {
      success: false,
      error: extractSafeGuruError(
        error,
        "Gagal memproses file Excel Master Guru."
      ),
    };
  }
}
