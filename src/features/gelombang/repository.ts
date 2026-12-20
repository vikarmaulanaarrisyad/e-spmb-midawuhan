import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import type { GelombangTableQueryInput } from "@/features/gelombang/schema";

export interface GelombangRecord {
  id: string;
  nama: string;
  tahunAjaran: string;
  tanggalMulai: Date;
  tanggalSelesai: Date;
  kuota: number;
  isActive: boolean;
  deskripsi: string | null;
  createdAt: Date;
  updatedAt: Date;
  _count: {
    pendaftars: number;
  };
}

export interface GelombangSummaryCounts {
  totalGelombang: number;
  activeGelombangCount: number;
  totalKuota: number;
  totalPendaftar: number;
  activeKuota: number;
  activePendaftar: number;
}

export interface CreateGelombangDbInput {
  nama: string;
  tahunAjaran: string;
  tanggalMulai: Date;
  tanggalSelesai: Date;
  kuota: number;
  isActive: boolean;
  deskripsi: string | null;
}

export type UpdateGelombangDbInput = Partial<CreateGelombangDbInput>;

export interface CreateAuditLogDbInput {
  userId: string;
  action: string;
  targetId: string;
  details: Prisma.InputJsonValue;
}

const GELOMBANG_SELECT_WITH_COUNT = {
  id: true,
  nama: true,
  tahunAjaran: true,
  tanggalMulai: true,
  tanggalSelesai: true,
  kuota: true,
  isActive: true,
  deskripsi: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      pendaftars: true,
    },
  },
} as const;

export async function runInTransaction<T>(
  callback: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  return prisma.$transaction(callback);
}

/**
 * Mengambil daftar gelombang dengan server-side pagination, sorting, & filtering.
 */
export async function findGelombangPaginated(
  query: GelombangTableQueryInput
): Promise<{ rows: GelombangRecord[]; totalCount: number }> {
  const conditions: Prisma.GelombangPendaftaranWhereInput[] = [];

  if (query.search.length > 0) {
    conditions.push({
      OR: [
        { nama: { contains: query.search, mode: "insensitive" } },
        { tahunAjaran: { contains: query.search, mode: "insensitive" } },
      ],
    });
  }

  if (query.status === "ACTIVE") {
    conditions.push({ isActive: true });
  } else if (query.status === "INACTIVE") {
    conditions.push({ isActive: false });
  }

  const where: Prisma.GelombangPendaftaranWhereInput =
    conditions.length > 0 ? { AND: conditions } : {};

  const orderBy: Prisma.GelombangPendaftaranOrderByWithRelationInput = {
    [query.sortBy]: query.sortOrder,
  };

  const skip = (query.page - 1) * query.pageSize;

  const [rows, totalCount] = await Promise.all([
    prisma.gelombangPendaftaran.findMany({
      where,
      orderBy,
      skip,
      take: query.pageSize,
      select: GELOMBANG_SELECT_WITH_COUNT,
    }),
    prisma.gelombangPendaftaran.count({ where }),
  ]);

  return { rows, totalCount };
}

/**
 * Menghitung jumlah pendaftar non-ditolak (terhitung mengisi kuota) per gelombangId.
 */
export async function countActivePendaftarByGelombangIds(
  gelombangIds: string[]
): Promise<Record<string, number>> {
  if (gelombangIds.length === 0) {
    return {};
  }

  const grouped = await prisma.pendaftar.groupBy({
    by: ["gelombangId"],
    where: {
      gelombangId: { in: gelombangIds },
      status: { not: "DITOLAK" },
    },
    _count: {
      _all: true,
    },
  });

  const result: Record<string, number> = {};
  for (const row of grouped) {
    result[row.gelombangId] = row._count._all;
  }
  return result;
}

export async function findGelombangById(
  id: string
): Promise<GelombangRecord | null> {
  return prisma.gelombangPendaftaran.findUnique({
    where: { id },
    select: GELOMBANG_SELECT_WITH_COUNT,
  });
}

export async function findActiveGelombang(): Promise<GelombangRecord | null> {
  return prisma.gelombangPendaftaran.findFirst({
    where: { isActive: true },
    orderBy: { tanggalMulai: "asc" },
    select: GELOMBANG_SELECT_WITH_COUNT,
  });
}

export async function countGelombangSummary(): Promise<GelombangSummaryCounts> {
  const [
    totalGelombang,
    activeGelombangCount,
    aggregateKuota,
    totalPendaftar,
    aggregateActiveKuota,
    activePendaftar,
  ] = await Promise.all([
    prisma.gelombangPendaftaran.count(),
    prisma.gelombangPendaftaran.count({ where: { isActive: true } }),
    prisma.gelombangPendaftaran.aggregate({ _sum: { kuota: true } }),
    prisma.pendaftar.count({ where: { status: { not: "DITOLAK" } } }),
    prisma.gelombangPendaftaran.aggregate({
      where: { isActive: true },
      _sum: { kuota: true },
    }),
    prisma.pendaftar.count({
      where: {
        status: { not: "DITOLAK" },
        gelombang: { isActive: true },
      },
    }),
  ]);

  return {
    totalGelombang,
    activeGelombangCount,
    totalKuota: aggregateKuota._sum.kuota ?? 0,
    totalPendaftar,
    activeKuota: aggregateActiveKuota._sum.kuota ?? 0,
    activePendaftar,
  };
}

export async function deactivateOtherGelombang(
  tx: Prisma.TransactionClient,
  excludeId?: string
): Promise<number> {
  const result = await tx.gelombangPendaftaran.updateMany({
    where: {
      isActive: true,
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    data: { isActive: false },
  });
  return result.count;
}

export async function createGelombangRecord(
  tx: Prisma.TransactionClient,
  data: CreateGelombangDbInput
): Promise<GelombangRecord> {
  return tx.gelombangPendaftaran.create({
    data,
    select: GELOMBANG_SELECT_WITH_COUNT,
  });
}

export async function updateGelombangRecord(
  tx: Prisma.TransactionClient,
  id: string,
  data: UpdateGelombangDbInput
): Promise<GelombangRecord> {
  return tx.gelombangPendaftaran.update({
    where: { id },
    data,
    select: GELOMBANG_SELECT_WITH_COUNT,
  });
}

export async function deleteGelombangRecord(
  tx: Prisma.TransactionClient,
  id: string
): Promise<void> {
  await tx.gelombangPendaftaran.delete({
    where: { id },
  });
}

export async function createGelombangAuditLog(
  tx: Prisma.TransactionClient,
  input: CreateAuditLogDbInput
): Promise<void> {
  await tx.auditLog.create({
    data: {
      userId: input.userId,
      action: input.action,
      targetType: "GELOMBANG_PENDAFTARAN",
      targetId: input.targetId,
      details: input.details,
    },
  });
}
