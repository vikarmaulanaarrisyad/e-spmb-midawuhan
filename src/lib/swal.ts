import Swal, { type SweetAlertIcon } from "sweetalert2";

const BASE_CUSTOM_CLASS = {
  container: "swal2-madrasah-container",
  popup:
    "rounded-2xl border border-border bg-card text-card-foreground shadow-xl p-6 sm:max-w-md",
  title: "text-lg font-bold tracking-tight text-foreground pt-1",
  htmlContainer: "text-xs sm:text-sm text-muted-foreground leading-relaxed",
  actions: "mt-5 flex w-full flex-wrap items-center justify-center gap-2.5",
  confirmButton:
    "inline-flex h-9 items-center justify-center rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
  cancelButton:
    "inline-flex h-9 items-center justify-center rounded-lg border border-border bg-background px-4 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
  loader: "swal2-madrasah-loader",
} as const;

const DESTRUCTIVE_CUSTOM_CLASS = {
  ...BASE_CUSTOM_CLASS,
  confirmButton:
    "inline-flex h-9 items-center justify-center rounded-lg bg-destructive px-4 text-xs font-semibold text-destructive-foreground shadow-xs transition-colors hover:bg-destructive/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
} as const;

const WARNING_CUSTOM_CLASS = {
  ...BASE_CUSTOM_CLASS,
  confirmButton:
    "inline-flex h-9 items-center justify-center rounded-lg bg-accent px-4 text-xs font-semibold text-accent-foreground shadow-xs transition-colors hover:bg-accent/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
} as const;

/**
 * Menampilkan modal loading animasi halus dengan tema Madrasah Modern.
 */
export function swalLoading(
  title = "Memproses Permintaan...",
  text = "Mohon tunggu sebentar, sistem sedang memproses data Anda."
): void {
  void Swal.fire({
    title,
    text,
    allowOutsideClick: false,
    allowEscapeKey: false,
    showConfirmButton: false,
    showCancelButton: false,
    buttonsStyling: false,
    returnFocus: false,
    customClass: BASE_CUSTOM_CLASS,
    didOpen: () => {
      Swal.showLoading();
    },
  });
}

/**
 * Menutup SweetAlert yang sedang aktif secara aman.
 */
export function swalClose(): void {
  if (Swal.isVisible()) {
    Swal.close();
  }
}

/**
 * Menampilkan alert sukses bertema Emerald Madrasah.
 */
export async function swalSuccess(
  title: string,
  text?: string,
  options?: { confirmText?: string; timer?: number }
): Promise<void> {
  await Swal.fire({
    icon: "success",
    title,
    text,
    timer: options?.timer,
    timerProgressBar: Boolean(options?.timer),
    confirmButtonText: options?.confirmText ?? "Baik, Mengerti",
    buttonsStyling: false,
    returnFocus: false,
    customClass: BASE_CUSTOM_CLASS,
  });
}

/**
 * Menampilkan alert error yang jelas dan ramah pengguna.
 */
export async function swalError(
  title = "Terjadi Kesalahan",
  text = "Permintaan tidak dapat diproses. Silakan coba kembali."
): Promise<void> {
  await Swal.fire({
    icon: "error",
    title,
    text,
    confirmButtonText: "Tutup",
    buttonsStyling: false,
    returnFocus: false,
    customClass: DESTRUCTIVE_CUSTOM_CLASS,
  });
}

/**
 * Menampilkan alert peringatan bertema Amber/Gold Madrasah.
 */
export async function swalWarning(title: string, text?: string): Promise<void> {
  await Swal.fire({
    icon: "warning",
    title,
    text,
    confirmButtonText: "Mengerti",
    buttonsStyling: false,
    returnFocus: false,
    customClass: WARNING_CUSTOM_CLASS,
  });
}

/**
 * Menampilkan toast ringkas non-blocking di pojok kanan atas.
 */
export function swalToast(
  icon: SweetAlertIcon,
  title: string,
  timer = 2800
): void {
  void Swal.fire({
    toast: true,
    position: "top-end",
    icon,
    title,
    showConfirmButton: false,
    timer,
    timerProgressBar: true,
    customClass: {
      container: "swal2-madrasah-container",
      popup:
        "rounded-xl border border-border bg-card text-foreground shadow-lg px-4 py-3",
      title: "text-xs font-semibold text-foreground",
    },
  });
}

/**
 * Dialog konfirmasi SweetAlert2 modern dengan dukungan varian destructive/warning/primary.
 */
export async function swalConfirm(options: {
  title: string;
  text: string;
  confirmText?: string;
  cancelText?: string;
  variant?: "primary" | "destructive" | "warning";
}): Promise<boolean> {
  const variant = options.variant ?? "primary";
  const customClass =
    variant === "destructive"
      ? DESTRUCTIVE_CUSTOM_CLASS
      : variant === "warning"
        ? WARNING_CUSTOM_CLASS
        : BASE_CUSTOM_CLASS;

  const result = await Swal.fire({
    icon: variant === "destructive" ? "warning" : "question",
    title: options.title,
    text: options.text,
    showCancelButton: true,
    reverseButtons: true,
    confirmButtonText: options.confirmText ?? "Ya, Lanjutkan",
    cancelButtonText: options.cancelText ?? "Batal",
    buttonsStyling: false,
    returnFocus: false,
    customClass,
  });

  return result.isConfirmed;
}
