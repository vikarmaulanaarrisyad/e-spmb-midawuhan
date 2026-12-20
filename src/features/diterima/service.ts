import type { JenisKelamin } from "@/generated/prisma/client";
import {
  createDiterimaAuditLogTx,
  findDiterimaById,
  findDiterimaByIdsForBatch,
  findDiterimaPaginated,
  findDiterimaSummary,
  findLastNisByPrefix,
  runInTransaction,
  updateSingleDiterimaTx,
  type DiterimaDbRecord,
  type DiterimaSummaryRecord,
} from "@/features/diterima/repository";
import type {
  BulkProcessDiterimaInput,
  DiterimaFilterQueryInput,
  UpdateSingleDiterimaInput,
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
  kelasPenempatan: string | null;
  nisMadrasah: string | null;
  catatanDaftarUlang: string | null;
  verifiedAt: string | null;
  createdAt: string;
  whatsappAcceptanceUrl: string;
}

export interface DiterimaTableResult {
  items: DiterimaItem[];
  totalCount: number;
  summary: DiterimaSummaryRecord;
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
  kelasPenempatan: string | null;
  nisMadrasah: string | null;
}): string {
  const phone = normalizeWhatsappTarget(input.noHpWa);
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
    kelasPenempatan: record.kelasPenempatan,
    nisMadrasah: record.nisMadrasah,
    catatanDaftarUlang: record.catatanDaftarUlang,
    verifiedAt: record.verifiedAt?.toISOString() ?? null,
    createdAt: record.createdAt.toISOString(),
    whatsappAcceptanceUrl: buildWhatsappDiterimaLink({
      noHpWa: record.noHpWa,
      namaLengkap: record.namaLengkap,
      nomorPendaftaran: record.nomorPendaftaran,
      tahunAjaran: record.gelombang.tahunAjaran,
      isDaftarUlang: record.isDaftarUlang,
      kelasPenempatan: record.kelasPenempatan,
      nisMadrasah: record.nisMadrasah,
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
  query: DiterimaFilterQueryInput,
  scopeUserId?: string
): Promise<DiterimaTableResult> {
  const [{ rows, totalCount, gelombangOptions }, summary] = await Promise.all([
    findDiterimaPaginated(query, scopeUserId),
    findDiterimaSummary(scopeUserId),
  ]);

  return {
    items: rows.map(toDiterimaItem),
    totalCount,
    summary,
    gelombangOptions,
  };
}

/**
 * Memperbarui data pasca-diterima (Daftar Ulang, Kelas Penempatan, NIS Lokal) untuk 1 murid.
 */
export async function updateSingleDiterima(
  input: UpdateSingleDiterimaInput,
  actorUserId: string
): Promise<DiterimaItem> {
  const existing = await findDiterimaById(input.pendaftarId);
  if (!existing) {
    throw new Error("Data murid diterima tidak ditemukan.");
  }

  const nextTanggalDaftarUlang = input.isDaftarUlang
    ? existing.tanggalDaftarUlang ?? new Date()
    : null;

  const updated = await runInTransaction(async (tx) => {
    const record = await updateSingleDiterimaTx(tx, {
      pendaftarId: existing.id,
      isDaftarUlang: input.isDaftarUlang,
      tanggalDaftarUlang: nextTanggalDaftarUlang,
      kelasPenempatan: nullableStr(input.kelasPenempatan),
      nisMadrasah: nullableStr(input.nisMadrasah),
      catatanDaftarUlang: nullableStr(input.catatanDaftarUlang),
    });

    await createDiterimaAuditLogTx(tx, {
      userId: actorUserId,
      action: "UPDATE_PASCA_DITERIMA",
      targetId: existing.id,
      pendaftarId: existing.id,
      details: {
        nomorPendaftaran: existing.nomorPendaftaran,
        namaLengkap: existing.namaLengkap,
        isDaftarUlang: input.isDaftarUlang,
        kelasPenempatan: nullableStr(input.kelasPenempatan),
        nisMadrasah: nullableStr(input.nisMadrasah),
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
  input: BulkProcessDiterimaInput,
  actorUserId: string
): Promise<BulkDiterimaResult> {
  const targets = await findDiterimaByIdsForBatch(input.pendaftarIds);
  if (targets.length === 0) {
    throw new Error(
      "Tidak ada murid berstatus Diterima yang cocok dengan pilihan Anda."
    );
  }

  const targetIds = targets.map((item) => item.id);
  const now = new Date();

  if (input.action === "MARK_DAFTAR_ULANG") {
    await runInTransaction(async (tx) => {
      await tx.pendaftar.updateMany({
        where: { id: { in: targetIds } },
        data: { isDaftarUlang: true, tanggalDaftarUlang: now },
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

  const lastNis = await findLastNisByPrefix(rawPrefix);
  let nextSeq = 1;
  if (lastNis && lastNis.length > rawPrefix.length) {
    const parsedTail = Number(lastNis.slice(rawPrefix.length));
    if (Number.isInteger(parsedTail) && parsedTail >= 1) {
      nextSeq = parsedTail + 1;
    }
  }

  await runInTransaction(async (tx) => {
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
