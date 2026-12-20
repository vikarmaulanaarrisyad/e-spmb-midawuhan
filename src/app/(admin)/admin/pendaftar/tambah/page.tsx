import * as React from "react";
import { redirect } from "next/navigation";
import { AdminPendaftarEmisForm } from "@/features/pendaftar-admin/components/admin-pendaftar-emis-form";
import { getAdminWaveOptions } from "@/features/pendaftar-admin/service";
import { getAuthorizedAdminUser } from "@/lib/auth";
import { AdminPageTemplate } from "@/components/templates/admin-page-template";

async function TambahPendaftarContent() {
  const adminUser = await getAuthorizedAdminUser();
  if (!adminUser) {
    redirect("/login");
  }
  const allowed = await getAuthorizedAdminUser("PENDAFTAR_WRITE");
  if (!allowed) {
    redirect("/admin");
  }

  const waves = await getAdminWaveOptions();
  return <AdminPendaftarEmisForm waves={waves} />;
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
