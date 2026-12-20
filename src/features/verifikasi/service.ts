import ExcelJS from "exceljs";
import type {
  JenisDokumen,
  JenisKelamin,
  Prisma,
  Role,
  StatusDokumen,
  StatusPendaftaran,
} from "@/generated/prisma/client";
import { deleteFileFromDrive } from "@/lib/google-drive";
import {
  createVerifikasiAuditLog,
  deletePendaftarRecord,
  findAcceptedPendaftarForExport,
  findAuditLogsPaginated,
  findDashboardSummary,
  findDokumenByIdForAdmin,
  findGelombangOptions,
  findPendaftarByIdForAdmin,
  findPendaftarPaginated,
  runInTransaction,
  updateDokumenStatusRecord,
  updatePendaftarStatusRecord,
  type AdminPendaftarRecord,
  type GelombangOptionRecord,
} from "@/features/verifikasi/repository";
import type {
  AuditLogQueryInput,
  PendaftarFilterQueryInput,
  UpdateDokumenStatusInput,
  UpdateStatusPendaftarInput,
} from "@/features/verifikasi/schema";
import { buildWhatsappStatusLink } from "@/features/verifikasi/whatsapp";

export interface DashboardQuotaWaveItem {
  id: string;
  nama: string;
  tahunAjaran: string;
  kuota: number;
  terisiKuota: number;
  sisaKuota: number;
  isActive: boolean;
}

export interface DashboardStatsData {
  totalPendaftar: number;
  menungguVerifikasi: number;
  perluPerbaikan: number;
  terverifikasi: number;
  diterima: number;
  ditolak: number;
  totalKuotaAktif: number;
  totalSisaKuotaAktif: number;
  waves: DashboardQuotaWaveItem[];
  recentPendaftars: Array<{
    id: string;
    nomorPendaftaran: string;
    namaLengkap: string;
    status: StatusPendaftaran;
    createdAt: string;
    gelombangNama: string;
  }>;
}

export interface AdminDokumenItem {
  id: string;
  jenis: JenisDokumen;
  namaFile: string;
  mimeType: string;
  ukuranByte: number;
  status: StatusDokumen;
  catatan: string | null;
}

export interface AdminPendaftarItem {
  id: string;
  nomorPendaftaran: string;
  gelombangId: string;
  gelombangNama: string;
  tahunAjaran: string;
  namaLengkap: string;
  nik: string;
  nisn: string | null;
  noKk: string;
  tempatLahir: string;
  tanggalLahir: string;
  jenisKelamin: JenisKelamin;
  asalSekolah: string | null;
  alamat: string;
  namaAyah: string;
  pekerjaanAyah: string | null;
  namaIbu: string;
  pekerjaanIbu: string | null;
  namaWali: string | null;
  noHpWa: string;
  emailOrtu: string | null;
  status: StatusPendaftaran;
  catatanVerifikasi: string | null;
  verifiedByName: string | null;
  verifiedAt: string | null;
  createdAt: string;
  whatsappUrl: string;
  dokumen: AdminDokumenItem[];
}

export interface PendaftarTableResult {
  items: AdminPendaftarItem[];
  totalCount: number;
  gelombangOptions: GelombangOptionRecord[];
}

export interface AuditLogListItem {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  details: Prisma.JsonValue;
  createdAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: Role;
  };
  pendaftar: {
    id: string;
    nomorPendaftaran: string;
    namaLengkap: string;
  } | null;
}

export interface AuditLogTableResult {
  items: AuditLogListItem[];
  totalCount: number;
  availableActions: string[];
}

function toAdminPendaftarItem(record: AdminPendaftarRecord): AdminPendaftarItem {
  return {
    id: record.id,
    nomorPendaftaran: record.nomorPendaftaran,
    gelombangId: record.gelombangId,
    gelombangNama: record.gelombang.nama,
    tahunAjaran: record.gelombang.tahunAjaran,
    namaLengkap: record.namaLengkap,
    nik: record.nik,
    nisn: record.nisn,
    noKk: record.noKk,
    tempatLahir: record.tempatLahir,
    tanggalLahir: record.tanggalLahir.toISOString(),
    jenisKelamin: record.jenisKelamin,
    asalSekolah: record.asalSekolah,
    alamat: record.alamat,
    namaAyah: record.namaAyah,
    pekerjaanAyah: record.pekerjaanAyah,
    namaIbu: record.namaIbu,
    pekerjaanIbu: record.pekerjaanIbu,
    namaWali: record.namaWali,
    noHpWa: record.noHpWa,
    emailOrtu: record.emailOrtu,
    status: record.status,
    catatanVerifikasi: record.catatanVerifikasi,
    verifiedByName: record.verifiedBy?.name ?? null,
    verifiedAt: record.verifiedAt ? record.verifiedAt.toISOString() : null,
    createdAt: record.createdAt.toISOString(),
    whatsappUrl: buildWhatsappStatusLink({
      noHpWa: record.noHpWa,
      namaLengkap: record.namaLengkap,
      nomorPendaftaran: record.nomorPendaftaran,
      status: record.status,
      catatanVerifikasi: record.catatanVerifikasi,
    }),
    dokumen: record.dokumen.map((doc) => ({
      id: doc.id,
      jenis: doc.jenis,
      namaFile: doc.namaFile,
      mimeType: doc.mimeType,
      ukuranByte: doc.ukuranByte,
      status: doc.status,
      catatan: doc.catatan,
    })),
  };
}

/**
 * Mengambil ringkasan statistik untuk Dashboard Admin.
 */
export async function getDashboardStats(): Promise<DashboardStatsData> {
  const summary = await findDashboardSummary();

  const waves: DashboardQuotaWaveItem[] = summary.waves.map((wave) => ({
    ...wave,
    sisaKuota: Math.max(0, wave.kuota - wave.terisiKuota),
  }));

  const activeWaves = waves.filter((w) => w.isActive);
  const totalKuotaAktif = activeWaves.reduce((acc, w) => acc + w.kuota, 0);
  const totalSisaKuotaAktif = activeWaves.reduce(
    (acc, w) => acc + w.sisaKuota,
    0
  );

  return {
    totalPendaftar: summary.totalPendaftar,
    menungguVerifikasi: summary.menungguVerifikasi,
    perluPerbaikan: summary.perluPerbaikan,
    terverifikasi: summary.terverifikasi,
    diterima: summary.diterima,
    ditolak: summary.ditolak,
    totalKuotaAktif,
    totalSisaKuotaAktif,
    waves,
    recentPendaftars: summary.recentPendaftars.map((item) => ({
      id: item.id,
      nomorPendaftaran: item.nomorPendaftaran,
      namaLengkap: item.namaLengkap,
      status: item.status,
      createdAt: item.createdAt.toISOString(),
      gelombangNama: item.gelombang.nama,
    })),
  };
}

/**
 * Mengambil data tabel pendaftar server-side beserta daftar opsi gelombang.
 */
export async function getPendaftarTableData(
  query: PendaftarFilterQueryInput
): Promise<PendaftarTableResult> {
  const [{ rows, totalCount }, gelombangOptions] = await Promise.all([
    findPendaftarPaginated(query),
    findGelombangOptions(),
  ]);

  return {
    items: rows.map(toAdminPendaftarItem),
    totalCount,
    gelombangOptions,
  };
}

/**
 * Memperbarui status verifikasi/kelulusan pendaftar dan mencatat ke AuditLog.
 */
export async function updateStatusPendaftar(
  input: UpdateStatusPendaftarInput,
  actorUserId: string
): Promise<AdminPendaftarItem> {
  const existing = await findPendaftarByIdForAdmin(input.pendaftarId);
  if (!existing) {
    throw new Error("Data pendaftar tidak ditemukan.");
  }

  const normalizedNote = input.catatanVerifikasi?.trim()
    ? input.catatanVerifikasi.trim()
    : null;

  const updated = await runInTransaction(async (tx) => {
    const record = await updatePendaftarStatusRecord(tx, {
      pendaftarId: existing.id,
      status: input.status,
      catatanVerifikasi: normalizedNote,
      verifiedById: actorUserId,
      verifiedAt: new Date(),
    });

    await createVerifikasiAuditLog(tx, {
      userId: actorUserId,
      action: "UPDATE_STATUS_PENDAFTAR",
      targetType: "PENDAFTAR",
      targetId: existing.id,
      pendaftarId: existing.id,
      details: {
        nomorPendaftaran: existing.nomorPendaftaran,
        namaLengkap: existing.namaLengkap,
        previousStatus: existing.status,
        newStatus: input.status,
        catatanVerifikasi: normalizedNote,
      },
    });

    return record;
  });

  return toAdminPendaftarItem(updated);
}

/**
 * Memperbarui status verifikasi individual dokumen (VALID / TIDAK_VALID) dan mencatat ke AuditLog.
 */
export async function updateDokumenStatus(
  input: UpdateDokumenStatusInput,
  actorUserId: string
): Promise<AdminDokumenItem> {
  const existing = await findDokumenByIdForAdmin(input.dokumenId);
  if (!existing) {
    throw new Error("Dokumen pendaftar tidak ditemukan.");
  }

  const normalizedNote = input.catatan?.trim() ? input.catatan.trim() : null;

  const updated = await runInTransaction(async (tx) => {
    const doc = await updateDokumenStatusRecord(tx, {
      dokumenId: existing.id,
      status: input.status,
      catatan: normalizedNote,
    });

    await createVerifikasiAuditLog(tx, {
      userId: actorUserId,
      action: "VERIFY_DOKUMEN",
      targetType: "DOKUMEN_PENDAFTAR",
      targetId: existing.id,
      pendaftarId: existing.pendaftarId,
      details: {
        nomorPendaftaran: existing.pendaftar.nomorPendaftaran,
        namaLengkap: existing.pendaftar.namaLengkap,
        jenisDokumen: existing.jenis,
        namaFile: existing.namaFile,
        previousStatus: existing.status,
        newStatus: input.status,
        catatan: normalizedNote,
      },
    });

    return doc;
  });

  return {
    id: updated.id,
    jenis: updated.jenis,
    namaFile: updated.namaFile,
    mimeType: "application/octet-stream",
    ukuranByte: 0,
    status: updated.status,
    catatan: updated.catatan,
  };
}

/**
 * Menghapus data pendaftar beserta cleanup folder/file Google Drive dan mencatat ke AuditLog.
 */
export async function deletePendaftar(
  pendaftarId: string,
  actorUserId: string
): Promise<void> {
  const existing = await findPendaftarByIdForAdmin(pendaftarId);
  if (!existing) {
    throw new Error("Data pendaftar tidak ditemukan.");
  }

  const isSimulatedRecord = Boolean(
    existing.driveFolderId?.startsWith("SIMULASI_")
  );
  let driveCleanupStatus: "SUCCESS" | "SKIPPED_SIMULATION" | "PARTIAL_ERROR" =
    "SUCCESS";

  if (isSimulatedRecord) {
    driveCleanupStatus = "SKIPPED_SIMULATION";
  } else {
    const fileDeletions = await Promise.allSettled(
      existing.dokumen.map((doc) => deleteFileFromDrive(doc.driveFileId))
    );

    let folderDeleted = true;
    if (existing.driveFolderId) {
      try {
        await deleteFileFromDrive(existing.driveFolderId);
      } catch (err: unknown) {
        folderDeleted = false;
        console.error(
          "[deletePendaftar] Gagal menghapus folder Google Drive:",
          err
        );
      }
    }

    const hasFileError = fileDeletions.some(
      (result) => result.status === "rejected"
    );
    if (hasFileError || !folderDeleted) {
      driveCleanupStatus = "PARTIAL_ERROR";
      throw new Error(
        "Gagal membersihkan file di Google Drive. Penghapusan dibatalkan agar tidak ada berkas yatim."
      );
    }
  }

  await runInTransaction(async (tx) => {
    await createVerifikasiAuditLog(tx, {
      userId: actorUserId,
      action: "DELETE_PENDAFTAR",
      targetType: "PENDAFTAR",
      targetId: existing.id,
      pendaftarId: null,
      details: {
        nomorPendaftaran: existing.nomorPendaftaran,
        namaLengkap: existing.namaLengkap,
        nik: existing.nik,
        previousStatus: existing.status,
        driveFolderId: existing.driveFolderId,
        deletedDocumentsCount: existing.dokumen.length,
        driveCleanupStatus,
      },
    });

    await deletePendaftarRecord(tx, existing.id);
  });
}

function formatDateIdShort(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/**
 * Menghasilkan file Excel (.xlsx) berisi siswa berstatus `DITERIMA`
 * yang rapi untuk kebutuhan import EMIS Kemenag / RDM.
 */
export async function generateAcceptedPendaftarExcelBuffer(
  gelombangId?: string
): Promise<{ buffer: Buffer; filename: string; totalRows: number }> {
  const rows = await findAcceptedPendaftarForExport(gelombangId);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "SPMB MI Bustanul Huda Dawuhan";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Siswa Diterima (EMIS-RDM)", {
    views: [{ state: "frozen", ySplit: 4 }],
  });

  // Judul Laporan
  sheet.mergeCells("A1:BC1");
  const titleCell = sheet.getCell("A1");
  titleCell.value =
    "DATA CALON MURID BARU DITERIMA (FORMAT EMIS 4.0 & KARTU KELUARGA) - MI BUSTANUL HUDA DAWUHAN";
  titleCell.font = { bold: true, size: 13, color: { argb: "FF0F172A" } };

  sheet.mergeCells("A2:BC2");
  const subtitleCell = sheet.getCell("A2");
  subtitleCell.value = `Format Siap Olah EMIS 4.0 Kemenag / RDM • Total Siswa Diterima: ${rows.length} • Diekspor: ${new Intl.DateTimeFormat(
    "id-ID",
    {
      dateStyle: "long",
      timeStyle: "short",
    }
  ).format(new Date())}`;
  subtitleCell.font = { size: 10, italic: true, color: { argb: "FF475569" } };

  const headers = [
    "No",
    "No. Pendaftaran",
    "Gelombang",
    "Tahun Ajaran",
    "Nama Lengkap",
    "NIK Siswa",
    "NISN",
    "No. KK",
    "No. Akta Lahir",
    "L/P",
    "Tempat Lahir",
    "Tanggal Lahir",
    "Agama",
    "Kewarganegaraan",
    "Anak Ke",
    "Jml Saudara",
    "Cita-Cita",
    "Hobi",
    "Tinggal Bersama",
    "Jarak ke Madrasah",
    "Transportasi",
    "Asal TK/RA",
    "NPSN Asal",
    "No. KIP/PKH/KKS",
    "Alamat (Dusun/Jalan)",
    "RT",
    "RW",
    "Desa/Kelurahan",
    "Kecamatan",
    "Kabupaten/Kota",
    "Provinsi",
    "Kode Pos",
    "Nama Kepala Keluarga",
    "Nama Ayah",
    "Status Ayah",
    "NIK Ayah",
    "Tempat Lahir Ayah",
    "Tgl Lahir Ayah",
    "Pendidikan Ayah",
    "Pekerjaan Ayah",
    "Penghasilan Ayah",
    "Nama Ibu",
    "Status Ibu",
    "NIK Ibu",
    "Tempat Lahir Ibu",
    "Tgl Lahir Ibu",
    "Pendidikan Ibu",
    "Pekerjaan Ibu",
    "Penghasilan Ibu",
    "Nama Wali",
    "NIK Wali",
    "Hubungan Wali",
    "No. HP / WhatsApp",
    "Email Orang Tua",
    "Tanggal Daftar",
  ];

  const headerRow = sheet.getRow(4);
  headerRow.values = headers;
  headerRow.height = 28;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF059669" },
    };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = {
      top: { style: "thin", color: { argb: "FFCBD5E1" } },
      bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
      left: { style: "thin", color: { argb: "FFCBD5E1" } },
      right: { style: "thin", color: { argb: "FFCBD5E1" } },
    };
  });

  const textFormatColumns = new Set([
    2, 6, 7, 8, 9, 23, 24, 26, 27, 32, 36, 44, 51, 53,
  ]);

  rows.forEach((item, index) => {
    const rowValues = [
      index + 1,
      item.nomorPendaftaran,
      item.gelombang.nama,
      item.gelombang.tahunAjaran,
      item.namaLengkap,
      item.nik,
      item.nisn ?? "-",
      item.noKk,
      item.noAktaLahir ?? "-",
      item.jenisKelamin === "LAKI_LAKI" ? "L" : "P",
      item.tempatLahir,
      formatDateIdShort(item.tanggalLahir),
      item.agama,
      item.kewarganegaraan,
      item.anakKe ?? "-",
      item.jumlahSaudara ?? "-",
      item.citaCita ?? "-",
      item.hobi ?? "-",
      item.tinggalDengan ?? "-",
      item.jarakKeSekolah ?? "-",
      item.transportasi ?? "-",
      item.asalSekolah ?? "-",
      item.npsnAsal ?? "-",
      item.noKip ?? "-",
      item.alamat,
      item.rt ?? "-",
      item.rw ?? "-",
      item.desaKelurahan ?? "-",
      item.kecamatan ?? "-",
      item.kabupaten ?? "-",
      item.provinsi ?? "-",
      item.kodePos ?? "-",
      item.namaKepalaKeluarga ?? "-",
      item.namaAyah,
      item.statusAyah ?? "-",
      item.nikAyah ?? "-",
      item.tempatLahirAyah ?? "-",
      item.tanggalLahirAyah ? formatDateIdShort(item.tanggalLahirAyah) : "-",
      item.pendidikanAyah ?? "-",
      item.pekerjaanAyah ?? "-",
      item.penghasilanAyah ?? "-",
      item.namaIbu,
      item.statusIbu ?? "-",
      item.nikIbu ?? "-",
      item.tempatLahirIbu ?? "-",
      item.tanggalLahirIbu ? formatDateIdShort(item.tanggalLahirIbu) : "-",
      item.pendidikanIbu ?? "-",
      item.pekerjaanIbu ?? "-",
      item.penghasilanIbu ?? "-",
      item.namaWali ?? "-",
      item.nikWali ?? "-",
      item.hubunganWali ?? "-",
      item.noHpWa,
      item.emailOrtu ?? "-",
      formatDateIdShort(item.createdAt),
    ];

    const dataRow = sheet.addRow(rowValues);
    dataRow.eachCell((cell, colNumber) => {
      if (textFormatColumns.has(colNumber)) {
        cell.numFmt = "@";
      }
      cell.alignment = {
        vertical: "middle",
        horizontal: colNumber === 1 || colNumber === 10 ? "center" : "left",
      };
      cell.border = {
        top: { style: "thin", color: { argb: "FFE2E8F0" } },
        bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
        left: { style: "thin", color: { argb: "FFE2E8F0" } },
        right: { style: "thin", color: { argb: "FFE2E8F0" } },
      };
    });
  });

  headers.forEach((headerText, idx) => {
    const column = sheet.getColumn(idx + 1);
    column.width = Math.max(12, Math.min(34, headerText.length + 6));
  });

  const rawBuffer = await workbook.xlsx.writeBuffer();
  const buffer = Buffer.from(rawBuffer);
  const dateStamp = new Date().toISOString().slice(0, 10);

  return {
    buffer,
    filename: `SPMB_Diterima_MI_Bustanul_Huda_${dateStamp}.xlsx`,
    totalRows: rows.length,
  };
}

/**
 * Mengambil data tabel riwayat AuditLog untuk SUPERADMIN.
 */
export async function getAuditLogTableData(
  query: AuditLogQueryInput
): Promise<AuditLogTableResult> {
  const { rows, totalCount, actions } = await findAuditLogsPaginated(query);

  return {
    items: rows.map((row) => ({
      id: row.id,
      action: row.action,
      targetType: row.targetType,
      targetId: row.targetId,
      details: row.details,
      createdAt: row.createdAt.toISOString(),
      user: row.user,
      pendaftar: row.pendaftar,
    })),
    totalCount,
    availableActions: actions,
  };
}
