"use server";

import { revalidatePath } from "next/cache";
import {
  getAuthorizedAdminUser,
  getAuthorizedAdminUserAny,
} from "@/lib/auth";
import { canViewAllPendaftar } from "@/lib/permissions";
import {
  auditLogQuerySchema,
  bulkAdvanceStageSchema,
  deletePendaftarSchema,
  pendaftarFilterQuerySchema,
  submitPendaftarToVerifikatorSchema,
  updateDokumenStatusSchema,
  updateStatusPendaftarSchema,
  type AuditLogQueryInput,
  type BulkAdvanceStageInput,
  type DeletePendaftarInput,
  type PendaftarFilterQueryInput,
  type SubmitPendaftarToVerifikatorInput,
  type UpdateDokumenStatusInput,
  type UpdateStatusPendaftarInput,
} from "@/features/verifikasi/schema";
import {
  bulkAdvancePendaftarStage,
  deletePendaftar,
  getAuditLogTableData,
  getDashboardStats,
  getPendaftarTableData,
  submitPendaftarToVerifikator,
  updateDokumenStatus,
  updateStatusPendaftar,
  type AdminDokumenItem,
  type AdminPendaftarItem,
  type AuditLogTableResult,
  type BulkAdvanceStageResult,
  type DashboardStatsData,
  type PendaftarTableResult,
  type SubmitToVerifikatorResult,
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
  revalidatePath("/admin/diterima");
  revalidatePath("/admin/perlengkapan");
  revalidatePath("/admin/ruang-tes");
  revalidatePath("/admin/penempatan");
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
  const adminUser = await getAuthorizedAdminUser("DASHBOARD_VIEW");
  if (!adminUser) {
    return {
      success: false,
      error: "Akses ditolak. Anda tidak memiliki izin melihat dashboard.",
    };
  }

  try {
    const scopeUserId = canViewAllPendaftar(
      adminUser.role,
      adminUser.permissions
    )
      ? undefined
      : adminUser.id;
    const stats = await getDashboardStats(scopeUserId);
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
 * Mengambil data tabel pendaftar server-side (sesuai izin PENDAFTAR_READ & scope guru).
 */
export async function getPendaftarTableAction(
  rawQuery: Partial<PendaftarFilterQueryInput>
): Promise<ActionResponse<PendaftarTableResult>> {
  const adminUser = await getAuthorizedAdminUserAny([
    "PENDAFTAR_READ",
    "PENDAFTAR_READ_ALL",
    "PENDAFTAR_WRITE",
    "VERIFIKASI_MANAGE",
  ]);
  if (!adminUser) {
    return {
      success: false,
      error: "Akses ditolak. Anda tidak memiliki izin melihat data pendaftar.",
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
    const scopeUserId = canViewAllPendaftar(
      adminUser.role,
      adminUser.permissions
    )
      ? undefined
      : adminUser.id;
    const data = await getPendaftarTableData(parsed.data, scopeUserId);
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
 * Mengajukan satu atau banyak siswa (DRAFT / PERLU_PERBAIKAN) ke Tim Verifikator.
 */
export async function submitPendaftarToVerifikatorAction(
  rawInput: SubmitPendaftarToVerifikatorInput
): Promise<ActionResponse<SubmitToVerifikatorResult>> {
  const adminUser = await getAuthorizedAdminUser("PENDAFTAR_WRITE");
  if (!adminUser) {
    return {
      success: false,
      error:
        "Akses ditolak. Anda tidak memiliki izin mengajukan data pendaftar.",
    };
  }

  const parsed = submitPendaftarToVerifikatorSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Data pengajuan tidak valid.",
    };
  }

  try {
    const result = await submitPendaftarToVerifikator(parsed.data, {
      id: adminUser.id,
      canViewAll: canViewAllPendaftar(adminUser.role, adminUser.permissions),
    });
    revalidateVerifikasiPaths();
    return { success: true, data: result };
  } catch (error: unknown) {
    console.error("[submitPendaftarToVerifikatorAction] Error:", error);
    return {
      success: false,
      error: extractSafeErrorMessage(
        error,
        "Gagal mengajukan data siswa ke Tim Verifikator."
      ),
    };
  }
}

/**
 * Meneruskan siswa secara massal ke tahap berikutnya (TERVERIFIKASI / DITERIMA) oleh Tim Verifikator.
 */
export async function bulkAdvanceStageAction(
  rawInput: BulkAdvanceStageInput
): Promise<ActionResponse<BulkAdvanceStageResult>> {
  const adminUser = await getAuthorizedAdminUser("VERIFIKASI_MANAGE");
  if (!adminUser) {
    return {
      success: false,
      error:
        "Akses ditolak. Anda tidak memiliki izin memproses verifikasi tahap berikutnya.",
    };
  }

  const parsed = bulkAdvanceStageSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Parameter proses massal tidak valid.",
    };
  }

  try {
    const result = await bulkAdvancePendaftarStage(parsed.data, adminUser.id);
    revalidateVerifikasiPaths();
    return { success: true, data: result };
  } catch (error: unknown) {
    console.error("[bulkAdvanceStageAction] Error:", error);
    return {
      success: false,
      error: extractSafeErrorMessage(
        error,
        "Gagal memproses siswa terpilih ke tahap berikutnya."
      ),
    };
  }
}

/**
 * Memperbarui status verifikasi/kelulusan pendaftar (SUPERADMIN & PANITIA).
 */
export async function updateStatusPendaftarAction(
  rawInput: UpdateStatusPendaftarInput
): Promise<ActionResponse<AdminPendaftarItem>> {
  const adminUser = await getAuthorizedAdminUser("VERIFIKASI_MANAGE");
  if (!adminUser) {
    return {
      success: false,
      error: "Akses ditolak. Anda tidak memiliki izin verifikasi pendaftar.",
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
    const updated = await updateStatusPendaftar(parsed.data, adminUser.id);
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
 * Memperbarui status verifikasi dokumen individual (izin VERIFIKASI_MANAGE).
 */
export async function updateDokumenStatusAction(
  rawInput: UpdateDokumenStatusInput
): Promise<ActionResponse<AdminDokumenItem>> {
  const adminUser = await getAuthorizedAdminUser("VERIFIKASI_MANAGE");
  if (!adminUser) {
    return {
      success: false,
      error: "Akses ditolak. Anda tidak memiliki izin verifikasi berkas.",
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
    const updated = await updateDokumenStatus(parsed.data, adminUser.id);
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
 * Menghapus pendaftar beserta file Google Drive terkait (izin PENDAFTAR_DELETE / SUPERADMIN).
 */
export async function deletePendaftarAction(
  rawInput: DeletePendaftarInput
): Promise<ActionResponse> {
  const adminUser = await getAuthorizedAdminUser("PENDAFTAR_DELETE");
  if (!adminUser) {
    return {
      success: false,
      error:
        "Akses ditolak. Anda tidak memiliki izin menghapus data pendaftar.",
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
    await deletePendaftar(
      parsed.data.pendaftarId,
      adminUser.id,
      canViewAllPendaftar(adminUser.role, adminUser.permissions)
    );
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
 * Mengambil riwayat Audit Log server-side (izin AUDIT_LOG_VIEW / SUPERADMIN).
 */
export async function getAuditLogTableAction(
  rawQuery: Partial<AuditLogQueryInput>
): Promise<ActionResponse<AuditLogTableResult>> {
  const adminUser = await getAuthorizedAdminUser("AUDIT_LOG_VIEW");
  if (!adminUser) {
    return {
      success: false,
      error:
        "Akses ditolak. Anda tidak memiliki izin melihat riwayat Audit Log.",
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
