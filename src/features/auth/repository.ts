import type { Role } from "@/generated/prisma/client";
import {
  DEFAULT_PANITIA_PERMISSIONS,
  PERMISSION_KEYS,
  normalizePermissionKeys,
  type PermissionKey,
} from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

export interface AuthUserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  rolePanitiaId: string | null;
  roleLabel: string;
  permissions: PermissionKey[];
  isActive: boolean;
}

export interface SafeUserRecord {
  id: string;
  name: string;
  email: string;
  role: Role;
  rolePanitiaId: string | null;
  roleLabel: string;
  permissions: PermissionKey[];
  isActive: boolean;
  createdAt: Date;
}

function resolveUserAccessFields(record: {
  role: Role;
  rolePanitiaId: string | null;
  rolePanitia: {
    id: string;
    nama: string;
    permissions: string[];
    isActive: boolean;
  } | null;
}): {
  rolePanitiaId: string | null;
  roleLabel: string;
  permissions: PermissionKey[];
} {
  if (record.role === "SUPERADMIN") {
    return {
      rolePanitiaId: record.rolePanitiaId,
      roleLabel: "Superadmin",
      permissions: [...PERMISSION_KEYS],
    };
  }

  if (record.rolePanitia) {
    if (!record.rolePanitia.isActive) {
      return {
        rolePanitiaId: record.rolePanitia.id,
        roleLabel: `${record.rolePanitia.nama} (Nonaktif)`,
        permissions: [],
      };
    }

    return {
      rolePanitiaId: record.rolePanitia.id,
      roleLabel: record.rolePanitia.nama,
      permissions: normalizePermissionKeys(record.rolePanitia.permissions),
    };
  }

  return {
    rolePanitiaId: null,
    roleLabel: "Panitia",
    permissions: [...DEFAULT_PANITIA_PERMISSIONS],
  };
}

/**
 * Query murni untuk mengambil data pengguna berdasarkan email saat proses autentikasi.
 */
export async function findUserByEmailForAuth(
  email: string
): Promise<AuthUserRecord | null> {
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase().trim() },
    select: {
      id: true,
      name: true,
      email: true,
      passwordHash: true,
      role: true,
      rolePanitiaId: true,
      isActive: true,
      rolePanitia: {
        select: {
          id: true,
          nama: true,
          permissions: true,
          isActive: true,
        },
      },
    },
  });

  if (!user) {
    return null;
  }

  const access = resolveUserAccessFields(user);

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    passwordHash: user.passwordHash,
    role: user.role,
    rolePanitiaId: access.rolePanitiaId,
    roleLabel: access.roleLabel,
    permissions: access.permissions,
    isActive: user.isActive,
  };
}

/**
 * Query murni untuk mengambil profil pengguna beserta hak akses role terbaru (tanpa passwordHash).
 */
export async function findUserById(
  id: string
): Promise<SafeUserRecord | null> {
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      rolePanitiaId: true,
      isActive: true,
      createdAt: true,
      rolePanitia: {
        select: {
          id: true,
          nama: true,
          permissions: true,
          isActive: true,
        },
      },
    },
  });

  if (!user) {
    return null;
  }

  const access = resolveUserAccessFields(user);

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    rolePanitiaId: access.rolePanitiaId,
    roleLabel: access.roleLabel,
    permissions: access.permissions,
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
}
