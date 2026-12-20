import * as React from "react";
import { redirect } from "next/navigation";
import { GuruManagementView } from "@/features/guru/components/guru-management-view";
import { getGuruTableData } from "@/features/guru/service";
import { getAuthorizedAdminUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { AdminPageTemplate } from "@/components/templates/admin-page-template";

async function GuruPageContent() {
  const adminUser = await getAuthorizedAdminUser();
  if (!adminUser) {
    redirect("/login");
  }

  if (!hasPermission(adminUser.role, adminUser.permissions, "GURU_MANAGE")) {
    redirect("/admin");
  }

  const initialData = await getGuruTableData({
    page: 1,
    pageSize: 10,
    search: "",
    status: "ALL",
    sortBy: "namaLengkap",
    sortOrder: "asc",
  });

  const canManageRoles = hasPermission(
    adminUser.role,
    adminUser.permissions,
    "ROLE_USER_MANAGE"
  );

  return (
    <GuruManagementView
      initialData={initialData}
      canManageRoles={canManageRoles}
    />
  );
}

export default function AdminGuruPage() {
  return (
    <AdminPageTemplate
      title="Master Data Guru & Import Template"
      description="Kelola data guru madrasah, unduh template Excel (.xlsx), impor massal, dan tetapkan guru menjadi panitia SPMB sesuai rolenya."
      breadcrumbs={[{ label: "Master Data Guru" }]}
    >
      <React.Suspense
        fallback={
          <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
            Memuat Master Data Guru...
          </div>
        }
      >
        <GuruPageContent />
      </React.Suspense>
    </AdminPageTemplate>
  );
}
