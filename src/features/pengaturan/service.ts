import { cache } from "react";
import bcrypt from "bcryptjs";
import type { Role } from "@/generated/prisma/client";
import {
  createPanitiaUserWithAudit,
  createRoleWithAudit,
  deletePanitiaUserWithAudit,
  deleteRoleWithAudit,
  findAllRoleOptions,
  findGuruByEmailConflict,
  findGuruLinkCandidateById,
  findMadrasahSettingsRecord,
  findRoleById,
  findRoleByNamaOrKode,
  findUnlinkedActiveGurus,
  findUserRecordByEmail,
  findUserRecordById,
  queryRoleTable,
  queryUserTable,
  updatePanitiaUserWithAudit,
  updateRoleWithAudit,
  upsertMadrasahSettingsWithAudit,
  type PanitiaUserRecord,
  type RolePanitiaRecord,
  type UnlinkedGuruOption,
} from "@/features/pengaturan/repository";
import {
  DEFAULT_MADRASAH_SETTINGS,
  type CreatePanitiaUserValues,
  type MadrasahSettingsData,
  type MadrasahSettingsValues,
  type RolePanitiaFormValues,
  type RoleTableQueryInput,
  type UpdatePanitiaUserValues,
  type UpdateRolePanitiaValues,
  type UserTableQueryInput,
} from "@/features/pengaturan/schema";

export { DEFAULT_MADRASAH_SETTINGS, type MadrasahSettingsData };
import { normalizePermissionKeys, type PermissionKey } from "@/lib/permissions";

export interface RolePanitiaListItem {
  id: string;
  kode: string;
  nama: string;
  deskripsi: string | null;
  permissions: PermissionKey[];
  isSystem: boolean;
  isActive: boolean;
  userCount: number;
  createdAt: string;
}

export interface RoleTableResult {
  items: RolePanitiaListItem[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export interface PanitiaUserListItem {
  id: string;
  name: string;
  email: string;
  role: Role;
  rolePanitiaId: string | null;
  roleLabel: string;
  isActive: boolean;
  createdAt: string;
  guruInfo: {
    id: string;
    namaLengkap: string;
    jabatanSekolah: string | null;
  } | null;
}

export interface UserTableResult {
  items: PanitiaUserListItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  roleOptions: Array<{
    id: string;
    kode: string;
    nama: string;
    isActive: boolean;
  }>;
  unlinkedGurus: UnlinkedGuruOption[];
}

function generateRoleKode(nama: string, explicitKode?: string): string {
  const base =
    explicitKode && explicitKode.trim().length > 0 ? explicitKode : nama;
  return base
    .toUpperCase()
    .trim()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
}

function serializeRole(record: RolePanitiaRecord): RolePanitiaListItem {
  return {
    id: record.id,
    kode: record.kode,
    nama: record.nama,
    deskripsi: record.deskripsi,
    permissions: normalizePermissionKeys(record.permissions),
    isSystem: record.isSystem,
    isActive: record.isActive,
    userCount: record._count.users,
    createdAt: record.createdAt.toISOString(),
  };
}

function serializeUser(record: PanitiaUserRecord): PanitiaUserListItem {
  return {
    id: record.id,
    name: record.name,
    email: record.email,
    role: record.role,
    rolePanitiaId: record.rolePanitiaId,
    roleLabel:
      record.role === "SUPERADMIN"
        ? "Superadmin"
        : record.rolePanitia
          ? record.rolePanitia.isActive
            ? record.rolePanitia.nama
            : `${record.rolePanitia.nama} (Nonaktif)`
          : "Panitia (Belum Ada Role)",
    isActive: record.isActive,
    createdAt: record.createdAt.toISOString(),
    guruInfo: record.guru
      ? {
          id: record.guru.id,
          namaLengkap: record.guru.namaLengkap,
          jabatanSekolah: record.guru.jabatanSekolah,
        }
      : null,
  };
}

export async function getRoleTableData(
  query: RoleTableQueryInput
): Promise<RoleTableResult> {
  const { items, totalCount } = await queryRoleTable(query);
  return {
    items: items.map(serializeRole),
    totalCount,
    page: query.page,
    pageSize: query.pageSize,
  };
}

export interface RoleActorContext {
  actorUserId: string;
  actorRole: Role;
  actorRolePanitiaId: string | null;
  actorPermissions: readonly PermissionKey[];
}

function assertPermissionsWithinActorScope(
  actor: RoleActorContext,
  requestedPermissions: readonly PermissionKey[]
): void {
  if (actor.actorRole === "SUPERADMIN") {
    return;
  }
  const actorAllowed = new Set<PermissionKey>(actor.actorPermissions);
  const disallowed = requestedPermissions.filter(
    (perm) => !actorAllowed.has(perm)
  );
  if (disallowed.length > 0) {
    throw new Error(
      "Akses ditolak. Anda tidak dapat memberikan hak akses yang tidak dimiliki akun Anda."
    );
  }
}

export async function createRolePanitia(
  input: RolePanitiaFormValues,
  actor: RoleActorContext | string
): Promise<RolePanitiaListItem> {
  const ctx: RoleActorContext =
    typeof actor === "string"
      ? {
          actorUserId: actor,
          actorRole: "SUPERADMIN",
          actorRolePanitiaId: null,
          actorPermissions: [],
        }
      : actor;

  const normalizedPermissions = normalizePermissionKeys(input.permissions);
  assertPermissionsWithinActorScope(ctx, normalizedPermissions);

  const nama = input.nama.trim();
  const kode = generateRoleKode(nama, input.kode);

  if (!kode || kode.length < 2) {
    throw new Error("Kode role tidak valid.");
  }

  const conflict = await findRoleByNamaOrKode(nama, kode);
  if (conflict) {
    throw new Error(
      `Role dengan nama "${conflict.nama}" atau kode "${conflict.kode}" sudah ada.`
    );
  }

  const created = await createRoleWithAudit({
    data: {
      kode,
      nama,
      deskripsi: input.deskripsi?.trim() || null,
      permissions: normalizedPermissions,
      isActive: input.isActive,
    },
    actorUserId: ctx.actorUserId,
  });

  return serializeRole(created);
}

export async function updateRolePanitia(
  input: UpdateRolePanitiaValues,
  actor: RoleActorContext | string
): Promise<RolePanitiaListItem> {
  const ctx: RoleActorContext =
    typeof actor === "string"
      ? {
          actorUserId: actor,
          actorRole: "SUPERADMIN",
          actorRolePanitiaId: null,
          actorPermissions: [],
        }
      : actor;

  const existing = await findRoleById(input.id);
  if (!existing) {
    throw new Error("Role tidak ditemukan.");
  }

  if (
    ctx.actorRole !== "SUPERADMIN" &&
    ctx.actorRolePanitiaId === existing.id
  ) {
    throw new Error(
      "Akses ditolak. Anda tidak dapat mengubah role yang sedang digunakan oleh akun Anda sendiri."
    );
  }

  const normalizedPermissions = normalizePermissionKeys(input.permissions);
  assertPermissionsWithinActorScope(ctx, normalizedPermissions);

  const nama = input.nama.trim();
  const kode = existing.isSystem
    ? existing.kode
    : generateRoleKode(nama, input.kode || existing.kode);

  const conflict = await findRoleByNamaOrKode(nama, kode);
  if (conflict && conflict.id !== existing.id) {
    throw new Error(
      `Nama role "${conflict.nama}" atau kode "${conflict.kode}" sudah digunakan role lain.`
    );
  }

  const updated = await updateRoleWithAudit({
    id: existing.id,
    data: {
      kode,
      nama,
      deskripsi: input.deskripsi?.trim() || null,
      permissions: normalizedPermissions,
      isActive: input.isActive,
    },
    actorUserId: ctx.actorUserId,
    before: {
      nama: existing.nama,
      permissions: existing.permissions,
      isActive: existing.isActive,
    },
  });

  return serializeRole(updated);
}

export async function deleteRolePanitia(
  id: string,
  actorUserId: string
): Promise<void> {
  const existing = await findRoleById(id);
  if (!existing) {
    throw new Error("Role tidak ditemukan.");
  }

  if (existing.isSystem) {
    throw new Error(
      `Role bawaan sistem "${existing.nama}" tidak dapat dihapus. Anda dapat mengubah hak akses atau menonaktifkannya.`
    );
  }

  if (existing._count.users > 0) {
    throw new Error(
      `Role "${existing.nama}" masih digunakan oleh ${existing._count.users} akun panitia. Pindahkan role akun tersebut terlebih dahulu.`
    );
  }

  await deleteRoleWithAudit({
    id: existing.id,
    kode: existing.kode,
    nama: existing.nama,
    actorUserId,
  });
}

export async function getUserTableData(
  query: UserTableQueryInput
): Promise<UserTableResult> {
  const [{ items, totalCount }, roleOptions, unlinkedGurus] = await Promise.all([
    queryUserTable(query),
    findAllRoleOptions(),
    findUnlinkedActiveGurus(),
  ]);

  return {
    items: items.map(serializeUser),
    totalCount,
    page: query.page,
    pageSize: query.pageSize,
    roleOptions,
    unlinkedGurus,
  };
}

export async function createPanitiaUser(
  input: CreatePanitiaUserValues,
  actor: RoleActorContext | string
): Promise<PanitiaUserListItem> {
  const ctx: RoleActorContext =
    typeof actor === "string"
      ? {
          actorUserId: actor,
          actorRole: "SUPERADMIN",
          actorRolePanitiaId: null,
          actorPermissions: [],
        }
      : actor;

  const rolePanitia = await findRoleById(input.rolePanitiaId);
  if (!rolePanitia || !rolePanitia.isActive) {
    throw new Error("Role panitia tidak ditemukan atau sedang nonaktif.");
  }

  assertPermissionsWithinActorScope(
    ctx,
    normalizePermissionKeys(rolePanitia.permissions)
  );

  const normalizedEmail = input.email.toLowerCase().trim();
  const normalizedName = input.name.trim();
  const existingUser = await findUserRecordByEmail(normalizedEmail);
  if (existingUser) {
    throw new Error(`Email "${normalizedEmail}" sudah memiliki akun login.`);
  }

  let resolvedGuruId: string | null = null;
  const requestedGuruId = input.guruId?.trim();
  if (requestedGuruId) {
    const guruCandidate = await findGuruLinkCandidateById(requestedGuruId);
    if (!guruCandidate) {
      throw new Error("Data Master Guru yang dipilih tidak ditemukan.");
    }
    if (!guruCandidate.isActive) {
      throw new Error("Guru yang dipilih sedang berstatus nonaktif.");
    }
    if (guruCandidate.userId) {
      throw new Error("Guru yang dipilih sudah terhubung ke akun lain.");
    }
    const guruEmailConflict = await findGuruByEmailConflict(
      normalizedEmail,
      guruCandidate.id
    );
    if (guruEmailConflict) {
      throw new Error(
        `Email "${normalizedEmail}" sudah dipakai oleh guru lain di Master Guru.`
      );
    }
    resolvedGuruId = guruCandidate.id;
  } else {
    const guruByEmail = await findGuruByEmailConflict(normalizedEmail);
    if (guruByEmail && !guruByEmail.userId && guruByEmail.isActive) {
      resolvedGuruId = guruByEmail.id;
    }
  }

  const passwordHash = await bcrypt.hash(input.password, 12);

  const created = await createPanitiaUserWithAudit({
    name: normalizedName,
    email: normalizedEmail,
    passwordHash,
    rolePanitiaId: rolePanitia.id,
    roleNama: rolePanitia.nama,
    isActive: input.isActive,
    guruId: resolvedGuruId,
    actorUserId: ctx.actorUserId,
  });

  return serializeUser(created);
}

export async function updatePanitiaUser(
  input: UpdatePanitiaUserValues,
  actorUserId: string,
  actorRole: Role,
  actorPermissions: readonly PermissionKey[] = []
): Promise<PanitiaUserListItem> {
  const existing = await findUserRecordById(input.id);
  if (!existing) {
    throw new Error("Akun pengguna tidak ditemukan.");
  }

  if (existing.role === "SUPERADMIN" && actorRole !== "SUPERADMIN") {
    throw new Error(
      "Akses ditolak. Hanya SUPERADMIN yang berhak mengubah akun SUPERADMIN."
    );
  }

  if (existing.id === actorUserId && !input.isActive) {
    throw new Error("Anda tidak dapat menonaktifkan akun Anda sendiri.");
  }

  const normalizedEmail = input.email.toLowerCase().trim();
  const normalizedName = input.name.trim();

  if (normalizedEmail !== existing.email) {
    const conflict = await findUserRecordByEmail(normalizedEmail);
    if (conflict && conflict.id !== existing.id) {
      throw new Error(`Email "${normalizedEmail}" sudah dipakai akun lain.`);
    }
  }

  if (existing.guru && normalizedEmail !== existing.guru.email) {
    const guruConflict = await findGuruByEmailConflict(
      normalizedEmail,
      existing.guru.id
    );
    if (guruConflict) {
      throw new Error(
        `Email "${normalizedEmail}" sudah digunakan guru lain di Master Guru.`
      );
    }
  }

  let nextRolePanitiaId: string | null | undefined = undefined;
  if (existing.role !== "SUPERADMIN") {
    if (!input.rolePanitiaId || input.rolePanitiaId.trim().length === 0) {
      throw new Error("Role panitia wajib dipilih untuk akun panitia.");
    }
    if (
      actorRole !== "SUPERADMIN" &&
      existing.id === actorUserId &&
      input.rolePanitiaId !== existing.rolePanitiaId
    ) {
      throw new Error(
        "Akses ditolak. Anda tidak dapat mengganti role akun Anda sendiri."
      );
    }
    const rolePanitia = await findRoleById(input.rolePanitiaId);
    if (!rolePanitia) {
      throw new Error("Role panitia yang dipilih tidak ditemukan.");
    }
    if (!rolePanitia.isActive && rolePanitia.id !== existing.rolePanitiaId) {
      throw new Error("Role panitia yang dipilih sedang nonaktif.");
    }
    if (
      actorRole !== "SUPERADMIN" &&
      input.rolePanitiaId !== existing.rolePanitiaId
    ) {
      assertPermissionsWithinActorScope(
        {
          actorUserId,
          actorRole,
          actorRolePanitiaId: existing.rolePanitiaId,
          actorPermissions,
        },
        normalizePermissionKeys(rolePanitia.permissions)
      );
    }
    nextRolePanitiaId = rolePanitia.id;
  }

  const passwordHash =
    input.newPassword && input.newPassword.trim().length >= 8
      ? await bcrypt.hash(input.newPassword.trim(), 12)
      : undefined;

  const updated = await updatePanitiaUserWithAudit({
    id: existing.id,
    data: {
      name: normalizedName,
      email: normalizedEmail,
      rolePanitiaId: nextRolePanitiaId,
      passwordHash,
      isActive: existing.role === "SUPERADMIN" ? true : input.isActive,
    },
    linkedGuruId: existing.guru?.id ?? null,
    actorUserId,
    before: {
      name: existing.name,
      email: existing.email,
      roleLabel:
        existing.role === "SUPERADMIN"
          ? "Superadmin"
          : existing.rolePanitia?.nama ?? "Panitia",
      isActive: existing.isActive,
    },
  });

  return serializeUser(updated);
}

export async function deletePanitiaUser(
  id: string,
  actorUserId: string
): Promise<void> {
  const existing = await findUserRecordById(id);
  if (!existing) {
    throw new Error("Akun pengguna tidak ditemukan.");
  }

  if (existing.id === actorUserId) {
    throw new Error("Anda tidak dapat menghapus akun Anda sendiri.");
  }

  if (existing.role === "SUPERADMIN") {
    throw new Error("Akun SUPERADMIN utama tidak dapat dihapus.");
  }

  try {
    await deletePanitiaUserWithAudit({
      id: existing.id,
      name: existing.name,
      email: existing.email,
      actorUserId,
    });
  } catch {
    throw new Error(
      "Akun tidak dapat dihapus karena sudah tercatat pada riwayat Audit Log. Nonaktifkan akun sebagai gantinya."
    );
  }
}

function normalizeWhatsappInternational(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("0")) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith("62")) {
    return digits;
  }
  return `62${digits}`;
}

function normalizeKopPosisiLogo(
  value: string | null | undefined
): MadrasahSettingsData["kopPosisiLogo"] {
  if (
    value === "KIRI" ||
    value === "KANAN" ||
    value === "KIRI_KANAN" ||
    value === "TANPA_LOGO"
  ) {
    return value;
  }
  return DEFAULT_MADRASAH_SETTINGS.kopPosisiLogo;
}

function normalizeKopPerataanText(
  value: string | null | undefined
): MadrasahSettingsData["kopPerataanText"] {
  if (value === "TENGAH" || value === "KIRI") {
    return value;
  }
  return DEFAULT_MADRASAH_SETTINGS.kopPerataanText;
}

function serializeMadrasahSettings(record: {
  namaMadrasah: string;
  npsn: string;
  alamatMadrasah: string;
  noWaPanitia: string;
  jamLayanan: string;
  tahunAjaranAktif: string;
  namaKepalaMadrasah: string;
  nipKepalaMadrasah: string;
  namaKetuaPanitia: string;
  kopBaris1: string;
  kopBaris2: string;
  kopKontak: string;
  kopPosisiLogo: string;
  kopPerataanText: string;
  kopLogoKiriDataUrl: string | null;
  kopLogoKananDataUrl: string | null;
  namaMi01: string;
  npsnMi01: string;
  kepalaMi01: string;
  nipKepalaMi01: string;
  namaMi02: string;
  npsnMi02: string;
  kepalaMi02: string;
  nipKepalaMi02: string;
}): MadrasahSettingsData {
  return {
    namaMadrasah: record.namaMadrasah,
    npsn: record.npsn,
    alamatMadrasah: record.alamatMadrasah,
    noWaPanitia: record.noWaPanitia,
    jamLayanan: record.jamLayanan,
    tahunAjaranAktif: record.tahunAjaranAktif,
    namaKepalaMadrasah: record.namaKepalaMadrasah,
    nipKepalaMadrasah: record.nipKepalaMadrasah,
    namaKetuaPanitia: record.namaKetuaPanitia,
    kopBaris1: record.kopBaris1,
    kopBaris2: record.kopBaris2,
    kopKontak: record.kopKontak,
    kopPosisiLogo: normalizeKopPosisiLogo(record.kopPosisiLogo),
    kopPerataanText: normalizeKopPerataanText(record.kopPerataanText),
    kopLogoKiriDataUrl: record.kopLogoKiriDataUrl ?? "",
    kopLogoKananDataUrl: record.kopLogoKananDataUrl ?? "",
    namaMi01: record.namaMi01,
    npsnMi01: record.npsnMi01,
    kepalaMi01: record.kepalaMi01,
    nipKepalaMi01: record.nipKepalaMi01,
    namaMi02: record.namaMi02,
    npsnMi02: record.npsnMi02,
    kepalaMi02: record.kepalaMi02,
    nipKepalaMi02: record.nipKepalaMi02,
  };
}

export const getMadrasahSettings = cache(
  async (): Promise<MadrasahSettingsData> => {
    try {
      const record = await findMadrasahSettingsRecord();
      if (!record) {
        return DEFAULT_MADRASAH_SETTINGS;
      }
      return serializeMadrasahSettings(record);
    } catch {
      return DEFAULT_MADRASAH_SETTINGS;
    }
  }
);

export async function updateMadrasahSettings(
  input: MadrasahSettingsValues,
  actorUserId: string
): Promise<MadrasahSettingsData> {
  const saved = await upsertMadrasahSettingsWithAudit({
    data: {
      namaMadrasah: input.namaMadrasah.trim(),
      npsn: input.npsn.trim(),
      alamatMadrasah: input.alamatMadrasah.trim(),
      noWaPanitia: normalizeWhatsappInternational(input.noWaPanitia),
      jamLayanan: input.jamLayanan.trim(),
      tahunAjaranAktif: input.tahunAjaranAktif.trim(),
      namaKepalaMadrasah: input.namaKepalaMadrasah.trim(),
      nipKepalaMadrasah: input.nipKepalaMadrasah.trim() || "-",
      namaKetuaPanitia: input.namaKetuaPanitia.trim(),
      kopBaris1: input.kopBaris1.trim(),
      kopBaris2: input.kopBaris2.trim(),
      kopKontak: input.kopKontak.trim(),
      kopPosisiLogo: input.kopPosisiLogo,
      kopPerataanText: input.kopPerataanText,
      kopLogoKiriDataUrl: input.kopLogoKiriDataUrl.trim() || null,
      kopLogoKananDataUrl: input.kopLogoKananDataUrl.trim() || null,
      namaMi01: input.namaMi01.trim(),
      npsnMi01: input.npsnMi01.trim(),
      kepalaMi01: input.kepalaMi01.trim(),
      nipKepalaMi01: input.nipKepalaMi01.trim() || "-",
      namaMi02: input.namaMi02.trim(),
      npsnMi02: input.npsnMi02.trim(),
      kepalaMi02: input.kepalaMi02.trim(),
      nipKepalaMi02: input.nipKepalaMi02.trim() || "-",
    },
    actorUserId,
  });

  return serializeMadrasahSettings(saved);
}
