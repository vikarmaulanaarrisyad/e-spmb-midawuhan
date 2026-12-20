"use server";

import { AuthError } from "next-auth";
import { signIn, signOut } from "@/lib/auth";
import { loginSchema, type LoginInput } from "@/features/auth/schema";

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
 * Server Action untuk logout Admin/Panitia dan mengarahkan kembali ke halaman login.
 */
export async function logoutAction(): Promise<void> {
  await signOut({ redirectTo: "/login" });
}
