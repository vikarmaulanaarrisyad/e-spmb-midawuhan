import * as React from "react";
import { redirect } from "next/navigation";
import { DiterimaManagementView } from "@/features/diterima/components/diterima-management-view";
import { getDiterimaTableData } from "@/features/diterima/service";
import { getMadrasahSettings } from "@/features/pengaturan/service";
import { getAuthorizedAdminUser } from "@/lib/auth";
import { canViewAllPendaftar, hasAnyPermission } from "@/lib/permissions";
import { AdminPageTemplate } from "@/components/templates/admin-page-template";

async function DiterimaPageContent() {
  const adminUser = await getAuthorizedAdminUser();
  if (!adminUser) {
    redirect("/login");
  }
  if (
    !hasAnyPermission(adminUser.role, adminUser.permissions, [
      "VERIFIKASI_MANAGE",
      "EXPORT_EXCEL",
      "PENDAFTAR_READ",
      "PENDAFTAR_READ_ALL",
    ])
  ) {
    redirect("/admin");
  }

  const canViewAll = canViewAllPendaftar(
    adminUser.role,
    adminUser.permissions
  );

  const [initialData, madrasahSettings] = await Promise.all([
    getDiterimaTableData(
      {
        page: 1,
        pageSize: 10,
        search: "",
        gelombangId: "ALL",
        daftarUlangFilter: "ALL",
        perlengkapanFilter: "ALL",
        lembagaFilter: "ALL",
        kelasFilter: "ALL",
        ruangTesFilter: "ALL",
        sortBy: "nomorPendaftaran",
        sortOrder: "asc",
      },
      canViewAll ? undefined : adminUser.id
    ),
    getMadrasahSettings(),
  ]);

  return (
    <DiterimaManagementView
      initialData={initialData}
      userRole={adminUser.role}
      userPermissions={adminUser.permissions}
      madrasahSettings={madrasahSettings}
      mode="DITERIMA"
    />
  );
}

export default function AdminDiterimaPage() {
  return (
    <AdminPageTemplate
      title="Murid Diterima & Daftar Ulang"
      description="Tahap 1 pasca-kelulusan: konfirmasi daftar ulang murid diterima, cetak Surat Keterangan Diterima, cetak daftar hadir MATSAMA, dan konfirmasi WhatsApp wali murid."
      breadcrumbs={[{ label: "Murid Diterima" }]}
    >
      <React.Suspense
        fallback={
          <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
            Memuat data murid diterima...
          </div>
        }
      >
        <DiterimaPageContent />
      </React.Suspense>
    </AdminPageTemplate>
  );
}
