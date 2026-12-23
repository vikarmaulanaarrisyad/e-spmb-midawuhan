import * as React from "react";
import { notFound, redirect } from "next/navigation";
import { AdminPendaftarEmisForm } from "@/features/pendaftar-admin/components/admin-pendaftar-emis-form";
import { getMadrasahSettings } from "@/features/pengaturan/service";
import {
  getAdminPendaftarEditData,
  getAdminWaveOptions,
} from "@/features/pendaftar-admin/service";
import { getAuthorizedAdminUser } from "@/lib/auth";
import { canViewAllPendaftar, hasPermission } from "@/lib/permissions";
import { AdminPageTemplate } from "@/components/templates/admin-page-template";

async function EditPendaftarContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const adminUser = await getAuthorizedAdminUser();
  if (!adminUser) {
    redirect("/login");
  }
  if (
    !hasPermission(adminUser.role, adminUser.permissions, "PENDAFTAR_WRITE")
  ) {
    redirect("/admin");
  }

  const canVerify = hasPermission(
    adminUser.role,
    adminUser.permissions,
    "VERIFIKASI_MANAGE"
  );
  const canViewAll = canViewAllPendaftar(
    adminUser.role,
    adminUser.permissions
  );

  const { id } = await params;
  const [waves, editData, madrasahSettings] = await Promise.all([
    getAdminWaveOptions(),
    getAdminPendaftarEditData(id),
    getMadrasahSettings(),
  ]);

  if (!editData) {
    notFound();
  }

  if (!canViewAll && editData.penanggungJawabId !== adminUser.id) {
    redirect("/admin/pendaftar");
  }

  if (
    !canVerify &&
    (editData.values.status === "TERVERIFIKASI" ||
      editData.values.status === "DITERIMA" ||
      editData.values.status === "DITOLAK")
  ) {
    redirect("/admin/pendaftar");
  }

  return (
    <AdminPendaftarEmisForm
      waves={waves}
      editData={editData}
      canVerify={canVerify}
      madrasahSettings={madrasahSettings}
    />
  );
}

export default function AdminEditPendaftarPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <AdminPageTemplate
      title="Lengkapi / Edit Data Murid (EMIS 4.0 & KK)"
      description="Perbarui atau lengkapi isian biodata calon murid dan data orang tua sesuai Kartu Keluarga untuk kesiapan EMIS 4.0 Kemenag."
      breadcrumbs={[
        { label: "Data Pendaftar", href: "/admin/pendaftar" },
        { label: "Edit Data EMIS 4.0" },
      ]}
    >
      <React.Suspense
        fallback={
          <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
            Memuat data pendaftar...
          </div>
        }
      >
        <EditPendaftarContent params={params} />
      </React.Suspense>
    </AdminPageTemplate>
  );
}
