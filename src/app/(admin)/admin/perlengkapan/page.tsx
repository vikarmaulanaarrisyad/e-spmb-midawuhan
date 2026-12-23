import * as React from "react";
import { redirect } from "next/navigation";
import { DiterimaManagementView } from "@/features/diterima/components/diterima-management-view";
import { getDiterimaTableData } from "@/features/diterima/service";
import { getMadrasahSettings } from "@/features/pengaturan/service";
import { getAuthorizedAdminUser } from "@/lib/auth";
import { canViewAllPendaftar, hasAnyPermission } from "@/lib/permissions";
import { AdminPageTemplate } from "@/components/templates/admin-page-template";

async function PerlengkapanPageContent() {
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
      mode="PERLENGKAPAN"
    />
  );
}

export default function AdminPerlengkapanPage() {
  return (
    <AdminPageTemplate
      title="Ceklis Perlengkapan Registrasi"
      description="Tahap 2 pasca-daftar ulang: pantau dan tandai pembagian seragam sekolah, kerudung, bahan seragam, ukuran, serta cetak lembar ceklis pembagian perlengkapan."
      breadcrumbs={[
        { label: "Murid Diterima", href: "/admin/diterima" },
        { label: "Ceklis Perlengkapan" },
      ]}
    >
      <React.Suspense
        fallback={
          <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
            Memuat data ceklis perlengkapan...
          </div>
        }
      >
        <PerlengkapanPageContent />
      </React.Suspense>
    </AdminPageTemplate>
  );
}
