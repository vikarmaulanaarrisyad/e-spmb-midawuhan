"use server";

import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { getAuthorizedAdminUser, signIn, signOut } from "@/lib/auth";
import { checkRateLimit, getRequestClientIp } from "@/lib/rate-limit";
import {
  findUserPasswordHashById,
  updateOwnPasswordWithAudit,
} from "@/features/auth/repository";
import {
  changeOwnPasswordSchema,
  loginSchema,
  type ChangeOwnPasswordInput,
  type LoginInput,
} from "@/features/auth/schema";

export interface ActionResponse<T = undefined> {
  success: boolean;
  data?: T;
  error?: string;
}

function sanitizeCallbackUrl(callbackUrl?: string | null): string {
  if (
    !callbackUrl ||
    !callbackUrl.startsWith("/") ||
    callbackUrl.startsWith("//") ||
    callbackUrl.includes("\\") ||
    callbackUrl === "/login" ||
    callbackUrl.startsWith("/login?")
  ) {
    return "/admin";
  }
  return callbackUrl;
}

/**
 * Server Action untuk login Admin/Panitia menggunakan Credentials Provider.
 */
export async function loginAction(
  input: LoginInput,
  callbackUrl?: string | null
): Promise<ActionResponse<{ redirectTo: string }>> {
  const clientIp = await getRequestClientIp();
  const limitRes = checkRateLimit({
    key: `login:${clientIp}`,
    limit: 12,
    windowMs: 5 * 60 * 1000,
  });
  if (!limitRes.allowed) {
    return {
      success: false,
      error: `Terlalu banyak percobaan login. Silakan tunggu ${limitRes.retryAfterSeconds} detik.`,
    };
  }

  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Data login tidak valid.";
    return {
      success: false,
      error: firstIssue,
    };
  }

  const redirectTo = sanitizeCallbackUrl(callbackUrl);

  try {
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirect: false,
      redirectTo,
    });

    return {
      success: true,
      data: { redirectTo },
    };
  } catch (error: unknown) {
    if (error instanceof AuthError) {
      if (error.type === "CredentialsSignin" || error.type === "CallbackRouteError") {
        return {
          success: false,
          error: "Email atau kata sandi salah, atau akun tidak aktif.",
        };
      }
      return {
        success: false,
        error: "Terjadi kesalahan saat proses autentikasi.",
      };
    }

    console.error("[loginAction] Unexpected error:", error);
    return {
      success: false,
      error: "Terjadi gangguan pada server. Silakan coba lagi.",
    };
  }
}

/**
 * Server Action untuk mengganti kata sandi akun sendiri (Guru/Panitia/Superadmin).
 */
export async function changeOwnPasswordAction(
  rawInput: ChangeOwnPasswordInput
): Promise<ActionResponse> {
  const adminUser = await getAuthorizedAdminUser();
  if (!adminUser) {
    return {
      success: false,
      error: "Sesi login tidak valid. Silakan masuk ulang.",
    };
  }

  const parsed = changeOwnPasswordSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ?? "Data perubahan kata sandi tidak valid.",
    };
  }

  try {
    const userRecord = await findUserPasswordHashById(adminUser.id);
    if (!userRecord) {
      return {
        success: false,
        error: "Akun pengguna tidak ditemukan.",
      };
    }

    const isCurrentValid = await bcrypt.compare(
      parsed.data.currentPassword,
      userRecord.passwordHash
    );
    if (!isCurrentValid) {
      return {
        success: false,
        error: "Kata sandi saat ini tidak sesuai.",
      };
    }

    const newHash = await bcrypt.hash(parsed.data.newPassword, 12);
    await updateOwnPasswordWithAudit(adminUser.id, newHash);

    return { success: true };
  } catch (error: unknown) {
    console.error("[changeOwnPasswordAction] Error:", error);
    return {
      success: false,
      error: "Gagal mengubah kata sandi. Silakan coba lagi.",
    };
  }
}

/**
 * Server Action untuk logout Admin/Panitia dan mengarahkan kembali ke halaman login.
 */
export async function logoutAction(): Promise<void> {
  await signOut({ redirectTo: "/login" });
}
