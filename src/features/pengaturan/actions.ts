"use server";

import { revalidatePath } from "next/cache";
import { getAuthorizedAdminUser } from "@/lib/auth";
import {
  createPanitiaUserSchema,
  deletePanitiaUserSchema,
  deleteRolePanitiaSchema,
  madrasahSettingsSchema,
  rolePanitiaFormSchema,
  roleTableQuerySchema,
  updatePanitiaUserSchema,
  updateRolePanitiaSchema,
  userTableQuerySchema,
  type CreatePanitiaUserInput,
  type DeletePanitiaUserInput,
  type DeleteRolePanitiaInput,
  type MadrasahSettingsInput,
  type RolePanitiaFormInput,
  type RoleTableQueryInput,
  type UpdatePanitiaUserInput,
  type UpdateRolePanitiaInput,
  type UserTableQueryInput,
} from "@/features/pengaturan/schema";
import {
  createPanitiaUser,
  createRolePanitia,
  deletePanitiaUser,
  deleteRolePanitia,
  getRoleTableData,
  getUserTableData,
  updateMadrasahSettings,
  updatePanitiaUser,
  updateRolePanitia,
  type MadrasahSettingsData,
  type PanitiaUserListItem,
  type RolePanitiaListItem,
  type RoleTableResult,
  type UserTableResult,
} from "@/features/pengaturan/service";

export interface ActionResponse<T = undefined> {
  success: boolean;
  data?: T;
  error?: string;
}

function revalidatePengaturanPaths(): void {
  revalidatePath("/admin", "layout");
  revalidatePath("/admin/pengaturan");
  revalidatePath("/admin/guru");
  revalidatePath("/admin/pendaftar");
  revalidatePath("/admin/verifikasi");
  revalidatePath("/admin/diterima");
  revalidatePath("/admin/perlengkapan");
  revalidatePath("/admin/ruang-tes");
  revalidatePath("/admin/penempatan");
  revalidatePath("/admin/gelombang");
  revalidatePath("/admin/sosialisasi");
  revalidatePath("/admin/audit-log");
  revalidatePath("/admin");
}

function extractSafeError(error: unknown, fallbackMessage: string): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    if (
      error.message.includes("prisma") ||
      error.message.includes("Prisma") ||
      error.message.includes("SELECT ") ||
      error.message.includes("DELETE ")
    ) {
      return fallbackMessage;
    }
    return error.message;
  }
  return fallbackMessage;
}

export async function getRoleTableAction(
  rawQuery: Partial<RoleTableQueryInput>
): Promise<ActionResponse<RoleTableResult>> {
  const adminUser = await getAuthorizedAdminUser("ROLE_USER_MANAGE");
  if (!adminUser) {
    return {
      success: false,
      error: "Akses ditolak. Anda tidak memiliki izin manajemen role.",
    };
  }

  const parsed = roleTableQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Parameter tabel tidak valid.",
    };
  }

  try {
    const data = await getRoleTableData(parsed.data);
    return { success: true, data };
  } catch (error: unknown) {
    console.error("[getRoleTableAction] Error:", error);
    return {
      success: false,
      error: "Gagal memuat daftar role panitia.",
    };
  }
}

export async function createRolePanitiaAction(
  rawInput: RolePanitiaFormInput
): Promise<ActionResponse<RolePanitiaListItem>> {
  const adminUser = await getAuthorizedAdminUser("ROLE_USER_MANAGE");
  if (!adminUser) {
    return {
      success: false,
      error: "Akses ditolak. Anda tidak memiliki izin menambah role.",
    };
  }

  const parsed = rolePanitiaFormSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Data role tidak valid.",
    };
  }

  try {
    const created = await createRolePanitia(parsed.data, {
      actorUserId: adminUser.id,
      actorRole: adminUser.role,
      actorRolePanitiaId: adminUser.rolePanitiaId,
      actorPermissions: adminUser.permissions,
    });
    revalidatePengaturanPaths();
    return { success: true, data: created };
  } catch (error: unknown) {
    console.error("[createRolePanitiaAction] Error:", error);
    return {
      success: false,
      error: extractSafeError(error, "Gagal membuat role panitia baru."),
    };
  }
}

export async function updateRolePanitiaAction(
  rawInput: UpdateRolePanitiaInput
): Promise<ActionResponse<RolePanitiaListItem>> {
  const adminUser = await getAuthorizedAdminUser("ROLE_USER_MANAGE");
  if (!adminUser) {
    return {
      success: false,
      error: "Akses ditolak. Anda tidak memiliki izin mengubah role.",
    };
  }

  const parsed = updateRolePanitiaSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Data pembaruan role tidak valid.",
    };
  }

  try {
    const updated = await updateRolePanitia(parsed.data, {
      actorUserId: adminUser.id,
      actorRole: adminUser.role,
      actorRolePanitiaId: adminUser.rolePanitiaId,
      actorPermissions: adminUser.permissions,
    });
    revalidatePengaturanPaths();
    return { success: true, data: updated };
  } catch (error: unknown) {
    console.error("[updateRolePanitiaAction] Error:", error);
    return {
      success: false,
      error: extractSafeError(error, "Gagal memperbarui role panitia."),
    };
  }
}

export async function deleteRolePanitiaAction(
  rawInput: DeleteRolePanitiaInput
): Promise<ActionResponse> {
  const adminUser = await getAuthorizedAdminUser("ROLE_USER_MANAGE");
  if (!adminUser) {
    return {
      success: false,
      error: "Akses ditolak. Anda tidak memiliki izin menghapus role.",
    };
  }

  const parsed = deleteRolePanitiaSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "ID role tidak valid.",
    };
  }

  try {
    await deleteRolePanitia(parsed.data.id, adminUser.id);
    revalidatePengaturanPaths();
    return { success: true };
  } catch (error: unknown) {
    console.error("[deleteRolePanitiaAction] Error:", error);
    return {
      success: false,
      error: extractSafeError(error, "Gagal menghapus role panitia."),
    };
  }
}

export async function getUserTableAction(
  rawQuery: Partial<UserTableQueryInput>
): Promise<ActionResponse<UserTableResult>> {
  const adminUser = await getAuthorizedAdminUser("ROLE_USER_MANAGE");
  if (!adminUser) {
    return {
      success: false,
      error: "Akses ditolak. Anda tidak memiliki izin melihat akun panitia.",
    };
  }

  const parsed = userTableQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Parameter pencarian tidak valid.",
    };
  }

  try {
    const data = await getUserTableData(parsed.data);
    return { success: true, data };
  } catch (error: unknown) {
    console.error("[getUserTableAction] Error:", error);
    return {
      success: false,
      error: "Gagal memuat daftar akun panitia.",
    };
  }
}

export async function createPanitiaUserAction(
  rawInput: CreatePanitiaUserInput
): Promise<ActionResponse<PanitiaUserListItem>> {
  const adminUser = await getAuthorizedAdminUser("ROLE_USER_MANAGE");
  if (!adminUser) {
    return {
      success: false,
      error: "Akses ditolak. Anda tidak memiliki izin membuat akun panitia.",
    };
  }

  const parsed = createPanitiaUserSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Data akun panitia tidak valid.",
    };
  }

  try {
    const created = await createPanitiaUser(parsed.data, {
      actorUserId: adminUser.id,
      actorRole: adminUser.role,
      actorRolePanitiaId: adminUser.rolePanitiaId,
      actorPermissions: adminUser.permissions,
    });
    revalidatePengaturanPaths();
    return { success: true, data: created };
  } catch (error: unknown) {
    console.error("[createPanitiaUserAction] Error:", error);
    return {
      success: false,
      error: extractSafeError(error, "Gagal membuat akun panitia."),
    };
  }
}

export async function updatePanitiaUserAction(
  rawInput: UpdatePanitiaUserInput
): Promise<ActionResponse<PanitiaUserListItem>> {
  const adminUser = await getAuthorizedAdminUser("ROLE_USER_MANAGE");
  if (!adminUser) {
    return {
      success: false,
      error: "Akses ditolak. Anda tidak memiliki izin memperbarui akun panitia.",
    };
  }

  const parsed = updatePanitiaUserSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Data pembaruan akun tidak valid.",
    };
  }

  try {
    const updated = await updatePanitiaUser(
      parsed.data,
      adminUser.id,
      adminUser.role,
      adminUser.permissions
    );
    revalidatePengaturanPaths();
    return { success: true, data: updated };
  } catch (error: unknown) {
    console.error("[updatePanitiaUserAction] Error:", error);
    return {
      success: false,
      error: extractSafeError(error, "Gagal memperbarui akun panitia."),
    };
  }
}

export async function deletePanitiaUserAction(
  rawInput: DeletePanitiaUserInput
): Promise<ActionResponse> {
  const adminUser = await getAuthorizedAdminUser("ROLE_USER_MANAGE");
  if (!adminUser) {
    return {
      success: false,
      error: "Akses ditolak. Anda tidak memiliki izin menghapus akun panitia.",
    };
  }

  const parsed = deletePanitiaUserSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "ID akun tidak valid.",
    };
  }

  try {
    await deletePanitiaUser(parsed.data.id, adminUser.id);
    revalidatePengaturanPaths();
    return { success: true };
  } catch (error: unknown) {
    console.error("[deletePanitiaUserAction] Error:", error);
    return {
      success: false,
      error: extractSafeError(error, "Gagal menghapus akun panitia."),
    };
  }
}

export async function updateMadrasahSettingsAction(
  rawInput: MadrasahSettingsInput
): Promise<ActionResponse<MadrasahSettingsData>> {
  const adminUser = await getAuthorizedAdminUser("ROLE_USER_MANAGE");
  if (!adminUser) {
    return {
      success: false,
      error:
        "Akses ditolak. Anda tidak memiliki izin memperbarui profil madrasah.",
    };
  }

  const parsed = madrasahSettingsSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? "Data profil madrasah tidak valid.",
    };
  }

  try {
    const saved = await updateMadrasahSettings(parsed.data, adminUser.id);
    revalidatePengaturanPaths();
    revalidatePath("/");
    revalidatePath("/daftar");
    revalidatePath("/cek-status");
    revalidatePath("/admin/diterima");
    revalidatePath("/admin/perlengkapan");
    revalidatePath("/admin/ruang-tes");
    revalidatePath("/admin/penempatan");
    revalidatePath("/admin/sosialisasi");
    revalidatePath("/admin/pendaftar");
    revalidatePath("/admin/pendaftar/tambah");
    revalidatePath("/admin/verifikasi");
    return { success: true, data: saved };
  } catch (error: unknown) {
    console.error("[updateMadrasahSettingsAction] Error:", error);
    return {
      success: false,
      error: extractSafeError(error, "Gagal menyimpan pengaturan madrasah."),
    };
  }
}
