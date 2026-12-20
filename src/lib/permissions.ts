export const PERMISSION_KEYS = [
  "DASHBOARD_VIEW",
  "PENDAFTAR_READ",
  "PENDAFTAR_WRITE",
  "VERIFIKASI_MANAGE",
  "GELOMBANG_MANAGE",
  "EXPORT_EXCEL",
  "PENDAFTAR_DELETE",
  "GURU_MANAGE",
  "ROLE_USER_MANAGE",
  "AUDIT_LOG_VIEW",
] as const;

export type PermissionKey = (typeof PERMISSION_KEYS)[number];

export interface PermissionDefinition {
  key: PermissionKey;
  label: string;
  description: string;
  category: "Umum" | "Pendaftaran & Verifikasi" | "Administrasi";
}

export const PERMISSION_DEFINITIONS: readonly PermissionDefinition[] = [
  {
    key: "DASHBOARD_VIEW",
    label: "Lihat Dashboard",
    description: "Melihat ringkasan statistik pendaftar dan kuota gelombang.",
    category: "Umum",
  },
  {
    key: "PENDAFTAR_READ",
    label: "Lihat Data Pendaftar",
    description: "Melihat tabel daftar calon murid dan detail biodata.",
    category: "Pendaftaran & Verifikasi",
  },
  {
    key: "PENDAFTAR_WRITE",
    label: "Input & Edit Murid (EMIS)",
    description:
      "Menambah pendaftar baru atau mengubah biodata format EMIS 4.0 & KK.",
    category: "Pendaftaran & Verifikasi",
  },
  {
    key: "VERIFIKASI_MANAGE",
    label: "Verifikasi Berkas & Status",
    description:
      "Memeriksa dokumen Drive split-view dan mengubah status verifikasi/kelulusan.",
    category: "Pendaftaran & Verifikasi",
  },
  {
    key: "GELOMBANG_MANAGE",
    label: "Kelola Gelombang & Kuota",
    description:
      "Membuat, mengubah, dan mengatur status aktif gelombang pendaftaran.",
    category: "Pendaftaran & Verifikasi",
  },
  {
    key: "EXPORT_EXCEL",
    label: "Export Excel EMIS/RDM",
    description: "Mengunduh rekap murid diterima dalam format Excel (.xlsx).",
    category: "Pendaftaran & Verifikasi",
  },
  {
    key: "PENDAFTAR_DELETE",
    label: "Hapus Data Pendaftar",
    description:
      "Menghapus data pendaftar beserta folder/berkas terkait di Google Drive.",
    category: "Administrasi",
  },
  {
    key: "GURU_MANAGE",
    label: "Master Data Guru & Import",
    description:
      "Mengelola master guru, mengunduh template, import Excel, dan menunjuk panitia.",
    category: "Administrasi",
  },
  {
    key: "ROLE_USER_MANAGE",
    label: "Kelola Role & Akun Panitia",
    description:
      "Membuat role jabatan (Ketua, Sekretaris, Bendahara, Panitia 1/2/3, Anggota) dan mengatur akun login.",
    category: "Administrasi",
  },
  {
    key: "AUDIT_LOG_VIEW",
    label: "Lihat Log Aktivitas",
    description: "Memantau riwayat Audit Log perubahan data di sistem.",
    category: "Administrasi",
  },
] as const;

export const DEFAULT_PANITIA_PERMISSIONS: readonly PermissionKey[] = [
  "DASHBOARD_VIEW",
  "PENDAFTAR_READ",
  "PENDAFTAR_WRITE",
  "VERIFIKASI_MANAGE",
  "GELOMBANG_MANAGE",
  "EXPORT_EXCEL",
] as const;

const PERMISSION_SET = new Set<string>(PERMISSION_KEYS);

export function isValidPermissionKey(value: string): value is PermissionKey {
  return PERMISSION_SET.has(value);
}

export function normalizePermissionKeys(
  rawPermissions: readonly string[] | undefined | null
): PermissionKey[] {
  if (!rawPermissions || rawPermissions.length === 0) {
    return [];
  }
  const unique = new Set<PermissionKey>();
  for (const item of rawPermissions) {
    if (isValidPermissionKey(item)) {
      unique.add(item);
    }
  }
  return Array.from(unique);
}

export function hasPermission(
  role: string | undefined | null,
  permissions: readonly string[] | undefined | null,
  required: PermissionKey
): boolean {
  if (role === "SUPERADMIN") {
    return true;
  }
  if (!permissions || permissions.length === 0) {
    return false;
  }
  return permissions.includes(required);
}

export function hasAnyPermission(
  role: string | undefined | null,
  permissions: readonly string[] | undefined | null,
  required: readonly PermissionKey[]
): boolean {
  if (role === "SUPERADMIN") {
    return true;
  }
  return required.some((perm) => hasPermission(role, permissions, perm));
}
