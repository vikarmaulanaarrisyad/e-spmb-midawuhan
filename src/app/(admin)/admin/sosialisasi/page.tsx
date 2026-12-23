import * as React from "react";
import { redirect } from "next/navigation";
import { getMadrasahSettings } from "@/features/pengaturan/service";
import { SosialisasiManagementView } from "@/features/sosialisasi/components/sosialisasi-management-view";
import { getSosialisasiTableData } from "@/features/sosialisasi/service";
import { getAuthorizedAdminUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { AdminPageTemplate } from "@/components/templates/admin-page-template";

async function SosialisasiPageContent() {
  const adminUser = await getAuthorizedAdminUser();
  if (!adminUser) {
    redirect("/login");
  }
  if (
    !hasPermission(
      adminUser.role,
      adminUser.permissions,
      "SOSIALISASI_MANAGE"
    )
  ) {
    redirect("/admin");
  }

  const [initialData, madrasahSettings] = await Promise.all([
    getSosialisasiTableData({
      page: 1,
      pageSize: 10,
      search: "",
      status: "ALL",
      guruId: "ALL",
      sortBy: "tanggalKunjungan",
      sortOrder: "asc",
    }),
    getMadrasahSettings(),
  ]);

  return (
    <SosialisasiManagementView
      initialData={initialData}
      madrasahSettings={madrasahSettings}
    />
  );
}

export default function AdminSosialisasiPage() {
  return (
    <AdminPageTemplate
      title="Surat Pemberitahuan Sosialisasi TK / RA"
      description="Kelola daftar TK/RA/PAUD tujuan sosialisasi SPMB, cetak surat resmi pemberitahuan & permohonan izin (satuan/kolektif), serta pantau hasil kunjungan."
      breadcrumbs={[{ label: "Sosialisasi TK/RA" }]}
    >
      <React.Suspense
        fallback={
          <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
            Memuat daftar target sosialisasi TK/RA...
          </div>
        }
      >
        <SosialisasiPageContent />
      </React.Suspense>
    </AdminPageTemplate>
  );
}
