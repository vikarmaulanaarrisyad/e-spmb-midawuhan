import type { JenisKelamin, LembagaTujuan } from "@/generated/prisma/client";
import {
  createDiterimaAuditLogTx,
  findActiveGuruOptionsForRuangTes,
  findConflictingNisOwnerTx,
  findConflictingNoPesertaTesOwnerTx,
  findDiterimaById,
  findDiterimaByScopeForBatch,
  findDiterimaForPrint,
  findDiterimaPaginated,
  findDiterimaSummary,
  findExistingRoomOccupancyTx,
  findMaxNisSuffixByPrefixTx,
  findMaxNoPesertaTesSuffixByPrefixTx,
  replaceRuangTesPengawasTx,
  runInTransaction,
  toggleSinglePerlengkapanFieldTx,
  updateSingleDiterimaTx,
  type DiterimaDbRecord,
  type DiterimaSummaryRecord,
  type RuangTesGuruOptionRecord,
} from "@/features/diterima/repository";
import type {
  AutoAssignPengawasValues,
  BulkProcessDiterimaValues,
  DiterimaFilterQueryValues,
  SaveRuangTesPengawasValues,
  TogglePerlengkapanItemInput,
  UpdateSingleDiterimaValues,
} from "@/features/diterima/schema";

export interface DiterimaItem {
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
  namaIbu: string;
  noHpWa: string;
  penanggungJawabName: string | null;
  isDaftarUlang: boolean;
  tanggalDaftarUlang: string | null;
  lembagaTujuan: LembagaTujuan | null;
  kelasPenempatan: string | null;
  nisMadrasah: string | null;
  catatanDaftarUlang: string | null;
  dapatSeragamSekolah: boolean;
  dapatKerudung: boolean;
  dapatBahanSeragam: boolean;
  ukuranSeragam: string | null;
  tanggalAmbilPerlengkapan: string | null;
  catatanPerlengkapan: string | null;
  ruangTesAkademik: string | null;
  noPesertaTes: string | null;
  jadwalTesAkademik: string | null;
  catatanTesAkademik: string | null;
  verifiedAt: string | null;
  createdAt: string;
  whatsappAcceptanceUrl: string;
}

export interface DiterimaTableResult {
  items: DiterimaItem[];
  totalCount: number;
  summary: DiterimaSummaryRecord;
  guruOptions: RuangTesGuruOptionRecord[];
  gelombangOptions: Array<{
    id: string;
    nama: string;
    tahunAjaran: string;
    isActive: boolean;
  }>;
}

export interface BulkDiterimaResult {
  updatedCount: number;
  skippedCount: number;
  message: string;
}

function normalizeWhatsappTarget(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, "");
  if (digits.startsWith("62")) {
    return digits;
  }
  if (digits.startsWith("0")) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith("8")) {
    return `62${digits}`;
  }
  return digits;
}

export function buildWhatsappDiterimaLink(input: {
  noHpWa: string;
  namaLengkap: string;
  nomorPendaftaran: string;
  tahunAjaran: string;
  isDaftarUlang: boolean;
  lembagaTujuan?: LembagaTujuan | null;
  kelasPenempatan: string | null;
  nisMadrasah: string | null;
  ruangTesAkademik?: string | null;
  noPesertaTes?: string | null;
  jadwalTesAkademik?: string | null;
}): string {
  const phone = normalizeWhatsappTarget(input.noHpWa);
  const lembagaLabel =
    input.lembagaTujuan === "MI_01"
      ? "MI Bustanul Huda 01 Dawuhan"
      : input.lembagaTujuan === "MI_02"
        ? "MI Bustanul Huda 02 Dawuhan"
        : null;
  const lines = [
    `Assalamu'alaikum Warahmatullahi Wabarakatuh.`,
    `Yth. Bapak/Ibu Wali Murid dari *${input.namaLengkap}*,`,
    ``,
    `Alhamdulillah, ananda dinyatakan *DITERIMA* sebagai Murid Baru MI Bustanul Huda Dawuhan Tahun Ajaran ${input.tahunAjaran}.`,
    `• No. Pendaftaran: *${input.nomorPendaftaran}*`,
    `• Status Daftar Ulang: *${
      input.isDaftarUlang ? "Sudah Daftar Ulang" : "Menunggu Daftar Ulang"
    }*`,
  ];

  if (input.ruangTesAkademik) {
    lines.push(
      `• Ruang Tes Akademik: *${input.ruangTesAkademik}*${
        input.noPesertaTes ? ` (No. Peserta: ${input.noPesertaTes})` : ""
      }`
    );
    if (input.jadwalTesAkademik) {
      lines.push(`• Jadwal Tes Akademik: *${input.jadwalTesAkademik}*`);
    }
  }
  if (lembagaLabel) {
    lines.push(`• Penempatan Lembaga: *${lembagaLabel}*`);
  }
  if (input.kelasPenempatan) {
    lines.push(`• Penempatan Kelas / Rombel: *${input.kelasPenempatan}*`);
  }
  if (input.nisMadrasah) {
    lines.push(`• NIS Lokal Madrasah: *${input.nisMadrasah}*`);
  }

  if (!input.isDaftarUlang) {
    lines.push(
      ``,
      `Mohon kehadiran Bapak/Ibu di sekretariat madrasah untuk menyelesaikan proses Daftar Ulang, pengukuran seragam, dan verifikasi berkas fisik.`
    );
  } else {
    lines.push(
      ``,
      `Terima kasih telah menyelesaikan proses Daftar Ulang. Informasi jadwal masuk dan MPLS/MATSAMA akan disampaikan oleh wali kelas.`
    );
  }

  lines.push(``, `Panitia SPMB MI Bustanul Huda Dawuhan`);

  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join("\n"))}`;
}

function toDiterimaItem(record: DiterimaDbRecord): DiterimaItem {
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
    namaIbu: record.namaIbu,
    noHpWa: record.noHpWa,
    penanggungJawabName: record.penanggungJawab?.name ?? null,
    isDaftarUlang: record.isDaftarUlang,
    tanggalDaftarUlang: record.tanggalDaftarUlang?.toISOString() ?? null,
    lembagaTujuan: record.lembagaTujuan,
    kelasPenempatan: record.kelasPenempatan,
    nisMadrasah: record.nisMadrasah,
    catatanDaftarUlang: record.catatanDaftarUlang,
    dapatSeragamSekolah: record.dapatSeragamSekolah,
    dapatKerudung: record.dapatKerudung,
    dapatBahanSeragam: record.dapatBahanSeragam,
    ukuranSeragam: record.ukuranSeragam,
    tanggalAmbilPerlengkapan:
      record.tanggalAmbilPerlengkapan?.toISOString() ?? null,
    catatanPerlengkapan: record.catatanPerlengkapan,
    ruangTesAkademik: record.ruangTesAkademik,
    noPesertaTes: record.noPesertaTes,
    jadwalTesAkademik: record.jadwalTesAkademik,
    catatanTesAkademik: record.catatanTesAkademik,
    verifiedAt: record.verifiedAt?.toISOString() ?? null,
    createdAt: record.createdAt.toISOString(),
    whatsappAcceptanceUrl: buildWhatsappDiterimaLink({
      noHpWa: record.noHpWa,
      namaLengkap: record.namaLengkap,
      nomorPendaftaran: record.nomorPendaftaran,
      tahunAjaran: record.gelombang.tahunAjaran,
      isDaftarUlang: record.isDaftarUlang,
      lembagaTujuan: record.lembagaTujuan,
      kelasPenempatan: record.kelasPenempatan,
      nisMadrasah: record.nisMadrasah,
      ruangTesAkademik: record.ruangTesAkademik,
      noPesertaTes: record.noPesertaTes,
      jadwalTesAkademik: record.jadwalTesAkademik,
    }),
  };
}

function nullableStr(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Mengambil tabel server-side dan statistik murid berstatus `DITERIMA`.
 */
export async function getDiterimaTableData(
  query: DiterimaFilterQueryValues,
  scopeUserId?: string
): Promise<DiterimaTableResult> {
  const [{ rows, totalCount, gelombangOptions }, summary, guruOptions] =
    await Promise.all([
      findDiterimaPaginated(query, scopeUserId),
      findDiterimaSummary(scopeUserId),
      findActiveGuruOptionsForRuangTes(),
    ]);

  return {
    items: rows.map(toDiterimaItem),
    totalCount,
    summary,
    guruOptions,
    gelombangOptions,
  };
}

/**
 * Mengambil seluruh murid berstatus `DITERIMA` yang cocok dengan filter (maks 500) untuk dicetak.
 */
export async function getDiterimaPrintableList(
  query: DiterimaFilterQueryValues,
  orderByRuang: boolean,
  scopeUserId?: string
): Promise<DiterimaItem[]> {
  const rows = await findDiterimaForPrint(query, scopeUserId, orderByRuang);
  return rows.map(toDiterimaItem);
}

/**
 * Memperbarui data pasca-diterima (Daftar Ulang, Kelas, NIS, & Ceklis Perlengkapan) untuk 1 murid.
 */
export async function updateSingleDiterima(
  input: UpdateSingleDiterimaValues,
  actorUserId: string
): Promise<DiterimaItem> {
  const existing = await findDiterimaById(input.pendaftarId);
  if (!existing) {
    throw new Error("Data murid diterima tidak ditemukan.");
  }

  const nextTanggalDaftarUlang = input.isDaftarUlang
    ? existing.tanggalDaftarUlang ?? new Date()
    : null;

  const hasAnyPerlengkapan =
    input.dapatSeragamSekolah ||
    input.dapatKerudung ||
    input.dapatBahanSeragam;
  const nextTanggalAmbil = hasAnyPerlengkapan
    ? existing.tanggalAmbilPerlengkapan ?? new Date()
    : null;

  const nextLembagaTujuan: LembagaTujuan | null =
    input.lembagaTujuan === "MI_01" || input.lembagaTujuan === "MI_02"
      ? input.lembagaTujuan
      : null;

  const normalizedNis = nullableStr(input.nisMadrasah);
  let normalizedNoPeserta = nullableStr(input.noPesertaTes);
  const normalizedRuang = nullableStr(input.ruangTesAkademik);
  const section = input.updateSection ?? "ALL";

  const updated = await runInTransaction(async (tx) => {
    if (section === "PENEMPATAN" || section === "ALL") {
      if (normalizedNis) {
        const conflict = await findConflictingNisOwnerTx(
          tx,
          normalizedNis,
          existing.id
        );
        if (conflict) {
          throw new Error(
            `NIS Lokal "${normalizedNis}" sudah digunakan oleh murid lain (${conflict.namaLengkap}).`
          );
        }
      }
    }

    if (section === "RUANG_TES" || section === "ALL") {
      if (section === "RUANG_TES" && normalizedRuang && !normalizedNoPeserta) {
        if (existing.noPesertaTes && existing.noPesertaTes.trim().length > 0) {
          normalizedNoPeserta = existing.noPesertaTes;
        } else {
          const maxSuffix = await findMaxNoPesertaTesSuffixByPrefixTx(
            tx,
            "TA-"
          );
          normalizedNoPeserta = `TA-${String(maxSuffix + 1).padStart(3, "0")}`;
        }
      }
      if (normalizedNoPeserta) {
        const conflictPeserta = await findConflictingNoPesertaTesOwnerTx(
          tx,
          normalizedNoPeserta,
          existing.id
        );
        if (conflictPeserta) {
          throw new Error(
            `Nomor Peserta Tes "${normalizedNoPeserta}" sudah digunakan oleh murid lain (${conflictPeserta.namaLengkap}).`
          );
        }
      }
    }

    const record = await updateSingleDiterimaTx(tx, {
      pendaftarId: existing.id,
      updateSection: section,
      isDaftarUlang: input.isDaftarUlang,
      tanggalDaftarUlang: nextTanggalDaftarUlang,
      lembagaTujuan: nextLembagaTujuan,
      kelasPenempatan: nullableStr(input.kelasPenempatan),
      nisMadrasah: normalizedNis,
      catatanDaftarUlang: nullableStr(input.catatanDaftarUlang),
      dapatSeragamSekolah: input.dapatSeragamSekolah,
      dapatKerudung: input.dapatKerudung,
      dapatBahanSeragam: input.dapatBahanSeragam,
      ukuranSeragam: nullableStr(input.ukuranSeragam),
      tanggalAmbilPerlengkapan: nextTanggalAmbil,
      catatanPerlengkapan: nullableStr(input.catatanPerlengkapan),
      ruangTesAkademik: normalizedRuang,
      noPesertaTes: normalizedNoPeserta,
      jadwalTesAkademik: nullableStr(input.jadwalTesAkademik),
      catatanTesAkademik: nullableStr(input.catatanTesAkademik),
    });

    const auditAction =
      section === "DAFTAR_ULANG"
        ? "UPDATE_DAFTAR_ULANG_DITERIMA"
        : section === "PERLENGKAPAN"
          ? "UPDATE_PERLENGKAPAN_DITERIMA"
          : section === "RUANG_TES"
            ? "UPDATE_RUANG_TES_DITERIMA"
            : section === "PENEMPATAN"
              ? "UPDATE_PENEMPATAN_SEKOLAH"
              : "UPDATE_PASCA_DITERIMA";

    await createDiterimaAuditLogTx(tx, {
      userId: actorUserId,
      action: auditAction,
      targetId: existing.id,
      pendaftarId: existing.id,
      details: {
        section,
        nomorPendaftaran: existing.nomorPendaftaran,
        namaLengkap: existing.namaLengkap,
        ...(section === "DAFTAR_ULANG" || section === "ALL"
          ? {
              isDaftarUlang: input.isDaftarUlang,
              catatanDaftarUlang: nullableStr(input.catatanDaftarUlang),
            }
          : {}),
        ...(section === "PERLENGKAPAN" || section === "ALL"
          ? {
              dapatSeragamSekolah: input.dapatSeragamSekolah,
              dapatKerudung: input.dapatKerudung,
              dapatBahanSeragam: input.dapatBahanSeragam,
              ukuranSeragam: nullableStr(input.ukuranSeragam),
              catatanPerlengkapan: nullableStr(input.catatanPerlengkapan),
            }
          : {}),
        ...(section === "RUANG_TES" || section === "ALL"
          ? {
              ruangTesAkademik: nullableStr(input.ruangTesAkademik),
              noPesertaTes: normalizedNoPeserta,
              jadwalTesAkademik: nullableStr(input.jadwalTesAkademik),
              catatanTesAkademik: nullableStr(input.catatanTesAkademik),
            }
          : {}),
        ...(section === "PENEMPATAN" || section === "ALL"
          ? {
              lembagaTujuan: nextLembagaTujuan,
              kelasPenempatan: nullableStr(input.kelasPenempatan),
              nisMadrasah: normalizedNis,
            }
          : {}),
      },
    });

    return record;
  });

  return toDiterimaItem(updated);
}

/**
 * Mengubah status 1 item ceklis perlengkapan (Seragam / Kerudung / Bahan) secara cepat dari tabel.
 */
export async function togglePerlengkapanItem(
  input: TogglePerlengkapanItemInput,
  actorUserId: string
): Promise<DiterimaItem> {
  const existing = await findDiterimaById(input.pendaftarId);
  if (!existing) {
    throw new Error("Data murid diterima tidak ditemukan.");
  }

  const now = new Date();
  const updated = await runInTransaction(async (tx) => {
    const record = await toggleSinglePerlengkapanFieldTx(tx, {
      pendaftarId: existing.id,
      item: input.item,
      value: input.value,
      now,
    });

    await createDiterimaAuditLogTx(tx, {
      userId: actorUserId,
      action: "TOGGLE_PERLENGKAPAN_REGISTRASI",
      targetId: existing.id,
      pendaftarId: existing.id,
      details: {
        nomorPendaftaran: existing.nomorPendaftaran,
        namaLengkap: existing.namaLengkap,
        item: input.item,
        value: input.value,
      },
    });

    return record;
  });

  return toDiterimaItem(updated);
}

/**
 * Menjalankan aksi massal pasca-diterima (Daftar Ulang, Bagi Kelas Otomatis, Generate NIS Madrasah).
 */
export async function bulkProcessDiterima(
  input: BulkProcessDiterimaValues,
  actorUserId: string,
  scopeUserId?: string
): Promise<BulkDiterimaResult> {
  const targets = await findDiterimaByScopeForBatch({
    targetScope: input.targetScope,
    pendaftarIds: input.pendaftarIds,
    gelombangId: input.gelombangId,
    scopeUserId,
  });
  if (targets.length === 0) {
    throw new Error(
      input.targetScope === "UNASSIGNED_RUANG"
        ? "Seluruh murid diterima saat ini sudah mendapatkan ruang tes akademik."
        : "Tidak ada murid berstatus Diterima yang cocok dengan pilihan Anda."
    );
  }

  const targetIds = targets.map((item) => item.id);
  const now = new Date();

  if (input.action === "MARK_DAFTAR_ULANG") {
    await runInTransaction(async (tx) => {
      await tx.pendaftar.updateMany({
        where: { id: { in: targetIds } },
        data: { isDaftarUlang: true },
      });
      await tx.pendaftar.updateMany({
        where: { id: { in: targetIds }, tanggalDaftarUlang: null },
        data: { tanggalDaftarUlang: now },
      });
      await createDiterimaAuditLogTx(tx, {
        userId: actorUserId,
        action: "BULK_MARK_DAFTAR_ULANG",
        targetId: "BATCH_DAFTAR_ULANG",
        details: { updatedCount: targetIds.length },
      });
    });

    return {
      updatedCount: targetIds.length,
      skippedCount: 0,
      message: `${targetIds.length} murid ditandai Sudah Daftar Ulang.`,
    };
  }

  if (input.action === "UNMARK_DAFTAR_ULANG") {
    await runInTransaction(async (tx) => {
      await tx.pendaftar.updateMany({
        where: { id: { in: targetIds } },
        data: { isDaftarUlang: false, tanggalDaftarUlang: null },
      });
      await createDiterimaAuditLogTx(tx, {
        userId: actorUserId,
        action: "BULK_UNMARK_DAFTAR_ULANG",
        targetId: "BATCH_DAFTAR_ULANG",
        details: { updatedCount: targetIds.length },
      });
    });

    return {
      updatedCount: targetIds.length,
      skippedCount: 0,
      message: `Status daftar ulang ${targetIds.length} murid dibatalkan menjadi Belum Daftar Ulang.`,
    };
  }

  if (input.action === "MARK_ALL_PERLENGKAPAN") {
    await runInTransaction(async (tx) => {
      await tx.pendaftar.updateMany({
        where: { id: { in: targetIds } },
        data: {
          dapatSeragamSekolah: true,
          dapatKerudung: true,
          dapatBahanSeragam: true,
        },
      });
      await tx.pendaftar.updateMany({
        where: { id: { in: targetIds }, tanggalAmbilPerlengkapan: null },
        data: { tanggalAmbilPerlengkapan: now },
      });
      await createDiterimaAuditLogTx(tx, {
        userId: actorUserId,
        action: "BULK_MARK_ALL_PERLENGKAPAN",
        targetId: "BATCH_PERLENGKAPAN",
        details: { updatedCount: targetIds.length },
      });
    });

    return {
      updatedCount: targetIds.length,
      skippedCount: 0,
      message: `${targetIds.length} murid ditandai sudah menerima seluruh perlengkapan (Seragam, Kerudung & Bahan).`,
    };
  }

  if (input.action === "MARK_SERAGAM") {
    await runInTransaction(async (tx) => {
      await tx.pendaftar.updateMany({
        where: { id: { in: targetIds } },
        data: { dapatSeragamSekolah: true },
      });
      await tx.pendaftar.updateMany({
        where: { id: { in: targetIds }, tanggalAmbilPerlengkapan: null },
        data: { tanggalAmbilPerlengkapan: now },
      });
      await createDiterimaAuditLogTx(tx, {
        userId: actorUserId,
        action: "BULK_MARK_SERAGAM",
        targetId: "BATCH_PERLENGKAPAN",
        details: { updatedCount: targetIds.length },
      });
    });

    return {
      updatedCount: targetIds.length,
      skippedCount: 0,
      message: `${targetIds.length} murid ditandai sudah menerima Seragam Sekolah.`,
    };
  }

  if (input.action === "MARK_KERUDUNG") {
    await runInTransaction(async (tx) => {
      await tx.pendaftar.updateMany({
        where: { id: { in: targetIds } },
        data: { dapatKerudung: true },
      });
      await tx.pendaftar.updateMany({
        where: { id: { in: targetIds }, tanggalAmbilPerlengkapan: null },
        data: { tanggalAmbilPerlengkapan: now },
      });
      await createDiterimaAuditLogTx(tx, {
        userId: actorUserId,
        action: "BULK_MARK_KERUDUNG",
        targetId: "BATCH_PERLENGKAPAN",
        details: { updatedCount: targetIds.length },
      });
    });

    return {
      updatedCount: targetIds.length,
      skippedCount: 0,
      message: `${targetIds.length} murid ditandai sudah menerima Kerudung.`,
    };
  }

  if (input.action === "MARK_BAHAN") {
    await runInTransaction(async (tx) => {
      await tx.pendaftar.updateMany({
        where: { id: { in: targetIds } },
        data: { dapatBahanSeragam: true },
      });
      await tx.pendaftar.updateMany({
        where: { id: { in: targetIds }, tanggalAmbilPerlengkapan: null },
        data: { tanggalAmbilPerlengkapan: now },
      });
      await createDiterimaAuditLogTx(tx, {
        userId: actorUserId,
        action: "BULK_MARK_BAHAN",
        targetId: "BATCH_PERLENGKAPAN",
        details: { updatedCount: targetIds.length },
      });
    });

    return {
      updatedCount: targetIds.length,
      skippedCount: 0,
      message: `${targetIds.length} murid ditandai sudah menerima Bahan Seragam.`,
    };
  }

  if (input.action === "RESET_PERLENGKAPAN") {
    await runInTransaction(async (tx) => {
      await tx.pendaftar.updateMany({
        where: { id: { in: targetIds } },
        data: {
          dapatSeragamSekolah: false,
          dapatKerudung: false,
          dapatBahanSeragam: false,
          tanggalAmbilPerlengkapan: null,
        },
      });
      await createDiterimaAuditLogTx(tx, {
        userId: actorUserId,
        action: "BULK_RESET_PERLENGKAPAN",
        targetId: "BATCH_PERLENGKAPAN",
        details: { updatedCount: targetIds.length },
      });
    });

    return {
      updatedCount: targetIds.length,
      skippedCount: 0,
      message: `Ceklis perlengkapan ${targetIds.length} murid direset menjadi Belum Dapat.`,
    };
  }

  if (input.action === "ASSIGN_MI_01" || input.action === "ASSIGN_MI_02") {
    const targetLembaga: LembagaTujuan =
      input.action === "ASSIGN_MI_01" ? "MI_01" : "MI_02";
    const unitLabel =
      targetLembaga === "MI_01"
        ? "MI Bustanul Huda 01 Dawuhan"
        : "MI Bustanul Huda 02 Dawuhan";

    await runInTransaction(async (tx) => {
      await tx.pendaftar.updateMany({
        where: { id: { in: targetIds } },
        data: { lembagaTujuan: targetLembaga },
      });
      await createDiterimaAuditLogTx(tx, {
        userId: actorUserId,
        action: `BULK_${input.action}`,
        targetId: targetLembaga,
        details: { lembagaTujuan: targetLembaga, updatedCount: targetIds.length },
      });
    });

    return {
      updatedCount: targetIds.length,
      skippedCount: 0,
      message: `${targetIds.length} murid ditempatkan ke ${unitLabel}.`,
    };
  }

  if (input.action === "AUTO_DISTRIBUTE_LEMBAGA") {
    const maleList = targets.filter((t) => t.jenisKelamin === "LAKI_LAKI");
    const femaleList = targets.filter((t) => t.jenisKelamin === "PEREMPUAN");
    const interleaved: typeof targets = [];
    const maxLen = Math.max(maleList.length, femaleList.length);
    for (let i = 0; i < maxLen; i += 1) {
      if (maleList[i]) interleaved.push(maleList[i]);
      if (femaleList[i]) interleaved.push(femaleList[i]);
    }

    const mi01Ids: string[] = [];
    const mi02Ids: string[] = [];
    interleaved.forEach((student, idx) => {
      if (idx % 2 === 0) {
        mi01Ids.push(student.id);
      } else {
        mi02Ids.push(student.id);
      }
    });

    await runInTransaction(async (tx) => {
      if (mi01Ids.length > 0) {
        await tx.pendaftar.updateMany({
          where: { id: { in: mi01Ids } },
          data: { lembagaTujuan: "MI_01" },
        });
      }
      if (mi02Ids.length > 0) {
        await tx.pendaftar.updateMany({
          where: { id: { in: mi02Ids } },
          data: { lembagaTujuan: "MI_02" },
        });
      }
      await createDiterimaAuditLogTx(tx, {
        userId: actorUserId,
        action: "BULK_AUTO_DISTRIBUTE_LEMBAGA",
        targetId: "MI_01,MI_02",
        details: {
          mi01Count: mi01Ids.length,
          mi02Count: mi02Ids.length,
          totalCount: interleaved.length,
        },
      });
    });

    return {
      updatedCount: interleaved.length,
      skippedCount: 0,
      message: `${interleaved.length} murid dibagi merata pasca-MATSAMA: ${mi01Ids.length} ke MI 01 dan ${mi02Ids.length} ke MI 02.`,
    };
  }

  if (input.action === "RESET_LEMBAGA") {
    await runInTransaction(async (tx) => {
      await tx.pendaftar.updateMany({
        where: { id: { in: targetIds } },
        data: { lembagaTujuan: null },
      });
      await createDiterimaAuditLogTx(tx, {
        userId: actorUserId,
        action: "BULK_RESET_LEMBAGA",
        targetId: "BATCH_LEMBAGA",
        details: { updatedCount: targetIds.length },
      });
    });

    return {
      updatedCount: targetIds.length,
      skippedCount: 0,
      message: `Penempatan lembaga ${targetIds.length} murid direset ke Belum Ditetapkan.`,
    };
  }

  if (input.action === "ASSIGN_KELAS") {
    const kelasName = (input.kelasPenempatan ?? "").trim();
    await runInTransaction(async (tx) => {
      await tx.pendaftar.updateMany({
        where: { id: { in: targetIds } },
        data: { kelasPenempatan: kelasName },
      });
      await createDiterimaAuditLogTx(tx, {
        userId: actorUserId,
        action: "BULK_ASSIGN_KELAS",
        targetId: kelasName,
        details: { kelasPenempatan: kelasName, updatedCount: targetIds.length },
      });
    });

    return {
      updatedCount: targetIds.length,
      skippedCount: 0,
      message: `${targetIds.length} murid ditempatkan ke kelas ${kelasName}.`,
    };
  }

  if (input.action === "AUTO_DISTRIBUTE_KELAS") {
    const kelasList = (input.kelasListRaw ?? "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    // Bagi secara merata bergantian (Laki-laki lalu Perempuan terurut) agar proporsional
    const maleList = targets.filter((t) => t.jenisKelamin === "LAKI_LAKI");
    const femaleList = targets.filter((t) => t.jenisKelamin === "PEREMPUAN");
    const interleaved: typeof targets = [];
    const maxLen = Math.max(maleList.length, femaleList.length);
    for (let i = 0; i < maxLen; i += 1) {
      if (maleList[i]) interleaved.push(maleList[i]);
      if (femaleList[i]) interleaved.push(femaleList[i]);
    }

    const groupedByClass = new Map<string, string[]>();
    interleaved.forEach((student, idx) => {
      const className = kelasList[idx % kelasList.length];
      const existingList = groupedByClass.get(className) ?? [];
      existingList.push(student.id);
      groupedByClass.set(className, existingList);
    });

    await runInTransaction(async (tx) => {
      for (const [className, idsForClass] of groupedByClass.entries()) {
        await tx.pendaftar.updateMany({
          where: { id: { in: idsForClass } },
          data: { kelasPenempatan: className },
        });
      }
      await createDiterimaAuditLogTx(tx, {
        userId: actorUserId,
        action: "BULK_AUTO_DISTRIBUTE_KELAS",
        targetId: kelasList.join(","),
        details: {
          kelasList,
          updatedCount: interleaved.length,
        },
      });
    });

    return {
      updatedCount: interleaved.length,
      skippedCount: 0,
      message: `${interleaved.length} murid dibagi merata ke ${kelasList.length} rombel (${kelasList.join(", ")}).`,
    };
  }

  if (input.action === "ASSIGN_RUANG_TES") {
    const ruangName = (input.ruangTesAkademik ?? "").trim();
    const jadwalValue = nullableStr(input.jadwalTesAkademik ?? "");
    const prefix =
      (input.noPesertaPrefix ?? "TA-").trim().toUpperCase() || "TA-";

    await runInTransaction(async (tx) => {
      const maxSuffix = await findMaxNoPesertaTesSuffixByPrefixTx(tx, prefix);
      let nextSeq = maxSuffix + 1;

      for (const student of targets) {
        const existingNo =
          student.noPesertaTes && student.noPesertaTes.trim().length > 0
            ? student.noPesertaTes
            : null;
        const nextNo =
          existingNo ?? `${prefix}${String(nextSeq).padStart(3, "0")}`;
        if (!existingNo) {
          nextSeq += 1;
        }
        await tx.pendaftar.update({
          where: { id: student.id },
          data: {
            ruangTesAkademik: ruangName,
            noPesertaTes: nextNo,
            ...(jadwalValue !== null ? { jadwalTesAkademik: jadwalValue } : {}),
          },
        });
      }

      await createDiterimaAuditLogTx(tx, {
        userId: actorUserId,
        action: "BULK_ASSIGN_RUANG_TES",
        targetId: ruangName,
        details: {
          ruangTesAkademik: ruangName,
          jadwalTesAkademik: jadwalValue,
          updatedCount: targets.length,
        },
      });
    });

    return {
      updatedCount: targets.length,
      skippedCount: 0,
      message: `${targetIds.length} murid dijadwalkan tes akademik di ${ruangName}.`,
    };
  }

  if (input.action === "AUTO_DISTRIBUTE_RUANG_TES") {
    const jadwalValue = nullableStr(input.jadwalTesAkademik ?? "");
    const prefix =
      (input.noPesertaPrefix ?? "TA-").trim().toUpperCase() || "TA-";

    const maleList = targets.filter((t) => t.jenisKelamin === "LAKI_LAKI");
    const femaleList = targets.filter((t) => t.jenisKelamin === "PEREMPUAN");
    const interleaved: typeof targets = [];
    const maxLen = Math.max(maleList.length, femaleList.length);
    for (let i = 0; i < maxLen; i += 1) {
      if (maleList[i]) interleaved.push(maleList[i]);
      if (femaleList[i]) interleaved.push(femaleList[i]);
    }

    const usedRoomNames = new Set<string>();

    await runInTransaction(async (tx) => {
      const occupancy = await findExistingRoomOccupancyTx(tx, targetIds);
      const maxSuffix = await findMaxNoPesertaTesSuffixByPrefixTx(tx, prefix);
      let nextSeq = maxSuffix + 1;

      if (input.distributionMode === "BY_CAPACITY") {
        const roomPrefix =
          input.roomPrefix.length > 0 ? `${input.roomPrefix.trim()} ` : "Ruang ";
        const maxPerRoom = input.maxPerRoom;

        const existingPrefixedRooms = Array.from(occupancy.keys())
          .filter((name) => name.startsWith(roomPrefix))
          .sort((a, b) => a.localeCompare(b, "id-ID", { numeric: true }));

        let roomPool = [...existingPrefixedRooms];
        let totalSeatsAvailable = roomPool.reduce(
          (acc, name) =>
            acc + Math.max(0, maxPerRoom - (occupancy.get(name) ?? 0)),
          0
        );
        let nextRoomIdx = roomPool.length + 1;
        while (totalSeatsAvailable < interleaved.length) {
          const candidate = `${roomPrefix}${String(nextRoomIdx).padStart(2, "0")}`;
          nextRoomIdx += 1;
          if (!roomPool.includes(candidate)) {
            roomPool.push(candidate);
            totalSeatsAvailable += maxPerRoom;
          }
        }
        if (existingPrefixedRooms.length === 0) {
          const optimalCount = Math.max(
            1,
            Math.ceil(interleaved.length / maxPerRoom)
          );
          roomPool = Array.from(
            { length: optimalCount },
            (_, idx) => `${roomPrefix}${String(idx + 1).padStart(2, "0")}`
          );
        }

        for (const student of interleaved) {
          let chosenRoom: string | undefined;
          let minCount = Number.POSITIVE_INFINITY;
          for (const name of roomPool) {
            const cnt = occupancy.get(name) ?? 0;
            if (cnt < maxPerRoom && cnt < minCount) {
              minCount = cnt;
              chosenRoom = name;
            }
          }
          if (!chosenRoom) {
            chosenRoom = `${roomPrefix}${String(roomPool.length + 1).padStart(2, "0")}`;
            roomPool.push(chosenRoom);
          }

          occupancy.set(chosenRoom, (occupancy.get(chosenRoom) ?? 0) + 1);
          usedRoomNames.add(chosenRoom);

          const existingNo =
            student.noPesertaTes && student.noPesertaTes.trim().length > 0
              ? student.noPesertaTes
              : null;
          const nextNo =
            existingNo ?? `${prefix}${String(nextSeq).padStart(3, "0")}`;
          if (!existingNo) {
            nextSeq += 1;
          }

          await tx.pendaftar.update({
            where: { id: student.id },
            data: {
              ruangTesAkademik: chosenRoom,
              noPesertaTes: nextNo,
              ...(jadwalValue !== null
                ? { jadwalTesAkademik: jadwalValue }
                : {}),
            },
          });
        }
      } else {
        const ruangList = (input.ruangListRaw ?? "")
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean);

        for (const student of interleaved) {
          let chosenRoom = ruangList[0];
          let minCount = occupancy.get(chosenRoom) ?? 0;
          for (const name of ruangList) {
            const cnt = occupancy.get(name) ?? 0;
            if (cnt < minCount) {
              minCount = cnt;
              chosenRoom = name;
            }
          }
          occupancy.set(chosenRoom, (occupancy.get(chosenRoom) ?? 0) + 1);
          usedRoomNames.add(chosenRoom);

          const existingNo =
            student.noPesertaTes && student.noPesertaTes.trim().length > 0
              ? student.noPesertaTes
              : null;
          const nextNo =
            existingNo ?? `${prefix}${String(nextSeq).padStart(3, "0")}`;
          if (!existingNo) {
            nextSeq += 1;
          }

          await tx.pendaftar.update({
            where: { id: student.id },
            data: {
              ruangTesAkademik: chosenRoom,
              noPesertaTes: nextNo,
              ...(jadwalValue !== null
                ? { jadwalTesAkademik: jadwalValue }
                : {}),
            },
          });
        }
      }

      const sortedRooms = Array.from(usedRoomNames).sort((a, b) =>
        a.localeCompare(b, "id-ID", { numeric: true })
      );

      await createDiterimaAuditLogTx(tx, {
        userId: actorUserId,
        action: "BULK_AUTO_DISTRIBUTE_RUANG_TES",
        targetId: sortedRooms.join(","),
        details: {
          targetScope: input.targetScope,
          distributionMode: input.distributionMode,
          rooms: sortedRooms,
          jadwalTesAkademik: jadwalValue,
          updatedCount: interleaved.length,
        },
      });
    });

    const sortedRooms = Array.from(usedRoomNames).sort((a, b) =>
      a.localeCompare(b, "id-ID", { numeric: true })
    );
    return {
      updatedCount: interleaved.length,
      skippedCount: 0,
      message: `${interleaved.length} murid berhasil dibagi merata ke ${sortedRooms.length} ruang (${sortedRooms.join(", ")}).`,
    };
  }

  if (input.action === "RESET_RUANG_TES") {
    await runInTransaction(async (tx) => {
      await tx.pendaftar.updateMany({
        where: { id: { in: targetIds } },
        data: {
          ruangTesAkademik: null,
          noPesertaTes: null,
          jadwalTesAkademik: null,
        },
      });
      await createDiterimaAuditLogTx(tx, {
        userId: actorUserId,
        action: "BULK_RESET_RUANG_TES",
        targetId: "BATCH_RUANG_TES",
        details: { updatedCount: targetIds.length },
      });
    });

    return {
      updatedCount: targetIds.length,
      skippedCount: 0,
      message: `Pembagian ruang tes akademik ${targetIds.length} murid berhasil direset.`,
    };
  }

  // GENERATE_NIS
  const rawPrefix = (input.nisPrefix ?? "2627").replace(/\D/g, "") || "2627";
  const withoutNis = targets.filter(
    (item) => !item.nisMadrasah || item.nisMadrasah.trim().length === 0
  );
  if (withoutNis.length === 0) {
    return {
      updatedCount: 0,
      skippedCount: targets.length,
      message:
        "Seluruh murid yang dipilih sudah memiliki NIS Lokal Madrasah.",
    };
  }

  await runInTransaction(async (tx) => {
    const maxSuffix = await findMaxNisSuffixByPrefixTx(tx, rawPrefix);
    let nextSeq = maxSuffix + 1;

    for (const student of withoutNis) {
      const nisCode = `${rawPrefix}${String(nextSeq).padStart(3, "0")}`;
      nextSeq += 1;
      await tx.pendaftar.update({
        where: { id: student.id },
        data: { nisMadrasah: nisCode },
      });
    }

    await createDiterimaAuditLogTx(tx, {
      userId: actorUserId,
      action: "BULK_GENERATE_NIS",
      targetId: rawPrefix,
      details: {
        prefix: rawPrefix,
        generatedCount: withoutNis.length,
        skippedCount: targets.length - withoutNis.length,
      },
    });
  });

  const skippedCount = targets.length - withoutNis.length;
  return {
    updatedCount: withoutNis.length,
    skippedCount,
    message: `NIS Lokal Madrasah berhasil dibuat untuk ${withoutNis.length} murid.${
      skippedCount > 0
        ? ` (${skippedCount} dilewati karena sudah punya NIS)`
        : ""
    }`,
  };
}

/**
 * Menyimpan daftar guru penanggung jawab / pengawas untuk 1 ruang tes akademik.
 */
export async function saveRuangTesPengawas(
  input: SaveRuangTesPengawasValues,
  actorUserId: string
): Promise<{ ruangNama: string; assignedCount: number }> {
  const activeGurus = await findActiveGuruOptionsForRuangTes();
  const guruMap = new Map(activeGurus.map((g) => [g.id, g.namaLengkap]));

  const deduped = new Map<string, string>();
  for (const item of input.assignments) {
    if (!guruMap.has(item.guruId)) {
      throw new Error(
        "Salah satu guru penanggung jawab yang dipilih tidak ditemukan atau nonaktif."
      );
    }
    if (!deduped.has(item.guruId)) {
      deduped.set(item.guruId, item.peran.trim() || "Pengawas Ruang");
    }
  }

  const assignments = Array.from(deduped.entries()).map(([guruId, peran]) => ({
    guruId,
    peran,
  }));

  await runInTransaction(async (tx) => {
    await replaceRuangTesPengawasTx(tx, {
      ruangNama: input.ruangNama.trim(),
      lokasiRuang: nullableStr(input.lokasiRuang ?? ""),
      jadwalTes: nullableStr(input.jadwalTes ?? ""),
      catatan: nullableStr(input.catatan ?? ""),
      assignments,
    });

    await createDiterimaAuditLogTx(tx, {
      userId: actorUserId,
      action: "UPDATE_PENGAWAS_RUANG_TES",
      targetId: input.ruangNama.trim(),
      details: {
        ruangNama: input.ruangNama.trim(),
        guruCount: assignments.length,
        guruNames: assignments.map((a) => guruMap.get(a.guruId) ?? a.guruId),
      },
    });
  });

  return {
    ruangNama: input.ruangNama.trim(),
    assignedCount: assignments.length,
  };
}

/**
 * Membagikan guru aktif dari Master Data Guru secara otomatis ke ruang tes akademik yang belum memiliki penanggung jawab.
 */
export async function autoAssignPengawasToRooms(
  input: AutoAssignPengawasValues,
  actorUserId: string
): Promise<{ assignedRooms: number; message: string }> {
  const [summary, activeGurus] = await Promise.all([
    findDiterimaSummary(),
    findActiveGuruOptionsForRuangTes(),
  ]);

  if (summary.ruangBreakdown.length === 0) {
    throw new Error(
      "Belum ada ruang tes akademik yang terbentuk. Bagi murid ke dalam ruang terlebih dahulu."
    );
  }
  if (activeGurus.length === 0) {
    throw new Error(
      "Belum ada data guru aktif di Master Data Guru. Tambahkan guru terlebih dahulu."
    );
  }

  const targetRooms = input.overwriteExisting
    ? summary.ruangBreakdown
    : summary.ruangBreakdown.filter((r) => r.pengawas.length === 0);

  if (targetRooms.length === 0) {
    throw new Error(
      "Seluruh ruang tes aktif sudah memiliki guru penanggung jawab."
    );
  }

  const alreadyBusyGuruIds = new Set<string>();
  if (!input.overwriteExisting) {
    for (const room of summary.ruangBreakdown) {
      for (const pj of room.pengawas) {
        alreadyBusyGuruIds.add(pj.guruId);
      }
    }
  }

  const preferredPool = activeGurus.filter(
    (g) => !alreadyBusyGuruIds.has(g.id)
  );
  const rotationPool =
    preferredPool.length > 0 ? preferredPool : activeGurus;
  const jadwalDefault = nullableStr(input.jadwalTes ?? "");

  await runInTransaction(async (tx) => {
    for (let i = 0; i < targetRooms.length; i += 1) {
      const room = targetRooms[i];
      const guru = rotationPool[i % rotationPool.length];
      await replaceRuangTesPengawasTx(tx, {
        ruangNama: room.nama,
        lokasiRuang: room.lokasiRuang,
        jadwalTes: room.jadwalTes ?? jadwalDefault,
        catatan: room.catatan,
        assignments: [{ guruId: guru.id, peran: input.defaultPeran }],
      });
    }

    await createDiterimaAuditLogTx(tx, {
      userId: actorUserId,
      action: "AUTO_ASSIGN_PENGAWAS_RUANG_TES",
      targetId: targetRooms.map((r) => r.nama).join(","),
      details: {
        overwriteExisting: input.overwriteExisting,
        assignedRooms: targetRooms.length,
        rooms: targetRooms.map((r) => r.nama),
      },
    });
  });

  return {
    assignedRooms: targetRooms.length,
    message: `Berhasil menugaskan guru penanggung jawab untuk ${targetRooms.length} ruang tes (${targetRooms.map((r) => r.nama).join(", ")}).`,
  };
}
