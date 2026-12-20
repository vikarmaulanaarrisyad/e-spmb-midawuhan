"use server";

import { revalidatePath } from "next/cache";
import { auth, isAdminRole } from "@/lib/auth";
import {
  auditLogQuerySchema,
  deletePendaftarSchema,
  pendaftarFilterQuerySchema,
  updateDokumenStatusSchema,
  updateStatusPendaftarSchema,
  type AuditLogQueryInput,
  type DeletePendaftarInput,
  type PendaftarFilterQueryInput,
  type UpdateDokumenStatusInput,
  type UpdateStatusPendaftarInput,
} from "@/features/verifikasi/schema";
import {
  deletePendaftar,
  getAuditLogTableData,
  getDashboardStats,
  getPendaftarTableData,
  updateDokumenStatus,
  updateStatusPendaftar,
  type AdminDokumenItem,
  type AdminPendaftarItem,
  type AuditLogTableResult,
  type DashboardStatsData,
  type PendaftarTableResult,
} from "@/features/verifikasi/service";

export interface ActionResponse<T = undefined> {
  success: boolean;
  data?: T;
  error?: string;
}

function revalidateVerifikasiPaths(): void {
  revalidatePath("/admin");
  revalidatePath("/admin/pendaftar");
  revalidatePath("/admin/verifikasi");
  revalidatePath("/admin/gelombang");
  revalidatePath("/admin/audit-log");
  revalidatePath("/daftar");
  revalidatePath("/cek-status");
}

function extractSafeErrorMessage(
  error: unknown,
  fallbackMessage: string
): string {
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

/**
 * Mengambil statistik ringkas Dashboard Admin (SUPERADMIN & PANITIA).
 */
export async function getDashboardStatsAction(): Promise<
  ActionResponse<DashboardStatsData>
> {
  const session = await auth();
  if (!session?.user || !isAdminRole(session.user.role)) {
    return {
      success: false,
      error: "Akses ditolak. Silakan masuk sebagai Admin/Panitia.",
    };
  }

  try {
    const stats = await getDashboardStats();
    return { success: true, data: stats };
  } catch (error: unknown) {
    console.error("[getDashboardStatsAction] Error:", error);
    return {
      success: false,
      error: "Gagal memuat statistik dashboard.",
    };
  }
}

/**
 * Mengambil data tabel pendaftar server-side (SUPERADMIN & PANITIA).
 */
export async function getPendaftarTableAction(
  rawQuery: Partial<PendaftarFilterQueryInput>
): Promise<ActionResponse<PendaftarTableResult>> {
  const session = await auth();
  if (!session?.user || !isAdminRole(session.user.role)) {
    return {
      success: false,
      error: "Akses ditolak. Silakan masuk sebagai Admin/Panitia.",
    };
  }

  const parsed = pendaftarFilterQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Parameter pencarian tidak valid.",
    };
  }

  try {
    const data = await getPendaftarTableData(parsed.data);
    return { success: true, data };
  } catch (error: unknown) {
    console.error("[getPendaftarTableAction] Error:", error);
    return {
      success: false,
      error: "Gagal memuat data pendaftar.",
    };
  }
}

/**
 * Memperbarui status verifikasi/kelulusan pendaftar (SUPERADMIN & PANITIA).
 */
export async function updateStatusPendaftarAction(
  rawInput: UpdateStatusPendaftarInput
): Promise<ActionResponse<AdminPendaftarItem>> {
  const session = await auth();
  if (!session?.user || !isAdminRole(session.user.role)) {
    return {
      success: false,
      error: "Akses ditolak. Silakan masuk sebagai Admin/Panitia.",
    };
  }

  const parsed = updateStatusPendaftarSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ??
        "Data perubahan status tidak valid.",
    };
  }

  try {
    const updated = await updateStatusPendaftar(parsed.data, session.user.id);
    revalidateVerifikasiPaths();
    return { success: true, data: updated };
  } catch (error: unknown) {
    console.error("[updateStatusPendaftarAction] Error:", error);
    return {
      success: false,
      error: extractSafeErrorMessage(
        error,
        "Gagal memperbarui status pendaftar."
      ),
    };
  }
}

/**
 * Memperbarui status verifikasi dokumen individual (SUPERADMIN & PANITIA).
 */
export async function updateDokumenStatusAction(
  rawInput: UpdateDokumenStatusInput
): Promise<ActionResponse<AdminDokumenItem>> {
  const session = await auth();
  if (!session?.user || !isAdminRole(session.user.role)) {
    return {
      success: false,
      error: "Akses ditolak. Silakan masuk sebagai Admin/Panitia.",
    };
  }

  const parsed = updateDokumenStatusSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Status dokumen tidak valid.",
    };
  }

  try {
    const updated = await updateDokumenStatus(parsed.data, session.user.id);
    revalidateVerifikasiPaths();
    return { success: true, data: updated };
  } catch (error: unknown) {
    console.error("[updateDokumenStatusAction] Error:", error);
    return {
      success: false,
      error: extractSafeErrorMessage(
        error,
        "Gagal memperbarui status dokumen."
      ),
    };
  }
}

/**
 * Menghapus pendaftar beserta file Google Drive terkait (KHUSUS SUPERADMIN).
 */
export async function deletePendaftarAction(
  rawInput: DeletePendaftarInput
): Promise<ActionResponse> {
  const session = await auth();
  if (!session?.user || !isAdminRole(session.user.role)) {
    return {
      success: false,
      error: "Akses ditolak. Silakan masuk sebagai Admin/Panitia.",
    };
  }

  if (session.user.role !== "SUPERADMIN") {
    return {
      success: false,
      error:
        "Akses ditolak. Hanya SUPERADMIN yang berhak menghapus data pendaftar.",
    };
  }

  const parsed = deletePendaftarSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "ID pendaftar tidak valid.",
    };
  }

  try {
    await deletePendaftar(parsed.data.pendaftarId, session.user.id);
    revalidateVerifikasiPaths();
    return { success: true };
  } catch (error: unknown) {
    console.error("[deletePendaftarAction] Error:", error);
    return {
      success: false,
      error: extractSafeErrorMessage(error, "Gagal menghapus data pendaftar."),
    };
  }
}

/**
 * Mengambil riwayat Audit Log server-side (KHUSUS SUPERADMIN).
 */
export async function getAuditLogTableAction(
  rawQuery: Partial<AuditLogQueryInput>
): Promise<ActionResponse<AuditLogTableResult>> {
  const session = await auth();
  if (!session?.user || !isAdminRole(session.user.role)) {
    return {
      success: false,
      error: "Akses ditolak. Silakan masuk sebagai Admin/Panitia.",
    };
  }

  if (session.user.role !== "SUPERADMIN") {
    return {
      success: false,
      error: "Akses ditolak. Riwayat Audit Log hanya dapat diakses SUPERADMIN.",
    };
  }

  const parsed = auditLogQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Parameter query tidak valid.",
    };
  }

  try {
    const data = await getAuditLogTableData(parsed.data);
    return { success: true, data };
  } catch (error: unknown) {
    console.error("[getAuditLogTableAction] Error:", error);
    return {
      success: false,
      error: "Gagal memuat riwayat Audit Log.",
    };
  }
}
