import {
  countActivePendaftarByGelombangIds,
  countGelombangSummary,
  createGelombangAuditLog,
  createGelombangRecord,
  deactivateOtherGelombang,
  deleteGelombangRecord,
  findActiveGelombang,
  findGelombangById,
  findGelombangPaginated,
  runInTransaction,
  updateGelombangRecord,
  type GelombangRecord,
  type GelombangSummaryCounts,
} from "@/features/gelombang/repository";
import type {
  GelombangFormInput,
  GelombangTableQueryInput,
  ToggleGelombangStatusInput,
  UpdateGelombangInput,
} from "@/features/gelombang/schema";

export interface GelombangListItem {
  id: string;
  nama: string;
  tahunAjaran: string;
  tanggalMulai: string;
  tanggalSelesai: string;
  kuota: number;
  terisiKuota: number;
  sisaKuota: number;
  totalPendaftar: number;
  isActive: boolean;
  deskripsi: string | null;
  createdAt: string;
}

export interface GelombangTableResult {
  items: GelombangListItem[];
  totalCount: number;
  summary: GelombangSummaryCounts;
}

export interface GelombangQuotaStatus {
  id: string;
  nama: string;
  tahunAjaran: string;
  kuota: number;
  terisiKuota: number;
  sisaKuota: number;
  isActive: boolean;
  isWithinDateWindow: boolean;
  isQuotaAvailable: boolean;
}

function parseStartDate(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00.000Z`);
}

function parseEndDate(dateStr: string): Date {
  return new Date(`${dateStr}T23:59:59.999Z`);
}

function toListItem(
  record: GelombangRecord,
  terisiKuota: number
): GelombangListItem {
  return {
    id: record.id,
    nama: record.nama,
    tahunAjaran: record.tahunAjaran,
    tanggalMulai: record.tanggalMulai.toISOString(),
    tanggalSelesai: record.tanggalSelesai.toISOString(),
    kuota: record.kuota,
    terisiKuota,
    sisaKuota: Math.max(0, record.kuota - terisiKuota),
    totalPendaftar: record._count.pendaftars,
    isActive: record.isActive,
    deskripsi: record.deskripsi,
    createdAt: record.createdAt.toISOString(),
  };
}

/**
 * Mengambil data tabel gelombang beserta hitungan kuota tersisa dan ringkasan statistik.
 */
export async function getGelombangTableData(
  query: GelombangTableQueryInput
): Promise<GelombangTableResult> {
  const [{ rows, totalCount }, summary] = await Promise.all([
    findGelombangPaginated(query),
    countGelombangSummary(),
  ]);

  const quotaMap = await countActivePendaftarByGelombangIds(
    rows.map((item) => item.id)
  );

  const items = rows.map((row) => toListItem(row, quotaMap[row.id] ?? 0));

  return {
    items,
    totalCount,
    summary,
  };
}

/**
 * Mengecek ketersediaan kuota dan rentang tanggal suatu gelombang (atau gelombang aktif).
 */
export async function getGelombangQuotaStatus(
  gelombangId?: string
): Promise<GelombangQuotaStatus | null> {
  const target = gelombangId
    ? await findGelombangById(gelombangId)
    : await findActiveGelombang();

  if (!target) {
    return null;
  }

  const quotaMap = await countActivePendaftarByGelombangIds([target.id]);
  const terisiKuota = quotaMap[target.id] ?? 0;
  const sisaKuota = Math.max(0, target.kuota - terisiKuota);
  const now = new Date();
  const isWithinDateWindow =
    now >= target.tanggalMulai && now <= target.tanggalSelesai;

  return {
    id: target.id,
    nama: target.nama,
    tahunAjaran: target.tahunAjaran,
    kuota: target.kuota,
    terisiKuota,
    sisaKuota,
    isActive: target.isActive,
    isWithinDateWindow,
    isQuotaAvailable: sisaKuota > 0,
  };
}

/**
 * Membuat gelombang pendaftaran baru.
 * Jika `isActive = true`, otomatis menonaktifkan gelombang lain agar hanya 1 gelombang aktif.
 * Seluruh perubahan dicatat ke AuditLog.
 */
export async function createGelombang(
  input: GelombangFormInput,
  actorUserId: string
): Promise<GelombangListItem> {
  const tanggalMulai = parseStartDate(input.tanggalMulai);
  const tanggalSelesai = parseEndDate(input.tanggalSelesai);
  const deskripsi = input.deskripsi?.trim() ? input.deskripsi.trim() : null;

  const created = await runInTransaction(async (tx) => {
    let deactivatedCount = 0;
    if (input.isActive) {
      deactivatedCount = await deactivateOtherGelombang(tx);
    }

    const record = await createGelombangRecord(tx, {
      nama: input.nama,
      tahunAjaran: input.tahunAjaran,
      tanggalMulai,
      tanggalSelesai,
      kuota: input.kuota,
      isActive: input.isActive,
      deskripsi,
    });

    await createGelombangAuditLog(tx, {
      userId: actorUserId,
      action: "CREATE_GELOMBANG",
      targetId: record.id,
      details: {
        nama: record.nama,
        tahunAjaran: record.tahunAjaran,
        tanggalMulai: input.tanggalMulai,
        tanggalSelesai: input.tanggalSelesai,
        kuota: record.kuota,
        isActive: record.isActive,
        deactivatedOtherCount: deactivatedCount,
      },
    });

    return record;
  });

  return toListItem(created, 0);
}

/**
 * Memperbarui data gelombang pendaftaran dengan validasi kuota terhadap pendaftar aktif.
 */
export async function updateGelombang(
  input: UpdateGelombangInput,
  actorUserId: string
): Promise<GelombangListItem> {
  const existing = await findGelombangById(input.id);
  if (!existing) {
    throw new Error("Gelombang pendaftaran tidak ditemukan.");
  }

  const quotaMap = await countActivePendaftarByGelombangIds([existing.id]);
  const terisiKuota = quotaMap[existing.id] ?? 0;

  if (input.kuota < terisiKuota) {
    throw new Error(
      `Kuota maksimal (${input.kuota}) tidak boleh lebih kecil dari jumlah pendaftar aktif saat ini (${terisiKuota}).`
    );
  }

  const tanggalMulai = parseStartDate(input.tanggalMulai);
  const tanggalSelesai = parseEndDate(input.tanggalSelesai);
  const deskripsi = input.deskripsi?.trim() ? input.deskripsi.trim() : null;

  const updated = await runInTransaction(async (tx) => {
    let deactivatedCount = 0;
    if (input.isActive) {
      deactivatedCount = await deactivateOtherGelombang(tx, existing.id);
    }

    const record = await updateGelombangRecord(tx, existing.id, {
      nama: input.nama,
      tahunAjaran: input.tahunAjaran,
      tanggalMulai,
      tanggalSelesai,
      kuota: input.kuota,
      isActive: input.isActive,
      deskripsi,
    });

    await createGelombangAuditLog(tx, {
      userId: actorUserId,
      action: "UPDATE_GELOMBANG",
      targetId: record.id,
      details: {
        before: {
          nama: existing.nama,
          tahunAjaran: existing.tahunAjaran,
          tanggalMulai: existing.tanggalMulai.toISOString().slice(0, 10),
          tanggalSelesai: existing.tanggalSelesai.toISOString().slice(0, 10),
          kuota: existing.kuota,
          isActive: existing.isActive,
          deskripsi: existing.deskripsi,
        },
        after: {
          nama: record.nama,
          tahunAjaran: record.tahunAjaran,
          tanggalMulai: input.tanggalMulai,
          tanggalSelesai: input.tanggalSelesai,
          kuota: record.kuota,
          isActive: record.isActive,
          deskripsi: deskripsi,
        },
        deactivatedOtherCount: deactivatedCount,
      },
    });

    return record;
  });

  return toListItem(updated, terisiKuota);
}

/**
 * Mengaktifkan/menonaktifkan status gelombang (menjaga maksimal 1 gelombang aktif).
 */
export async function toggleGelombangStatus(
  input: ToggleGelombangStatusInput,
  actorUserId: string
): Promise<GelombangListItem> {
  const existing = await findGelombangById(input.id);
  if (!existing) {
    throw new Error("Gelombang pendaftaran tidak ditemukan.");
  }

  const quotaMap = await countActivePendaftarByGelombangIds([existing.id]);
  const terisiKuota = quotaMap[existing.id] ?? 0;

  const updated = await runInTransaction(async (tx) => {
    let deactivatedCount = 0;
    if (input.isActive) {
      deactivatedCount = await deactivateOtherGelombang(tx, existing.id);
    }

    const record = await updateGelombangRecord(tx, existing.id, {
      isActive: input.isActive,
    });

    await createGelombangAuditLog(tx, {
      userId: actorUserId,
      action: "TOGGLE_GELOMBANG_STATUS",
      targetId: record.id,
      details: {
        nama: record.nama,
        previousActive: existing.isActive,
        isActive: record.isActive,
        deactivatedOtherCount: deactivatedCount,
      },
    });

    return record;
  });

  return toListItem(updated, terisiKuota);
}

/**
 * Menghapus gelombang pendaftaran (hanya jika belum memiliki pendaftar).
 */
export async function deleteGelombang(
  id: string,
  actorUserId: string
): Promise<void> {
  const existing = await findGelombangById(id);
  if (!existing) {
    throw new Error("Gelombang pendaftaran tidak ditemukan.");
  }

  if (existing._count.pendaftars > 0) {
    throw new Error(
      `Gelombang "${existing.nama}" tidak dapat dihapus karena sudah memiliki ${existing._count.pendaftars} pendaftar. Nonaktifkan saja status gelombang ini.`
    );
  }

  await runInTransaction(async (tx) => {
    await deleteGelombangRecord(tx, existing.id);

    await createGelombangAuditLog(tx, {
      userId: actorUserId,
      action: "DELETE_GELOMBANG",
      targetId: existing.id,
      details: {
        nama: existing.nama,
        tahunAjaran: existing.tahunAjaran,
        kuota: existing.kuota,
      },
    });
  });
}
