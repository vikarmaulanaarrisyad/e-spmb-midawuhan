"use server";

import { revalidatePath } from "next/cache";
import { getAuthorizedAdminUser } from "@/lib/auth";
import {
  deleteGelombangSchema,
  gelombangFormSchema,
  gelombangTableQuerySchema,
  toggleGelombangStatusSchema,
  updateGelombangSchema,
  type DeleteGelombangInput,
  type GelombangFormInput,
  type GelombangTableQueryInput,
  type ToggleGelombangStatusInput,
  type UpdateGelombangInput,
} from "@/features/gelombang/schema";
import {
  createGelombang,
  deleteGelombang,
  getGelombangTableData,
  toggleGelombangStatus,
  updateGelombang,
  type GelombangListItem,
  type GelombangTableResult,
} from "@/features/gelombang/service";

export interface ActionResponse<T = undefined> {
  success: boolean;
  data?: T;
  error?: string;
}

function revalidateGelombangPaths(): void {
  revalidatePath("/admin/gelombang");
  revalidatePath("/admin");
  revalidatePath("/");
  revalidatePath("/daftar");
}

function extractSafeErrorMessage(
  error: unknown,
  fallbackMessage: string
): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    // Hindari membocorkan pesan error internal Prisma ke client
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

/**
 * Mengambil data tabel gelombang (Server-Side Pagination, Sorting, & Filtering).
 * Hanya dapat diakses oleh SUPERADMIN & PANITIA.
 */
export async function getGelombangTableAction(
  rawQuery: Partial<GelombangTableQueryInput>
): Promise<ActionResponse<GelombangTableResult>> {
  const adminUser = await getAuthorizedAdminUser("GELOMBANG_MANAGE");
  if (!adminUser) {
    return {
      success: false,
      error: "Akses ditolak. Anda tidak memiliki izin mengelola gelombang.",
    };
  }

  const parsed = gelombangTableQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Parameter tabel tidak valid.",
    };
  }

  try {
    const result = await getGelombangTableData(parsed.data);
    return {
      success: true,
      data: result,
    };
  } catch (error: unknown) {
    console.error("[getGelombangTableAction] Error:", error);
    return {
      success: false,
      error: "Gagal memuat data gelombang pendaftaran.",
    };
  }
}

/**
 * Menambahkan gelombang pendaftaran baru.
 * Hanya dapat diakses oleh SUPERADMIN & PANITIA.
 */
export async function createGelombangAction(
  rawInput: GelombangFormInput
): Promise<ActionResponse<GelombangListItem>> {
  const adminUser = await getAuthorizedAdminUser("GELOMBANG_MANAGE");
  if (!adminUser) {
    return {
      success: false,
      error: "Akses ditolak. Anda tidak memiliki izin mengelola gelombang.",
    };
  }

  const parsed = gelombangFormSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Data gelombang tidak valid.",
    };
  }

  try {
    const created = await createGelombang(parsed.data, adminUser.id);
    revalidateGelombangPaths();
    return {
      success: true,
      data: created,
    };
  } catch (error: unknown) {
    console.error("[createGelombangAction] Error:", error);
    return {
      success: false,
      error: extractSafeErrorMessage(
        error,
        "Gagal menambahkan gelombang pendaftaran."
      ),
    };
  }
}

/**
 * Memperbarui data gelombang pendaftaran.
 * Hanya dapat diakses oleh SUPERADMIN & PANITIA.
 */
export async function updateGelombangAction(
  rawInput: UpdateGelombangInput
): Promise<ActionResponse<GelombangListItem>> {
  const adminUser = await getAuthorizedAdminUser("GELOMBANG_MANAGE");
  if (!adminUser) {
    return {
      success: false,
      error: "Akses ditolak. Anda tidak memiliki izin mengelola gelombang.",
    };
  }

  const parsed = updateGelombangSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Data pembaruan tidak valid.",
    };
  }

  try {
    const updated = await updateGelombang(parsed.data, adminUser.id);
    revalidateGelombangPaths();
    return {
      success: true,
      data: updated,
    };
  } catch (error: unknown) {
    console.error("[updateGelombangAction] Error:", error);
    return {
      success: false,
      error: extractSafeErrorMessage(
        error,
        "Gagal memperbarui gelombang pendaftaran."
      ),
    };
  }
}

/**
 * Mengaktifkan / menonaktifkan status gelombang pendaftaran.
 */
export async function toggleGelombangStatusAction(
  rawInput: ToggleGelombangStatusInput
): Promise<ActionResponse<GelombangListItem>> {
  const adminUser = await getAuthorizedAdminUser("GELOMBANG_MANAGE");
  if (!adminUser) {
    return {
      success: false,
      error: "Akses ditolak. Anda tidak memiliki izin mengelola gelombang.",
    };
  }

  const parsed = toggleGelombangStatusSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Parameter status tidak valid.",
    };
  }

  try {
    const updated = await toggleGelombangStatus(parsed.data, adminUser.id);
    revalidateGelombangPaths();
    return {
      success: true,
      data: updated,
    };
  } catch (error: unknown) {
    console.error("[toggleGelombangStatusAction] Error:", error);
    return {
      success: false,
      error: extractSafeErrorMessage(
        error,
        "Gagal mengubah status gelombang pendaftaran."
      ),
    };
  }
}

/**
 * Menghapus gelombang pendaftaran (KHUSUS SUPERADMIN).
 */
export async function deleteGelombangAction(
  rawInput: DeleteGelombangInput
): Promise<ActionResponse> {
  const adminUser = await getAuthorizedAdminUser("GELOMBANG_MANAGE");
  if (!adminUser) {
    return {
      success: false,
      error: "Akses ditolak. Anda tidak memiliki izin mengelola gelombang.",
    };
  }

  if (adminUser.role !== "SUPERADMIN") {
    return {
      success: false,
      error: "Akses ditolak. Hanya SUPERADMIN yang berhak menghapus gelombang.",
    };
  }

  const parsed = deleteGelombangSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "ID gelombang tidak valid.",
    };
  }

  try {
    await deleteGelombang(parsed.data.id, adminUser.id);
    revalidateGelombangPaths();
    return { success: true };
  } catch (error: unknown) {
    console.error("[deleteGelombangAction] Error:", error);
    return {
      success: false,
      error: extractSafeErrorMessage(
        error,
        "Gagal menghapus gelombang pendaftaran."
      ),
    };
  }
}
