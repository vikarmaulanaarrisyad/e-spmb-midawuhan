import * as React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Award,
  CalendarRange,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileSpreadsheet,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import type { StatusPendaftaran } from "@/generated/prisma/client";
import { getDashboardStats } from "@/features/verifikasi/service";
import { getAuthorizedAdminUser } from "@/lib/auth";
import {
  canReadPendaftarTable,
  canViewAllPendaftar,
  hasPermission,
} from "@/lib/permissions";
import { StatCard } from "@/components/molecules/stat-card";
import { AdminPageTemplate } from "@/components/templates/admin-page-template";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

const STATUS_LABELS: Record<StatusPendaftaran, string> = {
  DRAFT: "Draft",
  MENUNGGU_VERIFIKASI: "Menunggu Verifikasi",
  PERLU_PERBAIKAN: "Perlu Perbaikan",
  TERVERIFIKASI: "Terverifikasi",
  DITERIMA: "Diterima",
  DITOLAK: "Ditolak",
};

function formatDateTimeShort(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

async function DashboardContent() {
  const adminUser = await getAuthorizedAdminUser();
  if (!adminUser) {
    redirect("/login");
  }

  const canViewDashboard = hasPermission(
    adminUser.role,
    adminUser.permissions,
    "DASHBOARD_VIEW"
  );
  const canGelombang = hasPermission(
    adminUser.role,
    adminUser.permissions,
    "GELOMBANG_MANAGE"
  );
  const canReadPendaftar = canReadPendaftarTable(
    adminUser.role,
    adminUser.permissions
  );
  const canWritePendaftar = hasPermission(
    adminUser.role,
    adminUser.permissions,
    "PENDAFTAR_WRITE"
  );
  const canVerify = hasPermission(
    adminUser.role,
    adminUser.permissions,
    "VERIFIKASI_MANAGE"
  );
  const canExport = hasPermission(
    adminUser.role,
    adminUser.permissions,
    "EXPORT_EXCEL"
  );
  const canGuru = hasPermission(
    adminUser.role,
    adminUser.permissions,
    "GURU_MANAGE"
  );
  const canRole = hasPermission(
    adminUser.role,
    adminUser.permissions,
    "ROLE_USER_MANAGE"
  );

  const canViewAll = canViewAllPendaftar(
    adminUser.role,
    adminUser.permissions
  );

  const stats = canViewDashboard
    ? await getDashboardStats(canViewAll ? undefined : adminUser.id)
    : null;

  return (
    <div className="space-y-6">
      {/* Quick Actions sesuai Hak Akses Role */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>Masuk sebagai</span>
          <Badge variant="secondary" className="font-semibold text-foreground">
            {adminUser.roleLabel}
          </Badge>
          <span className="hidden sm:inline">•</span>
          <span className="hidden sm:inline">{adminUser.name}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canExport && (
            <Button variant="outline" size="sm" asChild className="bg-background">
              <a href="/api/export/excel">
                <FileSpreadsheet className="size-4 text-primary" />
                <span>Export Diterima (.xlsx)</span>
              </a>
            </Button>
          )}
          {canWritePendaftar && (
            <Button variant="outline" size="sm" asChild className="bg-background">
              <Link href="/admin/pendaftar/tambah">
                <UserPlus className="size-4 text-primary" />
                <span>Input Murid (EMIS)</span>
              </Link>
            </Button>
          )}
          {canVerify && (
            <Button size="sm" asChild>
              <Link href="/admin/verifikasi">
                <FileCheck2 className="size-4" />
                <span>Verifikasi Berkas</span>
              </Link>
            </Button>
          )}
          {canReadPendaftar && (
            <Button variant="outline" size="sm" asChild className="bg-background">
              <Link href="/admin/diterima">
                <Award className="size-4 text-primary" />
                <span>Murid Diterima &amp; Daftar Ulang</span>
              </Link>
            </Button>
          )}
          {canGuru && (
            <Button variant="outline" size="sm" asChild className="bg-background">
              <Link href="/admin/guru">
                <span>Master Guru</span>
              </Link>
            </Button>
          )}
          {canRole && (
            <Button variant="outline" size="sm" asChild className="bg-background">
              <Link href="/admin/pengaturan">
                <span>Role &amp; Akun</span>
              </Link>
            </Button>
          )}
        </div>
      </div>

      {!stats ? (
        <Card className="border-border bg-card shadow-xs">
          <CardHeader>
            <CardTitle className="text-base">
              Selamat Datang, {adminUser.name}
            </CardTitle>
            <CardDescription className="text-xs">
              Role Anda ({adminUser.roleLabel}) tidak memiliki izin untuk
              melihat statistik ringkas Dashboard. Silakan gunakan menu navigasi
              yang tersedia sesuai tugas kepanitiaan Anda.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <>
      {/* KPI StatCards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          title="Total Pendaftar"
          value={stats.totalPendaftar}
          subtitle={
            canViewAll
              ? stats.draft > 0
                ? `${stats.draft} masih draft`
                : "Seluruh gelombang"
              : `${stats.draft} draft tanggung jawab Anda`
          }
          icon={Users}
          tone="primary"
        />
        <StatCard
          title="Menunggu Verifikasi"
          value={stats.menungguVerifikasi}
          subtitle={
            stats.perluPerbaikan > 0
              ? `+ ${stats.perluPerbaikan} perlu perbaikan`
              : "Perlu diperiksa panitia"
          }
          icon={Clock}
          tone="accent"
        />
        <StatCard
          title="Terverifikasi"
          value={stats.terverifikasi}
          subtitle="Berkas dinyatakan lengkap"
          icon={FileCheck2}
          tone="primary"
        />
        <StatCard
          title="Siswa Diterima"
          value={stats.diterima}
          subtitle="Siap export EMIS/RDM"
          icon={UserCheck}
          tone="primary"
        />
        <StatCard
          title="Sisa Kuota Aktif"
          value={stats.totalSisaKuotaAktif}
          subtitle={`Dari ${stats.totalKuotaAktif} kuota aktif`}
          icon={CheckCircle2}
          tone={stats.totalSisaKuotaAktif === 0 ? "destructive" : "muted"}
        />
      </div>

      {/* Ringkasan Kuota per Gelombang & Pendaftar Terbaru */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="border-border bg-card shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">
                Kuota per Gelombang Pendaftaran
              </CardTitle>
              <CardDescription className="text-xs">
                Pantau keterisian kuota setiap gelombang SPMB.
              </CardDescription>
            </div>
            {canGelombang && (
              <Button variant="ghost" size="sm" asChild>
                <Link href="/admin/gelombang">
                  <span>Kelola</span>
                  <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {stats.waves.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                Belum ada gelombang pendaftaran.
                {canGelombang && (
                  <>
                    {" "}
                    <Link
                      href="/admin/gelombang"
                      className="font-semibold text-primary underline-offset-2 hover:underline"
                    >
                      Buat gelombang baru
                    </Link>
                  </>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {stats.waves.map((wave) => {
                  const pct =
                    wave.kuota > 0
                      ? Math.min(
                          100,
                          Math.round((wave.terisiKuota / wave.kuota) * 100)
                        )
                      : 0;
                  const isFull = wave.sisaKuota === 0;

                  return (
                    <div
                      key={wave.id}
                      className="space-y-2 rounded-lg border border-border bg-background/60 p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <CalendarRange className="size-4 text-primary" />
                          <span className="text-sm font-semibold text-foreground">
                            {wave.nama}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            ({wave.tahunAjaran})
                          </span>
                        </div>
                        <Badge variant={wave.isActive ? "default" : "secondary"}>
                          {wave.isActive ? "Aktif" : "Nonaktif"}
                        </Badge>
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">
                          Terisi{" "}
                          <span className="font-semibold text-foreground">
                            {wave.terisiKuota}
                          </span>{" "}
                          dari {wave.kuota} murid
                        </span>
                        <span
                          className={cn(
                            "font-semibold",
                            isFull ? "text-destructive" : "text-primary"
                          )}
                        >
                          Sisa {wave.sisaKuota}
                        </span>
                      </div>

                      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn(
                            "h-full transition-all",
                            isFull
                              ? "bg-destructive"
                              : pct >= 80
                                ? "bg-accent"
                                : "bg-primary"
                          )}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-border bg-card shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Pendaftar Terbaru</CardTitle>
              <CardDescription className="text-xs">
                5 calon murid terbaru yang masuk ke sistem.
              </CardDescription>
            </div>
            {canReadPendaftar && (
              <Button variant="ghost" size="sm" asChild>
                <Link href="/admin/pendaftar">
                  <span>Semua Data</span>
                  <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {stats.recentPendaftars.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                Belum ada pendaftar yang masuk.
              </div>
            ) : (
              <div className="divide-y divide-border rounded-lg border border-border">
                {stats.recentPendaftars.map((item) => {
                  const badgeVariant =
                    item.status === "DITOLAK"
                      ? "destructive"
                      : item.status === "DITERIMA" ||
                          item.status === "TERVERIFIKASI"
                        ? "default"
                        : "secondary";

                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 p-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {item.namaLengkap}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          <span className="font-mono text-primary">
                            {item.nomorPendaftaran}
                          </span>{" "}
                          • {item.gelombangNama} •{" "}
                          {formatDateTimeShort(item.createdAt)}
                        </p>
                      </div>

                      <Badge
                        variant={badgeVariant}
                        className={cn(
                          "shrink-0",
                          item.status === "PERLU_PERBAIKAN" &&
                            "bg-accent text-accent-foreground"
                        )}
                      >
                        {STATUS_LABELS[item.status]}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
        </>
      )}
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <AdminPageTemplate
      title="Dashboard Panitia SPMB"
      description="Ringkasan statistik pendaftaran, status verifikasi berkas, dan sisa kuota MI Bustanul Huda Dawuhan."
    >
      <React.Suspense
        fallback={
          <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
            Memuat ringkasan dashboard SPMB...
          </div>
        }
      >
        <DashboardContent />
      </React.Suspense>
    </AdminPageTemplate>
  );
}
