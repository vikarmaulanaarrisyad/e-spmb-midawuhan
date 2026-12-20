import type { DefaultSession, NextAuthConfig } from "next-auth";
import type { Role } from "@/generated/prisma/client";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: Role;
    } & DefaultSession["user"];
  }

  interface User {
    id: string;
    role: Role;
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    id: string;
    role: Role;
  }
}

export const ADMIN_ROLES: readonly Role[] = ["SUPERADMIN", "PANITIA"] as const;

export function isAdminRole(role: Role | undefined | null): role is Role {
  return role === "SUPERADMIN" || role === "PANITIA";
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
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.role = token.role;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
