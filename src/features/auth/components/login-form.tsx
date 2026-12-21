"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertCircle,
  Eye,
  EyeOff,
  Info,
  Loader2,
  Lock,
  LogIn,
  Mail,
} from "lucide-react";
import { loginAction } from "@/features/auth/actions";
import { loginSchema, type LoginInput } from "@/features/auth/schema";
import { swalClose, swalError, swalLoading, swalToast } from "@/lib/swal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface LoginFormProps {
  callbackUrl?: string;
  authError?: string;
}

function mapAuthErrorMessage(authError?: string): string | null {
  if (!authError) {
    return null;
  }
  if (authError === "inactive") {
    return "Sesi berakhir atau akun Anda tidak aktif. Silakan masuk kembali.";
  }
  if (authError === "CredentialsSignin") {
    return "Email atau kata sandi salah, atau akun tidak aktif.";
  }
  return "Sesi autentikasi tidak valid. Silakan masuk kembali.";
}

/**
 * Form login Panitia & Superadmin menggunakan react-hook-form + Zod terpusat.
 */
export function LoginForm({ callbackUrl, authError }: LoginFormProps) {
  const router = useRouter();
  const [showPassword, setShowPassword] = React.useState(false);
  const [isRedirecting, setIsRedirecting] = React.useState(false);
  const [serverError, setServerError] = React.useState<string | null>(() =>
    mapAuthErrorMessage(authError)
  );

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const isBusy = isSubmitting || isRedirecting;

  const onSubmit = async (values: LoginInput) => {
    setServerError(null);
    swalLoading(
      "Memverifikasi Akun...",
      "Sedang memeriksa kredensial dan hak akses panitia."
    );
    try {
      const result = await loginAction(values, callbackUrl);
      swalClose();

      if (!result.success) {
        const message = result.error ?? "Gagal masuk ke sistem.";
        setServerError(message);
        await swalError("Gagal Masuk ke Sistem", message);
        return;
      }

      setIsRedirecting(true);
      swalToast("success", "Berhasil masuk ke Panel Panitia SPMB");
      router.push(result.data?.redirectTo ?? "/admin");
      router.refresh();
    } catch {
      swalClose();
      const fallback = "Terjadi kendala saat menghubungi server login.";
      setServerError(fallback);
      await swalError("Kendala Koneksi", fallback);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
      {callbackUrl && callbackUrl !== "/admin" && !serverError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-primary/25 bg-primary/5 p-3 text-xs text-foreground">
          <Info className="mt-0.5 size-4 shrink-0 text-primary" />
          <span>
            Silakan masuk terlebih dahulu untuk mengakses halaman yang Anda
            tuju.
          </span>
        </div>
      )}

      {serverError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/10 p-3.5 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{serverError}</span>
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="email" className="text-sm font-medium text-foreground">
          Email Panitia
        </Label>
        <div className="relative">
          <Mail className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="admin@mibustanulhuda.sch.id"
            aria-invalid={Boolean(errors.email)}
            className="h-11 rounded-xl bg-background pl-10 text-sm transition-shadow"
            {...register("email")}
          />
        </div>
        {errors.email && (
          <p className="text-xs text-destructive">{errors.email.message}</p>
        )}
      </div>

      <div className="space-y-2">
        <Label
          htmlFor="password"
          className="text-sm font-medium text-foreground"
        >
          Kata Sandi
        </Label>
        <div className="relative">
          <Lock className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Masukkan kata sandi"
            aria-invalid={Boolean(errors.password)}
            className="h-11 rounded-xl bg-background pr-11 pl-10 text-sm transition-shadow"
            {...register("password")}
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={
              showPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"
            }
            className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {showPassword ? (
              <EyeOff className="size-4" />
            ) : (
              <Eye className="size-4" />
            )}
          </button>
        </div>
        {errors.password && (
          <p className="text-xs text-destructive">{errors.password.message}</p>
        )}
      </div>

      <Button
        type="submit"
        size="lg"
        disabled={isBusy}
        className="h-11 w-full gap-2 rounded-xl text-sm font-semibold shadow-sm"
      >
        {isBusy ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            <span>Memverifikasi Kredensial...</span>
          </>
        ) : (
          <>
            <LogIn className="size-4" />
            <span>Masuk ke Panel Panitia</span>
          </>
        )}
      </Button>

      <p className="pt-1 text-center text-[11px] leading-relaxed text-muted-foreground">
        Sesi login dilindungi enkripsi JWT dan aktivitas pengelolaan tercatat di
        Audit Log sistem.
      </p>
    </form>
  );
}
