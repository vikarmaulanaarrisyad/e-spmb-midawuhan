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
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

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

export function PublicNavbar() {
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-xs print:hidden">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex min-w-0 items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs">
            <GraduationCap className="size-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-tight text-foreground">
              SPMB MI Dawuhan
            </p>
            <p className="truncate text-[11px] text-muted-foreground">
              MI Bustanul Huda Dawuhan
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
              <Link href={item.href} className="text-muted-foreground">
                {item.label}
              </Link>
            </Button>
          ))}

          <div className="mx-1.5 h-5 w-px bg-border" aria-hidden="true" />

          {PUBLIC_LINKS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;

            return (
              <Button
                key={item.href}
                variant={active ? "default" : "ghost"}
                size="sm"
                asChild
              >
                <Link href={item.href}>
                  <Icon className="size-4" />
                  <span>{item.label}</span>
                </Link>
              </Button>
            );
          })}

          <Button variant="outline" size="sm" asChild className="ml-1 bg-background">
            <Link href="/login">
              <LogIn className="size-4 text-primary" />
              <span>Portal Panitia</span>
            </Link>
          </Button>
        </nav>

        {/* Tablet/Mobile Quick Actions + Drawer */}
        <div className="flex items-center gap-2 lg:hidden">
          <Button
            size="sm"
            asChild
            className="hidden sm:inline-flex"
          >
            <Link href="/daftar">
              <FilePenLine className="size-4" />
              <span>Daftar</span>
            </Link>
          </Button>

          <Sheet open={open} onOpenChange={setOpen}>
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
            <SheetContent side="right" className="w-72">
              <SheetHeader>
                <SheetTitle>Menu SPMB</SheetTitle>
                <SheetDescription>MI Bustanul Huda Dawuhan</SheetDescription>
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
