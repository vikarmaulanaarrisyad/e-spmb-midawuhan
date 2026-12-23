import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import type { Role } from "@/generated/prisma/client";
import {
  findUserByEmailForAuth,
  findUserById,
} from "@/features/auth/repository";
import { loginSchema } from "@/features/auth/schema";
import { authConfig, isAdminRole } from "@/lib/auth.config";
import { env } from "@/lib/env";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  hasAnyPermission,
  hasPermission,
  type PermissionKey,
} from "@/lib/permissions";

export { ADMIN_ROLES, isAdminRole } from "@/lib/auth.config";

export interface AuthorizedAdminUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  rolePanitiaId: string | null;
  roleLabel: string;
  permissions: PermissionKey[];
}

export const { handlers, auth, signIn, signOut } = NextAuth(() => ({
  ...authConfig,
  secret: env.AUTH_SECRET,
  providers: [
    Credentials({
      name: "Kredensial Panitia",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(rawCredentials) {
        const parsed = loginSchema.safeParse(rawCredentials);
        if (!parsed.success) {
          return null;
        }

        const rateCheck = checkRateLimit({
          key: `auth-authorize:${parsed.data.email}`,
          limit: 12,
          windowMs: 5 * 60 * 1000,
        });
        if (!rateCheck.allowed) {
          return null;
        }

        const user = await findUserByEmailForAuth(parsed.data.email);
        if (!user || !user.isActive) {
          return null;
        }

        const passwordValid = await bcrypt.compare(
          parsed.data.password,
          user.passwordHash
        );

        if (!passwordValid) {
          return null;
        }

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          rolePanitiaId: user.rolePanitiaId,
          roleLabel: user.roleLabel,
          permissions: user.permissions,
        };
      },
    }),
  ],
}));

/**
 * Mengambil konteks pengguna admin terbaru dari database (status aktif & permission role dinamis).
 * Mengembalikan null jika belum login, akun dinonaktifkan, atau bukan role admin/panitia.
 */
export async function getAuthorizedAdminUser(
  requiredPermission?: PermissionKey
): Promise<AuthorizedAdminUser | null> {
  const session = await auth();
  if (!session?.user || !isAdminRole(session.user.role)) {
    return null;
  }

  const dbUser = await findUserById(session.user.id);
  if (!dbUser || !dbUser.isActive || !isAdminRole(dbUser.role)) {
    return null;
  }

  if (
    requiredPermission &&
    !hasPermission(dbUser.role, dbUser.permissions, requiredPermission)
  ) {
    return null;
  }

  return {
    id: dbUser.id,
    name: dbUser.name,
    email: dbUser.email,
    role: dbUser.role,
    rolePanitiaId: dbUser.rolePanitiaId,
    roleLabel: dbUser.roleLabel,
    permissions: dbUser.permissions,
  };
}

/**
 * Mengambil konteks pengguna admin terbaru jika memiliki SALAH SATU dari permission yang diminta.
 */
export async function getAuthorizedAdminUserAny(
  requiredPermissions: readonly PermissionKey[]
): Promise<AuthorizedAdminUser | null> {
  const adminUser = await getAuthorizedAdminUser();
  if (!adminUser) {
    return null;
  }
  if (
    !hasAnyPermission(
      adminUser.role,
      adminUser.permissions,
      requiredPermissions
    )
  ) {
    return null;
  }
  return adminUser;
}
