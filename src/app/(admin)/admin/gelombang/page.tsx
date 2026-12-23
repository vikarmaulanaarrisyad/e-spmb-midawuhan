import * as React from "react";
import { redirect } from "next/navigation";
import { GelombangManagementView } from "@/features/gelombang/components/gelombang-management-view";
import { getGelombangTableData } from "@/features/gelombang/service";
import { getAuthorizedAdminUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { AdminPageTemplate } from "@/components/templates/admin-page-template";

async function GelombangPageContent() {
  const adminUser = await getAuthorizedAdminUser();
  if (!adminUser) {
    redirect("/login");
  }
  if (
    !hasPermission(
      adminUser.role,
      adminUser.permissions,
      "GELOMBANG_MANAGE"
    )
  ) {
    redirect("/admin");
  }

  const initialData = await getGelombangTableData({
    page: 1,
    pageSize: 10,
    search: "",
    status: "ALL",
    sortBy: "tanggalMulai",
    sortOrder: "desc",
  });

  return (
    <GelombangManagementView
      initialData={initialData}
      userRole={adminUser.role}
    />
  );
}

export default function AdminGelombangPage() {
  return (
    <AdminPageTemplate
      title="Gelombang & Kuota Pendaftaran"
      description="Kelola jadwal buka/tutup pendaftaran, batas kuota maksimal, dan status aktif gelombang SPMB."
      breadcrumbs={[{ label: "Gelombang & Kuota" }]}
    >
      <React.Suspense
        fallback={
          <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
            Memuat data gelombang pendaftaran...
          </div>
        }
      >
        <GelombangPageContent />
      </React.Suspense>
    </AdminPageTemplate>
  );
}
