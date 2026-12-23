"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardCheck,
  FilePenLine,
  GraduationCap,
  LogIn,
  Menu,
  Sparkles,
} from "lucide-react";
import { IslamicRunningText } from "@/components/molecules/islamic-running-text";
import {
  DEFAULT_MADRASAH_SETTINGS,
  type MadrasahSettingsData,
} from "@/features/pengaturan/schema";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const SECTION_LINKS = [
  { href: "/#keunggulan", label: "Keunggulan" },
  { href: "/#alur", label: "Alur Daftar" },
  { href: "/#persyaratan", label: "Syarat & FAQ" },
] as const;

const PUBLIC_LINKS = [
  {
    href: "/daftar",
    label: "Daftar Sekarang",
    icon: FilePenLine,
  },
  {
    href: "/cek-status",
    label: "Cek Status",
    icon: ClipboardCheck,
  },
] as const;

export interface PublicNavbarProps {
  settings?: MadrasahSettingsData;
}

/**
 * Navbar portal publik dengan top-bar hikmah Islami, frosted glass header,
 * navigasi responsif, dan akses cepat ke pendaftaran & panel panitia.
 */
export function PublicNavbar({
  settings = DEFAULT_MADRASAH_SETTINGS,
}: PublicNavbarProps) {
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-border/80 bg-card/85 backdrop-blur-md print:hidden">
      {/* Top Bar Nuansa Madrasah Modern */}
      <div className="border-b border-primary/15 bg-gradient-to-r from-primary/10 via-primary/5 to-accent/10">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-1.5 sm:px-6 lg:px-8">
          <div className="flex shrink-0 items-center gap-2 text-xs">
            <span
              lang="ar"
              dir="rtl"
              className="font-arabic text-sm font-bold text-primary"
            >
              بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
            </span>
            <span className="hidden text-muted-foreground sm:inline">•</span>
            <span className="hidden items-center gap-1 font-medium text-muted-foreground sm:inline-flex">
              <Sparkles className="size-3 text-accent" />
              Portal Resmi SPMB TA {settings.tahunAjaranAktif}
            </span>
          </div>

          <div className="hidden min-w-0 flex-1 pl-4 md:block">
            <IslamicRunningText
              variant="bar"
              className="h-6 border-0 bg-transparent px-0"
            />
          </div>
        </div>
      </div>

      {/* Main Navigation Row */}
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="group flex min-w-0 items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary/85 text-primary-foreground shadow-sm ring-2 ring-accent/25 transition-transform duration-200 group-hover:scale-105">
            <GraduationCap className="size-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-tight text-foreground">
              SPMB {settings.namaMadrasah}
            </p>
            <p className="truncate text-[11px] font-medium text-muted-foreground">
              TA {settings.tahunAjaranAktif} • NPSN {settings.npsn}
            </p>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav
          aria-label="Navigasi Publik"
          className="hidden items-center gap-1.5 lg:flex"
        >
          {SECTION_LINKS.map((item) => (
            <Button key={item.href} variant="ghost" size="sm" asChild>
              <Link
                href={item.href}
                className="text-muted-foreground hover:text-foreground"
              >
                {item.label}
              </Link>
            </Button>
          ))}

          <div className="mx-2 h-5 w-px bg-border" aria-hidden="true" />

          {PUBLIC_LINKS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;

            return (
              <Button
                key={item.href}
                variant={active ? "default" : "ghost"}
                size="sm"
                asChild
                className={cn(active && "shadow-xs")}
              >
                <Link href={item.href}>
                  <Icon className="size-4" />
                  <span>{item.label}</span>
                </Link>
              </Button>
            );
          })}

          <Button
            variant="outline"
            size="sm"
            asChild
            className="ml-1.5 border-primary/25 bg-background/90 hover:border-primary/50 hover:bg-primary/5"
          >
            <Link href="/login">
              <LogIn className="size-4 text-primary" />
              <span>Portal Panitia</span>
            </Link>
          </Button>
        </nav>

        {/* Tablet/Mobile Quick Actions + Drawer */}
        <div className="flex items-center gap-2 lg:hidden">
          <Button size="sm" asChild className="hidden shadow-xs sm:inline-flex">
            <Link href="/daftar">
              <FilePenLine className="size-4" />
              <span>Daftar Sekarang</span>
            </Link>
          </Button>

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label="Buka menu navigasi"
                className="bg-background"
              >
                <Menu className="size-4" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72">
              <SheetHeader>
                <SheetTitle>Menu SPMB</SheetTitle>
                <SheetDescription>{settings.namaMadrasah}</SheetDescription>
              </SheetHeader>

              <div className="mt-4 flex flex-col gap-1.5 px-4">
                {PUBLIC_LINKS.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  return (
                    <Button
                      key={item.href}
                      variant={active ? "default" : "ghost"}
                      className={cn("justify-start gap-2")}
                      asChild
                      onClick={() => setOpen(false)}
                    >
                      <Link href={item.href}>
                        <Icon className="size-4" />
                        <span>{item.label}</span>
                      </Link>
                    </Button>
                  );
                })}

                <div className="my-2 h-px bg-border" />

                {SECTION_LINKS.map((item) => (
                  <Button
                    key={item.href}
                    variant="ghost"
                    className="justify-start text-muted-foreground"
                    asChild
                    onClick={() => setOpen(false)}
                  >
                    <Link href={item.href}>{item.label}</Link>
                  </Button>
                ))}

                <div className="my-2 h-px bg-border" />

                <Button
                  variant="outline"
                  className="justify-start gap-2"
                  asChild
                  onClick={() => setOpen(false)}
                >
                  <Link href="/login">
                    <LogIn className="size-4 text-primary" />
                    <span>Portal Panitia</span>
                  </Link>
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
