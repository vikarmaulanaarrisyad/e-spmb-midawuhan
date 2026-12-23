"use server";

import { revalidatePath } from "next/cache";
import { getAuthorizedAdminUser } from "@/lib/auth";
import {
  bulkStatusSosialisasiSchema,
  deleteSosialisasiSchema,
  sosialisasiFilterQuerySchema,
  sosialisasiFormSchema,
  updateSosialisasiSchema,
  type BulkStatusSosialisasiInput,
  type SosialisasiFilterQueryInput,
  type SosialisasiFormInput,
  type UpdateSosialisasiInput,
} from "@/features/sosialisasi/schema";
import {
  bulkUpdateStatusSosialisasi,
  createTargetSosialisasi,
  deleteTargetSosialisasi,
  getSosialisasiTableData,
  updateTargetSosialisasi,
  type SosialisasiItem,
  type SosialisasiTableResult,
} from "@/features/sosialisasi/service";

export interface ActionResponse<T = undefined> {
  success: boolean;
  data?: T;
  error?: string;
}

function revalidateSosialisasiPaths(): void {
  revalidatePath("/admin/sosialisasi");
  revalidatePath("/admin");
  revalidatePath("/admin/audit-log");
}

function extractSafeError(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    if (
      error.message.includes("prisma") ||
      error.message.includes("Prisma") ||
      error.message.includes("SELECT ")
    ) {
      return fallback;
    }
    return error.message;
  }
  return fallback;
}

export async function getSosialisasiTableAction(
  rawQuery: Partial<SosialisasiFilterQueryInput>
): Promise<ActionResponse<SosialisasiTableResult>> {
  const adminUser = await getAuthorizedAdminUser("SOSIALISASI_MANAGE");
  if (!adminUser) {
    return {
      success: false,
      error: "Akses ditolak. Anda tidak memiliki izin modul Sosialisasi TK/RA.",
    };
  }

  const parsed = sosialisasiFilterQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Parameter filter tidak valid.",
    };
  }

  try {
    const data = await getSosialisasiTableData(parsed.data);
    return { success: true, data };
  } catch (error: unknown) {
    console.error("[getSosialisasiTableAction] Error:", error);
    return {
      success: false,
      error: "Gagal memuat daftar target sosialisasi TK/RA.",
    };
  }
}

export async function createSosialisasiAction(
  rawInput: SosialisasiFormInput
): Promise<ActionResponse<SosialisasiItem>> {
  const adminUser = await getAuthorizedAdminUser("SOSIALISASI_MANAGE");
  if (!adminUser) {
    return {
      success: false,
      error: "Akses ditolak. Anda tidak memiliki izin menambah surat sosialisasi.",
    };
  }

  const parsed = sosialisasiFormSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Data surat sosialisasi tidak valid.",
    };
  }

  try {
    const created = await createTargetSosialisasi(parsed.data, adminUser.id);
    revalidateSosialisasiPaths();
    return { success: true, data: created };
  } catch (error: unknown) {
    console.error("[createSosialisasiAction] Error:", error);
    return {
      success: false,
      error: extractSafeError(error, "Gagal menyimpan surat sosialisasi TK/RA."),
    };
  }
}

export async function updateSosialisasiAction(
  rawInput: UpdateSosialisasiInput
): Promise<ActionResponse<SosialisasiItem>> {
  const adminUser = await getAuthorizedAdminUser("SOSIALISASI_MANAGE");
  if (!adminUser) {
    return {
      success: false,
      error: "Akses ditolak. Anda tidak memiliki izin mengubah surat sosialisasi.",
    };
  }

  const parsed = updateSosialisasiSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Data perubahan tidak valid.",
    };
  }

  try {
    const updated = await updateTargetSosialisasi(parsed.data, adminUser.id);
    revalidateSosialisasiPaths();
    return { success: true, data: updated };
  } catch (error: unknown) {
    console.error("[updateSosialisasiAction] Error:", error);
    return {
      success: false,
      error: extractSafeError(error, "Gagal memperbarui surat sosialisasi."),
    };
  }
}

export async function bulkStatusSosialisasiAction(
  rawInput: BulkStatusSosialisasiInput
): Promise<ActionResponse<{ updatedCount: number }>> {
  const adminUser = await getAuthorizedAdminUser("SOSIALISASI_MANAGE");
  if (!adminUser) {
    return {
      success: false,
      error: "Akses ditolak. Anda tidak memiliki izin memperbarui status surat.",
    };
  }

  const parsed = bulkStatusSosialisasiSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Input batch tidak valid.",
    };
  }

  try {
    const result = await bulkUpdateStatusSosialisasi(parsed.data, adminUser.id);
    revalidateSosialisasiPaths();
    return { success: true, data: result };
  } catch (error: unknown) {
    console.error("[bulkStatusSosialisasiAction] Error:", error);
    return {
      success: false,
      error: extractSafeError(error, "Gagal memperbarui status surat massal."),
    };
  }
}

export async function deleteSosialisasiAction(
  rawInput: { id: string }
): Promise<ActionResponse> {
  const adminUser = await getAuthorizedAdminUser("SOSIALISASI_MANAGE");
  if (!adminUser) {
    return {
      success: false,
      error: "Akses ditolak. Anda tidak memiliki izin menghapus data sosialisasi.",
    };
  }

  const parsed = deleteSosialisasiSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "ID target tidak valid.",
    };
  }

  try {
    await deleteTargetSosialisasi(parsed.data.id, adminUser.id);
    revalidateSosialisasiPaths();
    return { success: true };
  } catch (error: unknown) {
    console.error("[deleteSosialisasiAction] Error:", error);
    return {
      success: false,
      error: extractSafeError(error, "Gagal menghapus target sosialisasi."),
    };
  }
}
