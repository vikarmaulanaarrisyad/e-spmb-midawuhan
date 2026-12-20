import NextAuth, { type NextAuthRequest } from "next-auth";
import {
  NextResponse,
  type NextFetchEvent,
  type NextMiddleware,
  type NextRequest,
} from "next/server";
import { authConfig, isAdminRole } from "@/lib/auth.config";
import { env } from "@/lib/env";

const handleAuthProxy: (
  request: NextAuthRequest,
  event: NextFetchEvent
) => ReturnType<NextMiddleware> = (request) => {
  const { pathname, search } = request.nextUrl;
  const sessionUser = request.auth?.user;
  const isAuthenticatedAdmin = Boolean(
    sessionUser && isAdminRole(sessionUser.role)
  );

  if (pathname.startsWith("/admin")) {
    if (!isAuthenticatedAdmin) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }

    if (
      (pathname.startsWith("/admin/pengaturan") ||
        pathname.startsWith("/admin/audit-log")) &&
      sessionUser?.role !== "SUPERADMIN"
    ) {
      return NextResponse.redirect(new URL("/admin", request.url));
    }

    return NextResponse.next();
  }

  if (pathname === "/login" && isAuthenticatedAdmin) {
    return NextResponse.redirect(new URL("/admin", request.url));
  }

  return NextResponse.next();
};

let cachedAuthProxy: NextMiddleware | null = null;

function getAuthProxy(): NextMiddleware {
  if (!cachedAuthProxy) {
    const { auth } = NextAuth({
      ...authConfig,
      secret: env.AUTH_SECRET,
    });
    cachedAuthProxy = auth(handleAuthProxy);
  }
  return cachedAuthProxy;
}

/**
 * Next.js 16 Proxy (pengganti middleware.ts yang telah deprecated di Next.js 16)
 * untuk memproteksi seluruh route panel admin dan mengarahkan sesi belum login ke /login.
 */
export function proxy(request: NextRequest, event: NextFetchEvent) {
  return getAuthProxy()(request, event);
}

export const config = {
  matcher: ["/admin/:path*", "/login"],
};
