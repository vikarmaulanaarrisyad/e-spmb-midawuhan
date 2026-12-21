import Link from "next/link";
import { ShieldCheck } from "lucide-react";

/**
 * Footer seragam panel admin untuk identitas madrasah, tautan cepat, dan status akses RBAC.
 */
export function AdminFooter() {
  return (
    <footer className="mt-auto border-t border-border bg-card/80 print:hidden">
      <div className="flex w-full flex-col gap-3 px-4 py-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-semibold text-foreground">
            SPMB MI Bustanul Huda Dawuhan
          </span>
          <span aria-hidden="true">•</span>
          <span>© 2026 Sistem Penerimaan Murid Baru</span>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <Link
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="transition-colors hover:text-primary"
          >
            Beranda Publik
          </Link>
          <Link
            href="/daftar"
            target="_blank"
            rel="noopener noreferrer"
            className="transition-colors hover:text-primary"
          >
            Form Pendaftaran
          </Link>
          <Link
            href="/cek-status"
            target="_blank"
            rel="noopener noreferrer"
            className="transition-colors hover:text-primary"
          >
            Cek Status
          </Link>
          <span className="inline-flex items-center gap-1 font-medium text-primary">
            <ShieldCheck className="size-3.5" />
            <span>RBAC Terproteksi</span>
          </span>
        </div>
      </div>
    </footer>
  );
}
