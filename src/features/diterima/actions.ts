"use server";

import { revalidatePath } from "next/cache";
import { getAuthorizedAdminUserAny } from "@/lib/auth";
import { canViewAllPendaftar } from "@/lib/permissions";
import {
  bulkProcessDiterimaSchema,
  diterimaFilterQuerySchema,
  updateSingleDiterimaSchema,
  type BulkProcessDiterimaInput,
  type DiterimaFilterQueryInput,
  type UpdateSingleDiterimaInput,
} from "@/features/diterima/schema";
import {
  bulkProcessDiterima,
  getDiterimaTableData,
  updateSingleDiterima,
  type BulkDiterimaResult,
  type DiterimaItem,
  type DiterimaTableResult,
} from "@/features/diterima/service";

export interface ActionResponse<T = undefined> {
  success: boolean;
  data?: T;
  error?: string;
}

function revalidateDiterimaPaths(): void {
  revalidatePath("/admin");
  revalidatePath("/admin/diterima");
  revalidatePath("/admin/pendaftar");
  revalidatePath("/admin/audit-log");
  revalidatePath("/cek-status");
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

export async function getDiterimaTableAction(
  rawQuery: Partial<DiterimaFilterQueryInput>
): Promise<ActionResponse<DiterimaTableResult>> {
  const adminUser = await getAuthorizedAdminUserAny([
    "VERIFIKASI_MANAGE",
    "EXPORT_EXCEL",
    "PENDAFTAR_READ",
    "PENDAFTAR_READ_ALL",
  ]);
  if (!adminUser) {
    return {
      success: false,
      error: "Akses ditolak. Anda tidak memiliki izin melihat murid diterima.",
    };
  }

  const parsed = diterimaFilterQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Filter pencarian tidak valid.",
    };
  }

  try {
    const scopeUserId = canViewAllPendaftar(
      adminUser.role,
      adminUser.permissions
    )
      ? undefined
      : adminUser.id;
    const data = await getDiterimaTableData(parsed.data, scopeUserId);
    return { success: true, data };
  } catch (error: unknown) {
    console.error("[getDiterimaTableAction] Error:", error);
    return {
      success: false,
      error: "Gagal memuat daftar murid diterima.",
    };
  }
}

export async function updateSingleDiterimaAction(
  rawInput: UpdateSingleDiterimaInput
): Promise<ActionResponse<DiterimaItem>> {
  const adminUser = await getAuthorizedAdminUserAny([
    "VERIFIKASI_MANAGE",
    "EXPORT_EXCEL",
  ]);
  if (!adminUser) {
    return {
      success: false,
      error:
        "Akses ditolak. Hanya Tim Verifikator / Pengelola yang dapat mengatur daftar ulang dan rombel.",
    };
  }

  const parsed = updateSingleDiterimaSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Input tidak valid.",
    };
  }

  try {
    const updated = await updateSingleDiterima(parsed.data, adminUser.id);
    revalidateDiterimaPaths();
    return { success: true, data: updated };
  } catch (error: unknown) {
    console.error("[updateSingleDiterimaAction] Error:", error);
    return {
      success: false,
      error: extractSafeError(error, "Gagal menyimpan data pasca-diterima."),
    };
  }
}

export async function bulkProcessDiterimaAction(
  rawInput: BulkProcessDiterimaInput
): Promise<ActionResponse<BulkDiterimaResult>> {
  const adminUser = await getAuthorizedAdminUserAny([
    "VERIFIKASI_MANAGE",
    "EXPORT_EXCEL",
  ]);
  if (!adminUser) {
    return {
      success: false,
      error:
        "Akses ditolak. Hanya Tim Verifikator / Pengelola yang dapat memproses aksi massal murid diterima.",
    };
  }

  const parsed = bulkProcessDiterimaSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Parameter proses tidak valid.",
    };
  }

  try {
    const result = await bulkProcessDiterima(parsed.data, adminUser.id);
    revalidateDiterimaPaths();
    return { success: true, data: result };
  } catch (error: unknown) {
    console.error("[bulkProcessDiterimaAction] Error:", error);
    return {
      success: false,
      error: extractSafeError(
        error,
        "Gagal memproses aksi massal murid diterima."
      ),
    };
  }
}
