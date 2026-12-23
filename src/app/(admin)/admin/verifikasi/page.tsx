import * as React from "react";
import { redirect } from "next/navigation";
import { PendaftarVerificationView } from "@/features/verifikasi/components/pendaftar-verification-view";
import { getMadrasahSettings } from "@/features/pengaturan/service";
import { getPendaftarTableData } from "@/features/verifikasi/service";
import { getAuthorizedAdminUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { AdminPageTemplate } from "@/components/templates/admin-page-template";

async function VerifikasiQueueContent() {
  const adminUser = await getAuthorizedAdminUser();
  if (!adminUser) {
    redirect("/login");
  }
  if (
    !hasPermission(
      adminUser.role,
      adminUser.permissions,
      "VERIFIKASI_MANAGE"
    )
  ) {
    redirect("/admin");
  }

  const [initialData, madrasahSettings] = await Promise.all([
    getPendaftarTableData({
      page: 1,
      pageSize: 10,
      search: "",
      status: "MENUNGGU_VERIFIKASI",
      gelombangId: "ALL",
      penanggungJawabId: "ALL",
      sortBy: "createdAt",
      sortOrder: "desc",
    }),
    getMadrasahSettings(),
  ]);

  return (
    <PendaftarVerificationView
      initialData={initialData}
      userRole={adminUser.role}
      userPermissions={adminUser.permissions}
      currentUserId={adminUser.id}
      defaultStatusFilter="MENUNGGU_VERIFIKASI"
      madrasahSettings={madrasahSettings}
    />
  );
}

export default function AdminVerifikasiPage() {
  return (
    <AdminPageTemplate
      title="Antrean Verifikasi Berkas"
      description="Fokus pemeriksaan berkas calon murid yang berstatus Menunggu Verifikasi melalui pratinjau dokumen split-view."
      breadcrumbs={[{ label: "Verifikasi Berkas" }]}
    >
      <React.Suspense
        fallback={
          <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
            Memuat antrean verifikasi berkas...
          </div>
        }
      >
        <VerifikasiQueueContent />
      </React.Suspense>
    </AdminPageTemplate>
  );
}
