import * as React from "react";
import { redirect } from "next/navigation";
import { DashboardOverview } from "@/features/verifikasi/components/dashboard-overview";
import { getDashboardStats } from "@/features/verifikasi/service";
import { getAuthorizedAdminUser } from "@/lib/auth";
import {
  canReadPendaftarTable,
  canViewAllPendaftar,
  hasPermission,
} from "@/lib/permissions";
import { AdminPageTemplate } from "@/components/templates/admin-page-template";

async function DashboardContent() {
  const adminUser = await getAuthorizedAdminUser();
  if (!adminUser) {
    redirect("/login");
  }

  const canViewDashboard = hasPermission(
    adminUser.role,
    adminUser.permissions,
    "DASHBOARD_VIEW"
  );
  const canViewAll = canViewAllPendaftar(
    adminUser.role,
    adminUser.permissions
  );

  const stats = canViewDashboard
    ? await getDashboardStats(canViewAll ? undefined : adminUser.id)
    : null;

  return (
    <DashboardOverview
      stats={stats}
      userName={adminUser.name}
      roleLabel={adminUser.roleLabel}
      canViewAll={canViewAll}
      permissions={{
        canGelombang: hasPermission(
          adminUser.role,
          adminUser.permissions,
          "GELOMBANG_MANAGE"
        ),
        canReadPendaftar: canReadPendaftarTable(
          adminUser.role,
          adminUser.permissions
        ),
        canWritePendaftar: hasPermission(
          adminUser.role,
          adminUser.permissions,
          "PENDAFTAR_WRITE"
        ),
        canVerify: hasPermission(
          adminUser.role,
          adminUser.permissions,
          "VERIFIKASI_MANAGE"
        ),
        canExport: hasPermission(
          adminUser.role,
          adminUser.permissions,
          "EXPORT_EXCEL"
        ),
        canGuru: hasPermission(
          adminUser.role,
          adminUser.permissions,
          "GURU_MANAGE"
        ),
        canRole: hasPermission(
          adminUser.role,
          adminUser.permissions,
          "ROLE_USER_MANAGE"
        ),
      }}
    />
  );
}

export default function AdminDashboardPage() {
  return (
    <AdminPageTemplate
      title="Dashboard Panitia SPMB"
      description="Ringkasan statistik pendaftaran, komposisi L/P, progres verifikasi, kuota gelombang, dan kesiapan daftar ulang MI Bustanul Huda Dawuhan."
    >
      <React.Suspense
        fallback={
          <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
            Memuat ringkasan dashboard SPMB...
          </div>
        }
      >
        <DashboardContent />
      </React.Suspense>
    </AdminPageTemplate>
  );
}
