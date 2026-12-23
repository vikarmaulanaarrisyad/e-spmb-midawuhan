"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ChevronDown,
  ExternalLink,
  GraduationCap,
  KeyRound,
  Loader2,
  LogOut,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { changeOwnPasswordAction } from "@/features/auth/actions";
import {
  AdminMobileMenuButton,
  type AdminSidebarUser,
} from "@/components/organisms/admin-sidebar";
import { IslamicRunningText } from "@/components/molecules/islamic-running-text";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  canReadPendaftarTable,
  hasAnyPermission,
  hasPermission,
} from "@/lib/permissions";
import { swalSuccess } from "@/lib/swal";
import { cn } from "@/lib/utils";

export interface AdminHeaderProps {
  user: AdminSidebarUser;
  onSignOut?: () => void;
}

/**
 * Header atas terpadu panel admin (mobile & desktop) dengan akses cepat portal publik dan menu akun RBAC.
 */
export function AdminHeader({ user, onSignOut }: AdminHeaderProps) {
  const [passwordDialogOpen, setPasswordDialogOpen] = React.useState(false);
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [passwordError, setPasswordError] = React.useState<string | null>(null);
  const [isUpdatingPassword, setIsUpdatingPassword] = React.useState(false);

  const handlePasswordSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    setPasswordError(null);
    setIsUpdatingPassword(true);
    try {
      const res = await changeOwnPasswordAction({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      if (!res.success) {
        setPasswordError(res.error ?? "Gagal mengubah kata sandi.");
        return;
      }

      setPasswordDialogOpen(false);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      await swalSuccess(
        "Kata Sandi Diperbarui!",
        "Kata sandi akun Anda berhasil diubah."
      );
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const canReadPendaftar = canReadPendaftarTable(user.role, user.permissions);
  const canWritePendaftar = hasPermission(
    user.role,
    user.permissions,
    "PENDAFTAR_WRITE"
  );
  const canVerify = hasPermission(
    user.role,
    user.permissions,
    "VERIFIKASI_MANAGE"
  );
  const canManageGuru = hasPermission(
    user.role,
    user.permissions,
    "GURU_MANAGE"
  );
  const canManageRoles = hasPermission(
    user.role,
    user.permissions,
    "ROLE_USER_MANAGE"
  );
  const canSosialisasi = hasPermission(
    user.role,
    user.permissions,
    "SOSIALISASI_MANAGE"
  );

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-card/95 backdrop-blur-xs print:hidden">
      <div className="flex h-14 w-full items-center justify-between gap-3 px-4 sm:h-16 sm:px-6 lg:px-8">
        {/* Kiri: Trigger Menu Mobile + Identitas Portal */}
        <div className="flex min-w-0 items-center gap-3">
          <div className="lg:hidden">
            <AdminMobileMenuButton user={user} onSignOut={onSignOut} />
          </div>

          <Link
            href="/admin"
            className="flex items-center gap-2 lg:hidden"
          >
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <GraduationCap className="size-4" />
            </div>
            <span className="truncate text-sm font-bold text-foreground">
              SPMB MI Dawuhan
            </span>
          </Link>

          <div className="hidden min-w-0 shrink-0 items-center gap-2.5 lg:flex">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <ShieldCheck className="size-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">
                Panel Administrasi SPMB
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                MI Bustanul Huda Dawuhan
              </p>
            </div>
          </div>
        </div>

        {/* Tengah: Running Text Mutiara Hikmah Islami (Desktop) */}
        <div className="hidden min-w-0 flex-1 px-2 lg:block">
          <IslamicRunningText variant="pill" />
        </div>

        {/* Kanan: Shortcut Portal Publik & Menu Pengguna */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <Button
            variant="outline"
            size="sm"
            asChild
            className="hidden bg-background sm:inline-flex"
          >
            <Link href="/" target="_blank" rel="noopener noreferrer">
              <span>Lihat Portal Publik</span>
              <ExternalLink className="size-3.5 text-primary" />
            </Link>
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 gap-2 bg-background pr-2 pl-2.5"
              >
                <span className="flex size-6 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <UserCheck className="size-3.5" />
                </span>
                <span className="hidden max-w-[140px] truncate text-xs font-semibold text-foreground md:inline">
                  {user.name || "Panitia"}
                </span>
                <Badge
                  variant={user.role === "SUPERADMIN" ? "default" : "secondary"}
                  className={cn(
                    "max-w-[95px] truncate px-1.5 py-0 text-[10px] sm:max-w-none",
                    user.role === "SUPERADMIN" &&
                      "bg-accent text-accent-foreground"
                  )}
                >
                  {user.roleLabel || user.role}
                </Badge>
                <ChevronDown className="size-3.5 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="space-y-0.5 font-normal">
                <p className="truncate text-sm font-semibold text-foreground">
                  {user.name || "Panitia SPMB"}
                </p>
                {user.email && (
                  <p className="truncate text-xs text-muted-foreground">
                    {user.email}
                  </p>
                )}
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/admin">Dashboard Panitia</Link>
              </DropdownMenuItem>
              {canReadPendaftar && (
                <DropdownMenuItem asChild>
                  <Link href="/admin/pendaftar">Data Pendaftar</Link>
                </DropdownMenuItem>
              )}
              {canWritePendaftar && (
                <DropdownMenuItem asChild>
                  <Link href="/admin/pendaftar/tambah">Input Murid (EMIS)</Link>
                </DropdownMenuItem>
              )}
              {canVerify && (
                <DropdownMenuItem asChild>
                  <Link href="/admin/verifikasi">Verifikasi Berkas</Link>
                </DropdownMenuItem>
              )}
              {hasAnyPermission(user.role, user.permissions, [
                "VERIFIKASI_MANAGE",
                "EXPORT_EXCEL",
                "PENDAFTAR_READ",
                "PENDAFTAR_READ_ALL",
              ]) && (
                <>
                  <DropdownMenuItem asChild>
                    <Link href="/admin/diterima">Murid Diterima</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/admin/perlengkapan">Ceklis Perlengkapan</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/admin/ruang-tes">Ruang Tes Akademik</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href="/admin/penempatan">Penempatan Sekolah</Link>
                  </DropdownMenuItem>
                </>
              )}
              {canSosialisasi && (
                <DropdownMenuItem asChild>
                  <Link href="/admin/sosialisasi">Sosialisasi TK/RA</Link>
                </DropdownMenuItem>
              )}
              {canManageGuru && (
                <DropdownMenuItem asChild>
                  <Link href="/admin/guru">Master Data Guru</Link>
                </DropdownMenuItem>
              )}
              {canManageRoles && (
                <DropdownMenuItem asChild>
                  <Link href="/admin/pengaturan">Role &amp; Akun Panitia</Link>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem asChild className="sm:hidden">
                <Link href="/" target="_blank" rel="noopener noreferrer">
                  Lihat Portal Publik
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => {
                  setPasswordError(null);
                  setPasswordDialogOpen(true);
                }}
              >
                <KeyRound className="size-4 text-primary" />
                <span>Ubah Kata Sandi</span>
              </DropdownMenuItem>
              {onSignOut && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={onSignOut}
                  >
                    <LogOut className="size-4" />
                    <span>Keluar</span>
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Bar Running Text Islami untuk Mobile & Tablet */}
      <div className="lg:hidden">
        <IslamicRunningText variant="bar" />
      </div>

      {/* Dialog Ubah Kata Sandi Mandiri */}
      <Dialog open={passwordDialogOpen} onOpenChange={setPasswordDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Ubah Kata Sandi Akun</DialogTitle>
            <DialogDescription>
              Perbarui kata sandi login Anda sendiri ({user.email || user.name}).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            {passwordError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{passwordError}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="own-current-pass">Kata Sandi Saat Ini *</Label>
              <Input
                id="own-current-pass"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="own-new-pass">
                Kata Sandi Baru (Min. 8 Karakter) *
              </Label>
              <Input
                id="own-new-pass"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="own-confirm-pass">
                Konfirmasi Kata Sandi Baru *
              </Label>
              <Input
                id="own-confirm-pass"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setPasswordDialogOpen(false)}
                disabled={isUpdatingPassword}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isUpdatingPassword}>
                {isUpdatingPassword && (
                  <Loader2 className="size-4 animate-spin" />
                )}
                <span>Simpan Kata Sandi</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </header>
  );
}
