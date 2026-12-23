import * as React from "react";
import { redirect } from "next/navigation";
import { AdminPendaftarEmisForm } from "@/features/pendaftar-admin/components/admin-pendaftar-emis-form";
import { getMadrasahSettings } from "@/features/pengaturan/service";
import { getAdminWaveOptions } from "@/features/pendaftar-admin/service";
import { getAuthorizedAdminUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { AdminPageTemplate } from "@/components/templates/admin-page-template";

async function TambahPendaftarContent() {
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
  const [waves, madrasahSettings] = await Promise.all([
    getAdminWaveOptions(),
    getMadrasahSettings(),
  ]);
  return (
    <AdminPendaftarEmisForm
      waves={waves}
      canVerify={canVerify}
      madrasahSettings={madrasahSettings}
    />
  );
}

export default function AdminTambahPendaftarPage() {
  return (
    <AdminPageTemplate
      title="Input Murid Baru (Format EMIS 4.0 & KK)"
      description="Formulir input data calon murid baru oleh Panitia SPMB sesuai kolom EMIS 4.0 Kemenag dan Kartu Keluarga."
      breadcrumbs={[
        { label: "Data Pendaftar", href: "/admin/pendaftar" },
        { label: "Input Murid (EMIS 4.0)" },
      ]}
    >
      <React.Suspense
        fallback={
          <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
            Memuat formulir EMIS 4.0...
          </div>
        }
      >
        <TambahPendaftarContent />
      </React.Suspense>
    </AdminPageTemplate>
  );
}
