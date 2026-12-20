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

    // Otorisasi menu/role berbasis DB terbaru ditegakkan oleh AdminProtectedShell,
    // Server Components, dan Server Actions melalui getAuthorizedAdminUser()
    // agar perubahan role/status aktif langsung berlaku tanpa menunggu JWT kedaluwarsa.
    return NextResponse.next();
  }

  // Jangan memaksa redirect /login -> /admin hanya dari JWT agar akun yang baru
  // dinonaktifkan/dihapus tetap bisa membuka halaman login tanpa redirect loop.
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
 * Next.js 16 Proxy untuk memproteksi route panel admin agar sesi belum login diarahkan ke /login.
 */
export function proxy(request: NextRequest, event: NextFetchEvent) {
  return getAuthProxy()(request, event);
}

export const config = {
  matcher: ["/admin/:path*", "/login"],
};
