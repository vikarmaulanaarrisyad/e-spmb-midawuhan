import type { JenisKelamin, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import type { DiterimaFilterQueryInput } from "@/features/diterima/schema";

export interface DiterimaDbRecord {
  id: string;
  nomorPendaftaran: string;
  gelombangId: string;
  namaLengkap: string;
  nik: string;
  nisn: string | null;
  noKk: string;
  tempatLahir: string;
  tanggalLahir: Date;
  jenisKelamin: JenisKelamin;
  asalSekolah: string | null;
  alamat: string;
  namaAyah: string;
  namaIbu: string;
  noHpWa: string;
  isDaftarUlang: boolean;
  tanggalDaftarUlang: Date | null;
  kelasPenempatan: string | null;
  nisMadrasah: string | null;
  catatanDaftarUlang: string | null;
  verifiedAt: Date | null;
  createdAt: Date;
  gelombang: {
    id: string;
    nama: string;
    tahunAjaran: string;
  };
  penanggungJawab: {
    id: string;
    name: string;
  } | null;
}

export interface DiterimaSummaryRecord {
  totalDiterima: number;
  sudahDaftarUlang: number;
  belumDaftarUlang: number;
  sudahKelas: number;
  sudahNis: number;
  kelasOptions: string[];
}

const DITERIMA_SELECT = {
  id: true,
  nomorPendaftaran: true,
  gelombangId: true,
  namaLengkap: true,
  nik: true,
  nisn: true,
  noKk: true,
  tempatLahir: true,
  tanggalLahir: true,
  jenisKelamin: true,
  asalSekolah: true,
  alamat: true,
  namaAyah: true,
  namaIbu: true,
  noHpWa: true,
  isDaftarUlang: true,
  tanggalDaftarUlang: true,
  kelasPenempatan: true,
  nisMadrasah: true,
  catatanDaftarUlang: true,
  verifiedAt: true,
  createdAt: true,
  gelombang: {
    select: {
      id: true,
      nama: true,
      tahunAjaran: true,
    },
  },
  penanggungJawab: {
    select: {
      id: true,
      name: true,
    },
  },
} satisfies Prisma.PendaftarSelect;

export async function runInTransaction<T>(
  callback: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  return prisma.$transaction(callback);
}

/**
 * Mengambil statistik pasca-diterima (Daftar Ulang, Penempatan Rombel, NIS Madrasah).
 */
export async function findDiterimaSummary(
  scopeUserId?: string
): Promise<DiterimaSummaryRecord> {
  const baseWhere: Prisma.PendaftarWhereInput = {
    status: "DITERIMA",
    ...(scopeUserId ? { penanggungJawabId: scopeUserId } : {}),
  };

  const [
    totalDiterima,
    sudahDaftarUlang,
    sudahKelas,
    sudahNis,
    distinctKelasRows,
  ] = await Promise.all([
    prisma.pendaftar.count({ where: baseWhere }),
    prisma.pendaftar.count({
      where: { ...baseWhere, isDaftarUlang: true },
    }),
    prisma.pendaftar.count({
      where: {
        ...baseWhere,
        AND: [
          { kelasPenempatan: { not: null } },
          { kelasPenempatan: { not: "" } },
        ],
      },
    }),
    prisma.pendaftar.count({
      where: {
        ...baseWhere,
        AND: [{ nisMadrasah: { not: null } }, { nisMadrasah: { not: "" } }],
      },
    }),
    prisma.pendaftar.findMany({
      where: {
        status: "DITERIMA",
        kelasPenempatan: { not: null },
      },
      distinct: ["kelasPenempatan"],
      orderBy: { kelasPenempatan: "asc" },
      select: { kelasPenempatan: true },
    }),
  ]);

  const kelasOptions = distinctKelasRows
    .map((item) => item.kelasPenempatan)
    .filter((val): val is string => Boolean(val && val.trim().length > 0));

  return {
    totalDiterima,
    sudahDaftarUlang,
    belumDaftarUlang: Math.max(0, totalDiterima - sudahDaftarUlang),
    sudahKelas,
    sudahNis,
    kelasOptions,
  };
}

/**
 * Query server-side pagination, sorting, & filtering untuk tabel Murid Diterima.
 */
export async function findDiterimaPaginated(
  query: DiterimaFilterQueryInput,
  scopeUserId?: string
): Promise<{
  rows: DiterimaDbRecord[];
  totalCount: number;
  gelombangOptions: Array<{
    id: string;
    nama: string;
    tahunAjaran: string;
    isActive: boolean;
  }>;
}> {
  const conditions: Prisma.PendaftarWhereInput[] = [{ status: "DITERIMA" }];

  if (scopeUserId) {
    conditions.push({ penanggungJawabId: scopeUserId });
  }

  if (query.gelombangId !== "ALL") {
    conditions.push({ gelombangId: query.gelombangId });
  }

  if (query.daftarUlangFilter === "SUDAH") {
    conditions.push({ isDaftarUlang: true });
  } else if (query.daftarUlangFilter === "BELUM") {
    conditions.push({ isDaftarUlang: false });
  }

  if (query.kelasFilter === "UNASSIGNED") {
    conditions.push({
      OR: [{ kelasPenempatan: null }, { kelasPenempatan: "" }],
    });
  } else if (query.kelasFilter !== "ALL") {
    conditions.push({ kelasPenempatan: query.kelasFilter });
  }

  if (query.search.length > 0) {
    conditions.push({
      OR: [
        { namaLengkap: { contains: query.search, mode: "insensitive" } },
        { nomorPendaftaran: { contains: query.search, mode: "insensitive" } },
        { nik: { contains: query.search, mode: "insensitive" } },
        { nisMadrasah: { contains: query.search, mode: "insensitive" } },
      ],
    });
  }

  const where: Prisma.PendaftarWhereInput = { AND: conditions };
  const orderBy: Prisma.PendaftarOrderByWithRelationInput = {
    [query.sortBy]: query.sortOrder,
  };
  const skip = (query.page - 1) * query.pageSize;

  const [rows, totalCount, gelombangOptions] = await Promise.all([
    prisma.pendaftar.findMany({
      where,
      orderBy,
      skip,
      take: query.pageSize,
      select: DITERIMA_SELECT,
    }),
    prisma.pendaftar.count({ where }),
    prisma.gelombangPendaftaran.findMany({
      orderBy: [{ isActive: "desc" }, { tanggalMulai: "desc" }],
      select: {
        id: true,
        nama: true,
        tahunAjaran: true,
        isActive: true,
      },
    }),
  ]);

  return { rows, totalCount, gelombangOptions };
}

export async function findDiterimaById(
  pendaftarId: string
): Promise<DiterimaDbRecord | null> {
  return prisma.pendaftar.findFirst({
    where: { id: pendaftarId, status: "DITERIMA" },
    select: DITERIMA_SELECT,
  });
}

export async function findDiterimaByIdsForBatch(ids: string[]) {
  return prisma.pendaftar.findMany({
    where: {
      id: { in: ids },
      status: "DITERIMA",
    },
    orderBy: [{ jenisKelamin: "asc" }, { namaLengkap: "asc" }],
    select: {
      id: true,
      nomorPendaftaran: true,
      namaLengkap: true,
      jenisKelamin: true,
      isDaftarUlang: true,
      tanggalDaftarUlang: true,
      kelasPenempatan: true,
      nisMadrasah: true,
    },
  });
}

export async function findLastNisByPrefix(
  prefix: string
): Promise<string | null> {
  const row = await prisma.pendaftar.findFirst({
    where: {
      nisMadrasah: { startsWith: prefix },
    },
    orderBy: { nisMadrasah: "desc" },
    select: { nisMadrasah: true },
  });
  return row?.nisMadrasah ?? null;
}

export async function updateSingleDiterimaTx(
  tx: Prisma.TransactionClient,
  input: {
    pendaftarId: string;
    isDaftarUlang: boolean;
    tanggalDaftarUlang: Date | null;
    kelasPenempatan: string | null;
    nisMadrasah: string | null;
    catatanDaftarUlang: string | null;
  }
): Promise<DiterimaDbRecord> {
  return tx.pendaftar.update({
    where: { id: input.pendaftarId },
    data: {
      isDaftarUlang: input.isDaftarUlang,
      tanggalDaftarUlang: input.tanggalDaftarUlang,
      kelasPenempatan: input.kelasPenempatan,
      nisMadrasah: input.nisMadrasah,
      catatanDaftarUlang: input.catatanDaftarUlang,
    },
    select: DITERIMA_SELECT,
  });
}

export async function createDiterimaAuditLogTx(
  tx: Prisma.TransactionClient,
  input: {
    userId: string;
    action: string;
    targetId: string;
    pendaftarId?: string | null;
    details: Prisma.InputJsonValue;
  }
): Promise<void> {
  await tx.auditLog.create({
    data: {
      userId: input.userId,
      action: input.action,
      targetType: "PENDAFTAR_DITERIMA",
      targetId: input.targetId,
      pendaftarId: input.pendaftarId ?? null,
      details: input.details,
    },
  });
}
