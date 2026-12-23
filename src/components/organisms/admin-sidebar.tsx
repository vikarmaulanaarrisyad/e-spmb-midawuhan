"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  Building2,
  CalendarRange,
  DoorOpen,
  FileCheck2,
  GraduationCap,
  History,
  IdCard,
  LayoutDashboard,
  LogOut,
  MailCheck,
  Menu,
  Settings,
  ShieldCheck,
  Shirt,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/generated/prisma/client";
import {
  hasAnyPermission,
  hasPermission,
  type PermissionKey,
} from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

export interface AdminNavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  allowedRoles?: readonly Role[];
  requiredPermission?: PermissionKey;
  requiredAnyPermissions?: readonly PermissionKey[];
}

export interface AdminSidebarUser {
  name?: string | null;
  email?: string | null;
  role: Role;
  roleLabel?: string;
  permissions?: readonly PermissionKey[];
}

export interface AdminSidebarProps {
  user: AdminSidebarUser;
  navItems?: readonly AdminNavItem[];
  onSignOut?: () => void;
  showMobileHeader?: boolean;
  className?: string;
}

export const DEFAULT_ADMIN_NAV_ITEMS: readonly AdminNavItem[] = [
  {
    title: "Dashboard",
    href: "/admin",
    icon: LayoutDashboard,
    requiredPermission: "DASHBOARD_VIEW",
  },
  {
    title: "Data Pendaftar",
    href: "/admin/pendaftar",
    icon: Users,
    requiredAnyPermissions: [
      "PENDAFTAR_READ",
      "PENDAFTAR_READ_ALL",
      "PENDAFTAR_WRITE",
      "VERIFIKASI_MANAGE",
    ],
  },
  {
    title: "Input Murid (EMIS)",
    href: "/admin/pendaftar/tambah",
    icon: UserPlus,
    requiredPermission: "PENDAFTAR_WRITE",
  },
  {
    title: "Verifikasi Berkas",
    href: "/admin/verifikasi",
    icon: FileCheck2,
    requiredPermission: "VERIFIKASI_MANAGE",
  },
  {
    title: "Murid Diterima",
    href: "/admin/diterima",
    icon: Award,
    requiredAnyPermissions: [
      "VERIFIKASI_MANAGE",
      "EXPORT_EXCEL",
      "PENDAFTAR_READ",
      "PENDAFTAR_READ_ALL",
    ],
  },
  {
    title: "Ceklis Perlengkapan",
    href: "/admin/perlengkapan",
    icon: Shirt,
    requiredAnyPermissions: [
      "VERIFIKASI_MANAGE",
      "EXPORT_EXCEL",
      "PENDAFTAR_READ",
      "PENDAFTAR_READ_ALL",
    ],
  },
  {
    title: "Ruang Tes Akademik",
    href: "/admin/ruang-tes",
    icon: DoorOpen,
    requiredAnyPermissions: [
      "VERIFIKASI_MANAGE",
      "EXPORT_EXCEL",
      "PENDAFTAR_READ",
      "PENDAFTAR_READ_ALL",
    ],
  },
  {
    title: "Penempatan Sekolah",
    href: "/admin/penempatan",
    icon: Building2,
    requiredAnyPermissions: [
      "VERIFIKASI_MANAGE",
      "EXPORT_EXCEL",
      "PENDAFTAR_READ",
      "PENDAFTAR_READ_ALL",
    ],
  },
  {
    title: "Gelombang & Kuota",
    href: "/admin/gelombang",
    icon: CalendarRange,
    requiredPermission: "GELOMBANG_MANAGE",
  },
  {
    title: "Sosialisasi TK/RA",
    href: "/admin/sosialisasi",
    icon: MailCheck,
    requiredPermission: "SOSIALISASI_MANAGE",
  },
  {
    title: "Master Data Guru",
    href: "/admin/guru",
    icon: IdCard,
    requiredPermission: "GURU_MANAGE",
  },
  {
    title: "Log Aktivitas",
    href: "/admin/audit-log",
    icon: History,
    requiredPermission: "AUDIT_LOG_VIEW",
  },
  {
    title: "Role & Akun Panitia",
    href: "/admin/pengaturan",
    icon: Settings,
    requiredPermission: "ROLE_USER_MANAGE",
  },
] as const;

function isNavItemActive(pathname: string, href: string): boolean {
  if (href === "/admin") {
    return pathname === "/admin";
  }
  if (href === "/admin/pendaftar") {
    return (
      pathname === "/admin/pendaftar" ||
      (pathname.startsWith("/admin/pendaftar/") &&
        !pathname.startsWith("/admin/pendaftar/tambah"))
    );
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

interface SidebarContentProps {
  user: AdminSidebarUser;
  navItems: readonly AdminNavItem[];
  onSignOut?: () => void;
  onNavigate?: () => void;
}

function SidebarContent({
  user,
  navItems,
  onSignOut,
  onNavigate,
}: SidebarContentProps) {
  const pathname = usePathname();

  const filteredItems = navItems.filter((item) => {
    if (item.allowedRoles && !item.allowedRoles.includes(user.role)) {
      return false;
    }
    if (
      item.requiredPermission &&
      !hasPermission(user.role, user.permissions, item.requiredPermission)
    ) {
      return false;
    }
    if (
      item.requiredAnyPermissions &&
      !hasAnyPermission(
        user.role,
        user.permissions,
        item.requiredAnyPermissions
      )
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      {/* Brand Header */}
      <div className="flex items-center gap-3 px-4 py-5">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground shadow-xs">
          <GraduationCap className="size-5" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold tracking-tight text-sidebar-foreground">
            SPMB Online
          </p>
          <p className="truncate text-xs text-muted-foreground">
            MI Bustanul Huda Dawuhan
          </p>
        </div>
      </div>

      <Separator className="bg-sidebar-border" />

      {/* Navigation Links */}
      <ScrollArea className="flex-1 px-3 py-4">
        <div className="mb-2 px-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
          Menu Panitia
        </div>
        <nav className="flex flex-col gap-1" aria-label="Navigasi Admin">
          {filteredItems.map((item) => {
            const Icon = item.icon;
            const active = isNavItemActive(pathname, item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-xs"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                )}
              >
                <Icon className="size-4 shrink-0" />
                <span className="truncate">{item.title}</span>
              </Link>
            );
          })}
        </nav>
      </ScrollArea>

      <Separator className="bg-sidebar-border" />

      {/* User & RBAC Info */}
      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-start gap-2.5 rounded-lg border border-sidebar-border bg-muted/40 p-3">
          <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <ShieldCheck className="size-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-foreground">
              {user.name || "Panitia SPMB"}
            </p>
            {user.email && (
              <p className="truncate text-xs text-muted-foreground">
                {user.email}
              </p>
            )}
            <Badge
              variant={user.role === "SUPERADMIN" ? "default" : "secondary"}
              className={cn(
                "mt-1.5",
                user.role === "SUPERADMIN" && "bg-accent text-accent-foreground"
              )}
            >
              {user.roleLabel || user.role}
            </Badge>
          </div>
        </div>

        {onSignOut && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onSignOut}
            className="w-full justify-start gap-2 text-muted-foreground hover:text-destructive"
          >
            <LogOut className="size-4" />
            <span>Keluar</span>
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * Tombol trigger drawer navigasi admin untuk layar mobile/tablet (< lg).
 */
export function AdminMobileMenuButton({
  user,
  navItems = DEFAULT_ADMIN_NAV_ITEMS,
  onSignOut,
}: {
  user: AdminSidebarUser;
  navItems?: readonly AdminNavItem[];
  onSignOut?: () => void;
}) {
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          aria-label="Buka menu navigasi"
        >
          <Menu className="size-4" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72 p-0">
        <SheetHeader className="sr-only">
          <SheetTitle>Menu Navigasi Admin</SheetTitle>
          <SheetDescription>
            Navigasi panel admin SPMB MI Bustanul Huda Dawuhan
          </SheetDescription>
        </SheetHeader>
        <SidebarContent
          user={user}
          navItems={navItems}
          onSignOut={onSignOut}
          onNavigate={() => setMobileOpen(false)}
        />
      </SheetContent>
    </Sheet>
  );
}

/**
 * Sidebar navigasi panel admin (desktop fixed + mobile drawer) dengan tema Madrasah Modern.
 */
export function AdminSidebar({
  user,
  navItems = DEFAULT_ADMIN_NAV_ITEMS,
  onSignOut,
  showMobileHeader = true,
  className,
}: AdminSidebarProps) {
  return (
    <>
      {showMobileHeader && (
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-card px-4 lg:hidden print:hidden">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <GraduationCap className="size-4" />
            </div>
            <span className="text-sm font-bold text-foreground">
              SPMB MI Dawuhan
            </span>
          </div>

          <AdminMobileMenuButton
            user={user}
            navItems={navItems}
            onSignOut={onSignOut}
          />
        </header>
      )}

      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-sidebar-border print:hidden",
          className
        )}
      >
        <SidebarContent
          user={user}
          navItems={navItems}
          onSignOut={onSignOut}
        />
      </aside>
    </>
  );
}
