import * as React from "react";
import { redirect } from "next/navigation";
import { DiterimaManagementView } from "@/features/diterima/components/diterima-management-view";
import { getDiterimaTableData } from "@/features/diterima/service";
import { getMadrasahSettings } from "@/features/pengaturan/service";
import { getAuthorizedAdminUserAny } from "@/lib/auth";
import { canViewAllPendaftar } from "@/lib/permissions";
import { AdminPageTemplate } from "@/components/templates/admin-page-template";

async function DiterimaPageContent() {
  const adminUser = await getAuthorizedAdminUserAny([
    "VERIFIKASI_MANAGE",
    "EXPORT_EXCEL",
    "PENDAFTAR_READ",
    "PENDAFTAR_READ_ALL",
  ]);
  if (!adminUser) {
    redirect("/login");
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
        kelasFilter: "ALL",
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
    />
  );
}

export default function AdminDiterimaPage() {
  return (
    <AdminPageTemplate
      title="Murid Diterima & Daftar Ulang"
      description="Kelola tahap pasca-penerimaan: konfirmasi daftar ulang, pembagian rombel/kelas awal, penerbitan NIS lokal madrasah, cetak SK Diterima, dan ekspor EMIS/RDM."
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
