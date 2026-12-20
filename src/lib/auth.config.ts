import type { DefaultSession, NextAuthConfig } from "next-auth";
import type { Role } from "@/generated/prisma/client";
import {
  DEFAULT_PANITIA_PERMISSIONS,
  PERMISSION_KEYS,
  hasPermission,
  normalizePermissionKeys,
  type PermissionKey,
} from "@/lib/permissions";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: Role;
      rolePanitiaId: string | null;
      roleLabel: string;
      permissions: PermissionKey[];
    } & DefaultSession["user"];
  }

  interface User {
    id: string;
    role: Role;
    rolePanitiaId?: string | null;
    roleLabel?: string;
    permissions?: PermissionKey[];
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id: string;
    role: Role;
    rolePanitiaId?: string | null;
    roleLabel?: string;
    permissions?: PermissionKey[];
  }
}

export const ADMIN_ROLES: readonly Role[] = ["SUPERADMIN", "PANITIA"] as const;

export function isAdminRole(role: Role | undefined | null): role is Role {
  return role === "SUPERADMIN" || role === "PANITIA";
}

export function resolveFallbackRoleLabel(
  role: Role,
  roleLabel?: string | null
): string {
  if (role === "SUPERADMIN") {
    return "Superadmin";
  }
  if (roleLabel && roleLabel.trim().length > 0) {
    return roleLabel;
  }
  return "Panitia";
}

export function resolveFallbackPermissions(
  role: Role,
  permissions?: readonly string[] | null
): PermissionKey[] {
  if (role === "SUPERADMIN") {
    return [...PERMISSION_KEYS];
  }
  if (permissions && permissions.length > 0) {
    return normalizePermissionKeys(permissions);
  }
  return [...DEFAULT_PANITIA_PERMISSIONS];
}

export function canAccessAdminPath(
  user:
    | {
        role?: Role | null;
        permissions?: readonly string[] | null;
      }
    | undefined
    | null,
  pathname: string
): boolean {
  if (!user || !isAdminRole(user.role)) {
    return false;
  }
  if (user.role === "SUPERADMIN") {
    return true;
  }

  const perms = user.permissions ?? [];

  if (pathname === "/admin") {
    return true;
  }
  if (
    pathname.startsWith("/admin/pendaftar/tambah") ||
    /^\/admin\/pendaftar\/[^/]+\/edit(\/|$)/.test(pathname)
  ) {
    return hasPermission(user.role, perms, "PENDAFTAR_WRITE");
  }
  if (pathname.startsWith("/admin/pendaftar")) {
    return hasPermission(user.role, perms, "PENDAFTAR_READ");
  }
  if (pathname.startsWith("/admin/verifikasi")) {
    return hasPermission(user.role, perms, "VERIFIKASI_MANAGE");
  }
  if (pathname.startsWith("/admin/gelombang")) {
    return hasPermission(user.role, perms, "GELOMBANG_MANAGE");
  }
  if (pathname.startsWith("/admin/guru")) {
    return hasPermission(user.role, perms, "GURU_MANAGE");
  }
  if (pathname.startsWith("/admin/pengaturan")) {
    return hasPermission(user.role, perms, "ROLE_USER_MANAGE");
  }
  if (pathname.startsWith("/admin/audit-log")) {
    return hasPermission(user.role, perms, "AUDIT_LOG_VIEW");
  }

  return true;
}

/**
 * Konfigurasi dasar Auth.js v5 tanpa dependency Node-only (Prisma/bcryptjs)
 * sehingga aman dipakai di lapisan Proxy/Edge untuk proteksi route.
 */
export const authConfig = {
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 12, // 12 jam sesi panitia
  },
  pages: {
    signIn: "/login",
  },
  providers: [],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.rolePanitiaId = user.rolePanitiaId ?? null;
        token.roleLabel = resolveFallbackRoleLabel(user.role, user.roleLabel);
        token.permissions = resolveFallbackPermissions(
          user.role,
          user.permissions
        );
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.role = token.role;
        session.user.rolePanitiaId = token.rolePanitiaId ?? null;
        session.user.roleLabel = resolveFallbackRoleLabel(
          token.role,
          token.roleLabel
        );
        session.user.permissions = resolveFallbackPermissions(
          token.role,
          token.permissions
        );
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
