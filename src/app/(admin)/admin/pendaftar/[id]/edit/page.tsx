import * as React from "react";
import { notFound, redirect } from "next/navigation";
import { AdminPendaftarEmisForm } from "@/features/pendaftar-admin/components/admin-pendaftar-emis-form";
import {
  getAdminPendaftarEditData,
  getAdminWaveOptions,
} from "@/features/pendaftar-admin/service";
import { getAuthorizedAdminUser } from "@/lib/auth";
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
  const allowed = await getAuthorizedAdminUser("PENDAFTAR_WRITE");
  if (!allowed) {
    redirect("/admin");
  }

  const { id } = await params;
  const [waves, editData] = await Promise.all([
    getAdminWaveOptions(),
    getAdminPendaftarEditData(id),
  ]);

  if (!editData) {
    notFound();
  }

  return <AdminPendaftarEmisForm waves={waves} editData={editData} />;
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
