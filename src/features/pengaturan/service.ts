import bcrypt from "bcryptjs";
import type { Role } from "@/generated/prisma/client";
import {
  createPanitiaUserRecord,
  createRoleRecord,
  deletePanitiaUserRecord,
  deleteRoleRecord,
  findAllRoleOptions,
  findRoleById,
  findRoleByNamaOrKode,
  findUnlinkedActiveGurus,
  findUserRecordByEmail,
  findUserRecordById,
  insertPengaturanAuditLog,
  queryRoleTable,
  queryUserTable,
  updatePanitiaUserRecord,
  updateRoleRecord,
  type PanitiaUserRecord,
  type RolePanitiaRecord,
  type UnlinkedGuruOption,
} from "@/features/pengaturan/repository";
import type {
  CreatePanitiaUserValues,
  RolePanitiaFormValues,
  RoleTableQueryInput,
  UpdatePanitiaUserValues,
  UpdateRolePanitiaValues,
  UserTableQueryInput,
} from "@/features/pengaturan/schema";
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
  roleOptions: Array<{ id: string; kode: string; nama: string }>;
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
        : record.rolePanitia?.nama ?? "Panitia",
    isActive: record.isActive,
    createdAt: record.createdAt.toISOString(),
    guruInfo: record.guru,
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

export async function createRolePanitia(
  input: RolePanitiaFormValues,
  actorUserId: string
): Promise<RolePanitiaListItem> {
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

  const created = await createRoleRecord({
    kode,
    nama,
    deskripsi: input.deskripsi?.trim() || null,
    permissions: normalizePermissionKeys(input.permissions),
    isActive: input.isActive,
  });

  await insertPengaturanAuditLog({
    userId: actorUserId,
    action: "CREATE_ROLE_PANITIA",
    targetType: "ROLE_PANITIA",
    targetId: created.id,
    details: {
      kode: created.kode,
      nama: created.nama,
      permissions: created.permissions,
    },
  });

  return serializeRole(created);
}

export async function updateRolePanitia(
  input: UpdateRolePanitiaValues,
  actorUserId: string
): Promise<RolePanitiaListItem> {
  const existing = await findRoleById(input.id);
  if (!existing) {
    throw new Error("Role tidak ditemukan.");
  }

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

  const updated = await updateRoleRecord(existing.id, {
    kode,
    nama,
    deskripsi: input.deskripsi?.trim() || null,
    permissions: normalizePermissionKeys(input.permissions),
    isActive: input.isActive,
  });

  await insertPengaturanAuditLog({
    userId: actorUserId,
    action: "UPDATE_ROLE_PANITIA",
    targetType: "ROLE_PANITIA",
    targetId: updated.id,
    details: {
      kode: updated.kode,
      nama: updated.nama,
      permissions: updated.permissions,
      isActive: updated.isActive,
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

  if (existing._count.users > 0) {
    throw new Error(
      `Role "${existing.nama}" masih digunakan oleh ${existing._count.users} akun panitia. Pindahkan role akun tersebut terlebih dahulu.`
    );
  }

  await deleteRoleRecord(existing.id);

  await insertPengaturanAuditLog({
    userId: actorUserId,
    action: "DELETE_ROLE_PANITIA",
    targetType: "ROLE_PANITIA",
    targetId: existing.id,
    details: {
      kode: existing.kode,
      nama: existing.nama,
    },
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
  actorUserId: string
): Promise<PanitiaUserListItem> {
  const rolePanitia = await findRoleById(input.rolePanitiaId);
  if (!rolePanitia || !rolePanitia.isActive) {
    throw new Error("Role panitia tidak ditemukan atau sedang nonaktif.");
  }

  const normalizedEmail = input.email.toLowerCase().trim();
  const existingUser = await findUserRecordByEmail(normalizedEmail);
  if (existingUser) {
    throw new Error(`Email "${normalizedEmail}" sudah memiliki akun login.`);
  }

  const passwordHash = await bcrypt.hash(input.password, 12);

  const created = await createPanitiaUserRecord({
    name: input.name.trim(),
    email: normalizedEmail,
    passwordHash,
    rolePanitiaId: rolePanitia.id,
    isActive: input.isActive,
    guruId: input.guruId?.trim() || null,
  });

  await insertPengaturanAuditLog({
    userId: actorUserId,
    action: "CREATE_USER_PANITIA",
    targetType: "USER",
    targetId: created.id,
    details: {
      email: created.email,
      rolePanitia: rolePanitia.nama,
      linkedGuruId: input.guruId || null,
    },
  });

  return serializeUser(created);
}

export async function updatePanitiaUser(
  input: UpdatePanitiaUserValues,
  actorUserId: string
): Promise<PanitiaUserListItem> {
  const existing = await findUserRecordById(input.id);
  if (!existing) {
    throw new Error("Akun pengguna tidak ditemukan.");
  }

  if (existing.id === actorUserId && !input.isActive) {
    throw new Error("Anda tidak dapat menonaktifkan akun Anda sendiri.");
  }

  const normalizedEmail = input.email.toLowerCase().trim();
  if (normalizedEmail !== existing.email) {
    const conflict = await findUserRecordByEmail(normalizedEmail);
    if (conflict && conflict.id !== existing.id) {
      throw new Error(`Email "${normalizedEmail}" sudah dipakai akun lain.`);
    }
  }

  let nextRolePanitiaId: string | null | undefined = undefined;
  if (existing.role !== "SUPERADMIN") {
    if (!input.rolePanitiaId || input.rolePanitiaId.trim().length === 0) {
      throw new Error("Role panitia wajib dipilih untuk akun panitia.");
    }
    const rolePanitia = await findRoleById(input.rolePanitiaId);
    if (!rolePanitia || !rolePanitia.isActive) {
      throw new Error("Role panitia yang dipilih tidak aktif.");
    }
    nextRolePanitiaId = rolePanitia.id;
  }

  const passwordHash =
    input.newPassword && input.newPassword.trim().length >= 8
      ? await bcrypt.hash(input.newPassword.trim(), 12)
      : undefined;

  const updated = await updatePanitiaUserRecord(existing.id, {
    name: input.name.trim(),
    email: normalizedEmail,
    rolePanitiaId: nextRolePanitiaId,
    passwordHash,
    isActive: existing.role === "SUPERADMIN" ? true : input.isActive,
  });

  await insertPengaturanAuditLog({
    userId: actorUserId,
    action: "UPDATE_USER_PANITIA",
    targetType: "USER",
    targetId: updated.id,
    details: {
      email: updated.email,
      roleLabel:
        updated.role === "SUPERADMIN"
          ? "Superadmin"
          : updated.rolePanitia?.nama ?? "Panitia",
      passwordChanged: Boolean(passwordHash),
      isActive: updated.isActive,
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
    await deletePanitiaUserRecord(existing.id);
  } catch {
    throw new Error(
      "Akun tidak dapat dihapus karena sudah tercatat pada riwayat Audit Log. Nonaktifkan akun sebagai gantinya."
    );
  }

  await insertPengaturanAuditLog({
    userId: actorUserId,
    action: "DELETE_USER_PANITIA",
    targetType: "USER",
    targetId: existing.id,
    details: {
      name: existing.name,
      email: existing.email,
    },
  });
}
