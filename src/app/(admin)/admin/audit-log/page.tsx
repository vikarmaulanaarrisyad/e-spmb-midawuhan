import * as React from "react";
import { redirect } from "next/navigation";
import { AuditLogView } from "@/features/verifikasi/components/audit-log-view";
import { getAuditLogTableData } from "@/features/verifikasi/service";
import { getAuthorizedAdminUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { AdminPageTemplate } from "@/components/templates/admin-page-template";

async function AuditLogPageContent() {
  const adminUser = await getAuthorizedAdminUser();
  if (!adminUser) {
    redirect("/login");
  }
  if (
    !hasPermission(adminUser.role, adminUser.permissions, "AUDIT_LOG_VIEW")
  ) {
    redirect("/admin");
  }

  const initialData = await getAuditLogTableData({
    page: 1,
    pageSize: 15,
    search: "",
    action: "ALL",
    sortOrder: "desc",
  });

  return <AuditLogView initialData={initialData} />;
}

export default function AdminAuditLogPage() {
  return (
    <AdminPageTemplate
      title="Riwayat Audit Log Aktivitas"
      description="Catatan transparansi seluruh perubahan status verifikasi, penghapusan data, pengelolaan gelombang, guru, dan role panitia."
      breadcrumbs={[{ label: "Log Aktivitas" }]}
    >
      <React.Suspense
        fallback={
          <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
            Memuat riwayat Audit Log...
          </div>
        }
      >
        <AuditLogPageContent />
      </React.Suspense>
    </AdminPageTemplate>
  );
}
