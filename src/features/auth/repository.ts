import type { Role } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export interface AuthUserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
  isActive: boolean;
}

export interface SafeUserRecord {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAt: Date;
}

/**
 * Query murni untuk mengambil data pengguna berdasarkan email saat proses autentikasi.
 */
export async function findUserByEmailForAuth(
  email: string
): Promise<AuthUserRecord | null> {
  return prisma.user.findUnique({
    where: { email: email.toLowerCase().trim() },
    select: {
      id: true,
      name: true,
      email: true,
      passwordHash: true,
      role: true,
      isActive: true,
    },
  });
}

/**
 * Query murni untuk mengambil profil pengguna yang aman (tanpa passwordHash).
 */
export async function findUserById(
  id: string
): Promise<SafeUserRecord | null> {
  return prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      createdAt: true,
    },
  });
}
