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
  advanceStageBatchTx,
  createVerifikasiAuditLog,
  deletePendaftarRecord,
  findAcceptedPendaftarForExport,
  findAuditLogsPaginated,
  findDashboardSummary,
  findDokumenByIdForAdmin,
  findGelombangOptions,
  findPendaftarByIdForAdmin,
  findPendaftarPaginated,
  findPendaftarsByIdsForWorkflow,
  findPenanggungJawabOptions,
  lockWaveAndCountQuotaTx,
  runInTransaction,
  submitPendaftarBatchTx,
  updateDokumenStatusRecord,
  updatePendaftarStatusRecord,
  type AdminPendaftarRecord,
  type GelombangOptionRecord,
  type PenanggungJawabOptionRecord,
} from "@/features/verifikasi/repository";
import type {
  AuditLogQueryInput,
  BulkAdvanceStageInput,
  PendaftarFilterQueryInput,
  SubmitPendaftarToVerifikatorInput,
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
  lakiLaki: number;
  perempuan: number;
  diterimaLakiLaki: number;
  diterimaPerempuan: number;
  draft: number;
  menungguVerifikasi: number;
  perluPerbaikan: number;
  terverifikasi: number;
  diterima: number;
  ditolak: number;
  sudahDaftarUlang: number;
  sudahKelas: number;
  totalKuotaAktif: number;
  totalSisaKuotaAktif: number;
  waves: DashboardQuotaWaveItem[];
  teacherBreakdown: Array<{
    key: string;
    label: string;
    roleLabel: string;
    total: number;
    diterima: number;
  }>;
  recentPendaftars: Array<{
    id: string;
    nomorPendaftaran: string;
    namaLengkap: string;
    jenisKelamin: JenisKelamin;
    status: StatusPendaftaran;
    createdAt: string;
    gelombangNama: string;
    penanggungJawabName: string | null;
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
  penanggungJawabId: string | null;
  penanggungJawabName: string | null;
  penanggungJawabRoleLabel: string | null;
  submittedAt: string | null;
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
  penanggungJawabOptions: PenanggungJawabOptionRecord[];
}

export interface SubmitToVerifikatorResult {
  submittedCount: number;
  skippedCount: number;
}

export interface BulkAdvanceStageResult {
  updatedCount: number;
  skippedCount: number;
  targetStatus: "TERVERIFIKASI" | "DITERIMA";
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
    penanggungJawabId: record.penanggungJawabId,
    penanggungJawabName: record.penanggungJawab?.name ?? null,
    penanggungJawabRoleLabel: record.penanggungJawab
      ? record.penanggungJawab.role === "SUPERADMIN"
        ? "Superadmin"
        : record.penanggungJawab.rolePanitia?.nama ?? "Panitia"
      : null,
    submittedAt: record.submittedAt ? record.submittedAt.toISOString() : null,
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
export async function getDashboardStats(
  scopeUserId?: string
): Promise<DashboardStatsData> {
  const summary = await findDashboardSummary(scopeUserId);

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
    lakiLaki: summary.lakiLaki,
    perempuan: summary.perempuan,
    diterimaLakiLaki: summary.diterimaLakiLaki,
    diterimaPerempuan: summary.diterimaPerempuan,
    draft: summary.draft,
    menungguVerifikasi: summary.menungguVerifikasi,
    perluPerbaikan: summary.perluPerbaikan,
    terverifikasi: summary.terverifikasi,
    diterima: summary.diterima,
    ditolak: summary.ditolak,
    sudahDaftarUlang: summary.sudahDaftarUlang,
    sudahKelas: summary.sudahKelas,
    totalKuotaAktif,
    totalSisaKuotaAktif,
    waves,
    teacherBreakdown: summary.teacherBreakdown,
    recentPendaftars: summary.recentPendaftars.map((item) => ({
      id: item.id,
      nomorPendaftaran: item.nomorPendaftaran,
      namaLengkap: item.namaLengkap,
      jenisKelamin: item.jenisKelamin,
      status: item.status,
      createdAt: item.createdAt.toISOString(),
      gelombangNama: item.gelombang.nama,
      penanggungJawabName: item.penanggungJawab?.name ?? null,
    })),
  };
}

/**
 * Mengambil data tabel pendaftar server-side beserta daftar opsi gelombang & penanggung jawab.
 */
export async function getPendaftarTableData(
  query: PendaftarFilterQueryInput,
  scopeUserId?: string
): Promise<PendaftarTableResult> {
  const [{ rows, totalCount }, gelombangOptions, penanggungJawabOptions] =
    await Promise.all([
      findPendaftarPaginated(query, scopeUserId),
      findGelombangOptions(),
      scopeUserId ? Promise.resolve([]) : findPenanggungJawabOptions(),
    ]);

  return {
    items: rows.map(toAdminPendaftarItem),
    totalCount,
    gelombangOptions,
    penanggungJawabOptions,
  };
}

/**
 * Mengajukan siswa berstatus DRAFT / PERLU_PERBAIKAN oleh Guru Penanggung Jawab ke Tim Verifikator.
 */
export async function submitPendaftarToVerifikator(
  input: SubmitPendaftarToVerifikatorInput,
  actor: { id: string; canViewAll: boolean }
): Promise<SubmitToVerifikatorResult> {
  const targets = await findPendaftarsByIdsForWorkflow(input.pendaftarIds);
  if (targets.length === 0) {
    throw new Error("Data calon murid yang dipilih tidak ditemukan.");
  }

  if (!actor.canViewAll) {
    const unauthorized = targets.find(
      (item) => item.penanggungJawabId !== actor.id
    );
    if (unauthorized) {
      throw new Error(
        `Anda hanya dapat mengajukan siswa tanggung jawab Anda sendiri (${unauthorized.namaLengkap} bukan inputan Anda).`
      );
    }
  }

  const eligible = targets.filter(
    (item) => item.status === "DRAFT" || item.status === "PERLU_PERBAIKAN"
  );
  if (eligible.length === 0) {
    throw new Error(
      "Hanya siswa berstatus Draft atau Perlu Perbaikan yang dapat diajukan ke Tim Verifikator."
    );
  }

  const eligibleIds = eligible.map((item) => item.id);
  const now = new Date();

  await runInTransaction(async (tx) => {
    await submitPendaftarBatchTx(tx, {
      ids: eligibleIds,
      actorUserId: actor.id,
      submittedAt: now,
      assignOwnerIfNull: !actor.canViewAll,
    });

    await createVerifikasiAuditLog(tx, {
      userId: actor.id,
      action: "SUBMIT_TO_VERIFIKATOR",
      targetType: "PENDAFTAR",
      targetId: eligibleIds.length === 1 ? eligibleIds[0] : "BATCH_SUBMIT",
      pendaftarId: eligibleIds.length === 1 ? eligibleIds[0] : null,
      details: {
        submittedCount: eligibleIds.length,
        skippedCount: targets.length - eligibleIds.length,
        nomorPendaftaran: eligible.map((item) => item.nomorPendaftaran).slice(0, 50),
      },
    });
  });

  return {
    submittedCount: eligibleIds.length,
    skippedCount: targets.length - eligibleIds.length,
  };
}

/**
 * Melanjutkan siswa valid ke tahap berikutnya (TERVERIFIKASI atau DITERIMA) secara massal oleh Tim Verifikator.
 */
export async function bulkAdvancePendaftarStage(
  input: BulkAdvanceStageInput,
  actorUserId: string
): Promise<BulkAdvanceStageResult> {
  const targets = await findPendaftarsByIdsForWorkflow(input.pendaftarIds);
  if (targets.length === 0) {
    throw new Error("Data calon murid yang dipilih tidak ditemukan.");
  }

  const eligible = targets.filter((item) => item.status !== "DRAFT");
  if (eligible.length === 0) {
    throw new Error(
      "Siswa berstatus Draft belum diajukan oleh Guru Penginput. Tunggu pengajuan guru terlebih dahulu."
    );
  }

  const targetIds = eligible.map((item) => item.id);
  const skippedCount = targets.length - eligible.length;
  const rejectedCountByWave = new Map<string, { nama: string; count: number }>();
  for (const item of eligible) {
    if (item.status === "DITOLAK") {
      const curr = rejectedCountByWave.get(item.gelombangId) ?? {
        nama: item.gelombang.nama,
        count: 0,
      };
      curr.count += 1;
      rejectedCountByWave.set(item.gelombangId, curr);
    }
  }

  const now = new Date();

  await runInTransaction(async (tx) => {
    for (const [gelombangId, info] of rejectedCountByWave.entries()) {
      const { kuota, terisi } = await lockWaveAndCountQuotaTx(tx, gelombangId);
      if (terisi + info.count > kuota) {
        throw new Error(
          `Kuota ${info.nama} (${kuota} murid) tidak mencukupi untuk mengaktifkan kembali ${info.count} pendaftar.`
        );
      }
    }

    await advanceStageBatchTx(tx, {
      ids: targetIds,
      targetStatus: input.targetStatus,
      verifiedById: actorUserId,
      verifiedAt: now,
    });

    await createVerifikasiAuditLog(tx, {
      userId: actorUserId,
      action: "BULK_ADVANCE_STAGE",
      targetType: "PENDAFTAR",
      targetId: targetIds.length === 1 ? targetIds[0] : "BATCH_ADVANCE",
      pendaftarId: targetIds.length === 1 ? targetIds[0] : null,
      details: {
        targetStatus: input.targetStatus,
        updatedCount: targetIds.length,
        skippedCount,
        nomorPendaftaran: eligible.map((item) => item.nomorPendaftaran).slice(0, 50),
      },
    });
  });

  return {
    updatedCount: targetIds.length,
    skippedCount,
    targetStatus: input.targetStatus,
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

  const isReactivatingFromRejected =
    existing.status === "DITOLAK" && input.status !== "DITOLAK";

  const updated = await runInTransaction(async (tx) => {
    if (isReactivatingFromRejected) {
      const { kuota, terisi } = await lockWaveAndCountQuotaTx(
        tx,
        existing.gelombang.id
      );
      if (terisi >= kuota) {
        throw new Error(
          `Kuota ${existing.gelombang.nama} (${kuota} murid) sudah penuh sehingga pendaftar ditolak tidak dapat diaktifkan kembali.`
        );
      }
    }

    const isResetToPending =
      input.status === "DRAFT" || input.status === "MENUNGGU_VERIFIKASI";

    const record = await updatePendaftarStatusRecord(tx, {
      pendaftarId: existing.id,
      status: input.status,
      catatanVerifikasi: normalizedNote,
      verifiedById: isResetToPending ? null : actorUserId,
      verifiedAt: isResetToPending ? null : new Date(),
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
    mimeType: updated.mimeType,
    ukuranByte: updated.ukuranByte,
    status: updated.status,
    catatan: updated.catatan,
  };
}

/**
 * Menghapus data pendaftar beserta cleanup folder/file Google Drive dan mencatat ke AuditLog.
 * Menghapus record DB secara transaksional terlebih dahulu agar tidak terjadi inkonsistensi DB-Drive.
 */
export async function deletePendaftar(
  pendaftarId: string,
  actorUserId: string,
  canViewAll = true
): Promise<void> {
  const existing = await findPendaftarByIdForAdmin(pendaftarId);
  if (!existing) {
    throw new Error("Data pendaftar tidak ditemukan.");
  }

  if (!canViewAll && existing.penanggungJawab?.id !== actorUserId) {
    throw new Error(
      "Akses ditolak. Anda hanya berhak menghapus data pendaftar tanggung jawab Anda sendiri."
    );
  }

  const realDriveFileIds = existing.dokumen
    .map((doc) => doc.driveFileId)
    .filter((id) => Boolean(id) && !id.startsWith("SIMULASI_"));

  const realDriveFolderId =
    existing.driveFolderId && !existing.driveFolderId.startsWith("SIMULASI_")
      ? existing.driveFolderId
      : null;

  const isOnlySimulation =
    realDriveFileIds.length === 0 && !realDriveFolderId;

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
        driveCleanupMode: isOnlySimulation
          ? "SKIPPED_SIMULATION"
          : "CLEANUP_GOOGLE_DRIVE",
      },
    });

    await deletePendaftarRecord(tx, existing.id);
  });

  if (!isOnlySimulation) {
    const fileDeletions = await Promise.allSettled(
      realDriveFileIds.map((fileId) => deleteFileFromDrive(fileId))
    );
    for (const res of fileDeletions) {
      if (res.status === "rejected") {
        console.error("[deletePendaftar] Gagal menghapus file Drive:", res.reason);
      }
    }

    if (realDriveFolderId) {
      try {
        await deleteFileFromDrive(realDriveFolderId);
      } catch (err: unknown) {
        console.error(
          "[deletePendaftar] Gagal menghapus folder Google Drive:",
          err
        );
      }
    }
  }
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
 * yang rapi untuk kebutuhan import EMIS Kemenag / RDM, sekaligus mencatat AuditLog.
 */
export async function generateAcceptedPendaftarExcelBuffer(
  gelombangId?: string,
  actorUserId?: string,
  kelas?: string,
  lembaga?: string,
  scopeUserId?: string
): Promise<{ buffer: Buffer; filename: string; totalRows: number }> {
  const normalizedGelombangId = gelombangId?.trim() || undefined;
  const normalizedKelas = kelas?.trim() || undefined;
  const normalizedLembaga = lembaga?.trim() || undefined;
  const rows = await findAcceptedPendaftarForExport(
    normalizedGelombangId,
    normalizedKelas,
    normalizedLembaga,
    scopeUserId
  );

  const lembagaHeading =
    normalizedLembaga === "MI_01"
      ? "MI BUSTANUL HUDA 01 DAWUHAN"
      : normalizedLembaga === "MI_02"
        ? "MI BUSTANUL HUDA 02 DAWUHAN"
        : normalizedLembaga === "UNASSIGNED"
          ? "BELUM DITETAPKAN LEMBAGA"
          : "MI BUSTANUL HUDA DAWUHAN (GABUNGAN)";

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "SPMB MI Bustanul Huda Dawuhan";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Siswa Diterima (EMIS-RDM)", {
    views: [{ state: "frozen", ySplit: 4 }],
  });

  // Judul Laporan
  const titleCell = sheet.getCell("A1");
  titleCell.value =
    `DATA CALON MURID BARU DITERIMA (FORMAT EMIS 4.0 & KARTU KELUARGA) - ${lembagaHeading}`;
  titleCell.font = { bold: true, size: 13, color: { argb: "FF0F172A" } };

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
    "Lembaga Tujuan (Pasca-MATSAMA)",
    "NIS Lokal Madrasah",
    "Kelas / Rombel",
    "Status Daftar Ulang",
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
    "Pendidikan Wali",
    "Pekerjaan Wali",
    "Penghasilan Wali",
    "No. HP / WhatsApp",
    "Email Orang Tua",
    "Tanggal Daftar",
  ];

  sheet.mergeCells(1, 1, 1, headers.length);
  sheet.mergeCells(2, 1, 2, headers.length);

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
    2, 4, 10, 11, 12, 13, 27, 28, 30, 31, 36, 40, 48, 55, 60,
  ]);

  rows.forEach((item, index) => {
    const lembagaLabel =
      item.lembagaTujuan === "MI_01"
        ? "MI Bustanul Huda 01 Dawuhan"
        : item.lembagaTujuan === "MI_02"
          ? "MI Bustanul Huda 02 Dawuhan"
          : "Belum Ditetapkan";

    const rowValues = [
      index + 1,
      item.nomorPendaftaran,
      lembagaLabel,
      item.nisMadrasah ?? "-",
      item.kelasPenempatan ?? "-",
      item.isDaftarUlang ? "Sudah Daftar Ulang" : "Belum Daftar Ulang",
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
      item.pendidikanWali ?? "-",
      item.pekerjaanWali ?? "-",
      item.penghasilanWali ?? "-",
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
  const lembagaTag =
    normalizedLembaga && normalizedLembaga !== "ALL"
      ? `_${normalizedLembaga.replace(/[^A-Za-z0-9_-]/g, "")}`
      : "";
  const kelasTag =
    normalizedKelas && normalizedKelas !== "ALL"
      ? `_Kelas_${normalizedKelas.replace(/[^A-Za-z0-9_-]/g, "")}`
      : "";
  const filename = `SPMB_Diterima_MI_Bustanul_Huda${lembagaTag}${kelasTag}_${dateStamp}.xlsx`;

  if (actorUserId) {
    await runInTransaction(async (tx) => {
      await createVerifikasiAuditLog(tx, {
        userId: actorUserId,
        action: "EXPORT_EXCEL_DITERIMA",
        targetType: "EXPORT_EXCEL",
        targetId: normalizedGelombangId ?? "ALL",
        pendaftarId: null,
        details: {
          filename,
          gelombangFilter: normalizedGelombangId ?? "ALL",
          lembagaFilter: normalizedLembaga ?? "ALL",
          kelasFilter: normalizedKelas ?? "ALL",
          totalRows: rows.length,
        },
      });
    });
  }

  return {
    buffer,
    filename,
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
