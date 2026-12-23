import * as React from "react";
import Link from "next/link";
import { ChevronRight, Home } from "lucide-react";
import { cn } from "@/lib/utils";
import { Separator } from "@/components/ui/separator";

export interface AdminBreadcrumbItem {
  label: string;
  href?: string;
}

export interface AdminPageTemplateProps {
  title: string;
  description?: string;
  breadcrumbs?: AdminBreadcrumbItem[];
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

/**
 * Template wajib untuk seluruh halaman panel admin agar header, breadcrumb,
 * dan padding konsisten di seluruh modul.
 */
export function AdminPageTemplate({
  title,
  description,
  breadcrumbs = [],
  actions,
  children,
  className,
}: AdminPageTemplateProps) {
  return (
    <div
      className={cn(
        "flex w-full flex-col gap-6 p-4 sm:p-6 lg:p-8 print:p-0",
        className
      )}
    >
      <header className="flex flex-col gap-4 print:hidden">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"
        >
          <Link
            href="/admin"
            className="inline-flex items-center gap-1 transition-colors hover:text-primary"
          >
            <Home className="size-3.5" />
            <span>Dashboard</span>
          </Link>

          {breadcrumbs.map((crumb, index) => {
            const isLast = index === breadcrumbs.length - 1;

            return (
              <React.Fragment key={`${crumb.label}-${index}`}>
                <ChevronRight className="size-3.5 text-muted-foreground/60" />
                {crumb.href && !isLast ? (
                  <Link
                    href={crumb.href}
                    className="transition-colors hover:text-primary"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span
                    className={cn(
                      isLast && "font-medium text-foreground"
                    )}
                    aria-current={isLast ? "page" : undefined}
                  >
                    {crumb.label}
                  </span>
                )}
              </React.Fragment>
            );
          })}
        </nav>

        {/* Title & Actions */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {title}
            </h1>
            {description && (
              <p className="max-w-2xl text-sm text-muted-foreground">
                {description}
              </p>
            )}
          </div>

          {actions && (
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {actions}
            </div>
          )}
        </div>

        <Separator />
      </header>

      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
