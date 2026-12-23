import * as React from "react";
import { redirect } from "next/navigation";
import { DiterimaManagementView } from "@/features/diterima/components/diterima-management-view";
import { getDiterimaTableData } from "@/features/diterima/service";
import { getMadrasahSettings } from "@/features/pengaturan/service";
import { getAuthorizedAdminUser } from "@/lib/auth";
import { canViewAllPendaftar, hasAnyPermission } from "@/lib/permissions";
import { AdminPageTemplate } from "@/components/templates/admin-page-template";

async function RuangTesPageContent() {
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
      mode="RUANG_TES"
    />
  );
}

export default function AdminRuangTesPage() {
  return (
    <AdminPageTemplate
      title="Pembagian Ruang Tes Akademik"
      description="Tahap 3 setelah murid diterima: atur ruang ujian, nomor peserta tes, jadwal/sesi tes akademik atau pemetaan awal, serta cetak daftar hadir ruang & kartu meja peserta."
      breadcrumbs={[
        { label: "Murid Diterima", href: "/admin/diterima" },
        { label: "Ceklis Perlengkapan", href: "/admin/perlengkapan" },
        { label: "Ruang Tes Akademik" },
      ]}
    >
      <React.Suspense
        fallback={
          <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
            Memuat data pembagian ruang tes akademik...
          </div>
        }
      >
        <RuangTesPageContent />
      </React.Suspense>
    </AdminPageTemplate>
  );
}
