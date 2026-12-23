import type { Prisma, StatusSosialisasi } from "@/generated/prisma/client";
import type { SosialisasiFilterQueryInput } from "@/features/sosialisasi/schema";
import { prisma } from "@/lib/prisma";

export interface TargetSosialisasiPetugasDbRecord {
  id: string;
  peran: string;
  guru: {
    id: string;
    nip: string | null;
    namaLengkap: string;
    jabatanSekolah: string | null;
    noHpWa: string | null;
  };
}

export interface SosialisasiGuruOptionRecord {
  id: string;
  nip: string | null;
  namaLengkap: string;
  jabatanSekolah: string | null;
}

export interface TargetSosialisasiDbRecord {
  id: string;
  nomorSurat: string;
  namaTkRa: string;
  npsn: string | null;
  alamat: string;
  namaKepalaTk: string | null;
  noHpKontak: string | null;
  tanggalKunjungan: Date | null;
  waktuKunjungan: string | null;
  tempat: string | null;
  timPelaksana: string | null;
  perihal: string;
  isiTambahan: string | null;
  jumlahSiswaTk: number | null;
  status: StatusSosialisasi;
  catatanHasil: string | null;
  petugas: TargetSosialisasiPetugasDbRecord[];
  createdAt: Date;
  updatedAt: Date;
}

const SOSIALISASI_INCLUDE = {
  petugas: {
    orderBy: { createdAt: "asc" as const },
    select: {
      id: true,
      peran: true,
      guru: {
        select: {
          id: true,
          nip: true,
          namaLengkap: true,
          jabatanSekolah: true,
          noHpWa: true,
        },
      },
    },
  },
} satisfies Prisma.TargetSosialisasiInclude;

export async function findActiveGuruOptionsForSosialisasi(): Promise<
  SosialisasiGuruOptionRecord[]
> {
  return prisma.guru.findMany({
    where: { isActive: true },
    orderBy: { namaLengkap: "asc" },
    select: {
      id: true,
      nip: true,
      namaLengkap: true,
      jabatanSekolah: true,
    },
  });
}

export interface SosialisasiSummaryDbData {
  totalTarget: number;
  rencana: number;
  terkirim: number;
  selesai: number;
  dibatalkan: number;
  estimasiSiswaTk: number;
}

export async function findSosialisasiSummary(): Promise<SosialisasiSummaryDbData> {
  const [grouped, sumAgg] = await Promise.all([
    prisma.targetSosialisasi.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    prisma.targetSosialisasi.aggregate({
      where: { status: { not: "DIBATALKAN" } },
      _sum: { jumlahSiswaTk: true },
    }),
  ]);

  const counts: Record<StatusSosialisasi, number> = {
    RENCANA: 0,
    TERKIRIM: 0,
    SELESAI: 0,
    DIBATALKAN: 0,
  };

  let totalTarget = 0;
  for (const row of grouped) {
    counts[row.status] = row._count._all;
    totalTarget += row._count._all;
  }

  return {
    totalTarget,
    rencana: counts.RENCANA,
    terkirim: counts.TERKIRIM,
    selesai: counts.SELESAI,
    dibatalkan: counts.DIBATALKAN,
    estimasiSiswaTk: sumAgg._sum.jumlahSiswaTk ?? 0,
  };
}

export async function querySosialisasiTable(
  query: SosialisasiFilterQueryInput
): Promise<{
  rows: TargetSosialisasiDbRecord[];
  totalCount: number;
}> {
  const conditions: Prisma.TargetSosialisasiWhereInput[] = [];

  if (query.status !== "ALL") {
    conditions.push({ status: query.status });
  }

  if (query.guruId && query.guruId !== "ALL") {
    conditions.push({
      petugas: {
        some: { guruId: query.guruId },
      },
    });
  }

  if (query.search.length > 0) {
    conditions.push({
      OR: [
        { namaTkRa: { contains: query.search, mode: "insensitive" } },
        { nomorSurat: { contains: query.search, mode: "insensitive" } },
        { alamat: { contains: query.search, mode: "insensitive" } },
        { namaKepalaTk: { contains: query.search, mode: "insensitive" } },
        {
          petugas: {
            some: {
              guru: {
                namaLengkap: { contains: query.search, mode: "insensitive" },
              },
            },
          },
        },
      ],
    });
  }

  const where: Prisma.TargetSosialisasiWhereInput =
    conditions.length > 0 ? { AND: conditions } : {};
  const skip = (query.page - 1) * query.pageSize;

  const [rows, totalCount] = await Promise.all([
    prisma.targetSosialisasi.findMany({
      where,
      skip,
      take: query.pageSize,
      orderBy: [{ [query.sortBy]: query.sortOrder }, { createdAt: "desc" }],
      include: SOSIALISASI_INCLUDE,
    }),
    prisma.targetSosialisasi.count({ where }),
  ]);

  return { rows, totalCount };
}

export async function findSosialisasiById(
  id: string
): Promise<TargetSosialisasiDbRecord | null> {
  return prisma.targetSosialisasi.findUnique({
    where: { id },
    include: SOSIALISASI_INCLUDE,
  });
}

export async function findSosialisasiByNomorSurat(
  nomorSurat: string,
  excludeId?: string
): Promise<{ id: string; namaTkRa: string } | null> {
  return prisma.targetSosialisasi.findFirst({
    where: {
      nomorSurat,
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { id: true, namaTkRa: true },
  });
}

export async function findLastNomorSuratForYear(
  suffix: string
): Promise<string[]> {
  const rows = await prisma.targetSosialisasi.findMany({
    where: { nomorSurat: { endsWith: suffix } },
    select: { nomorSurat: true },
  });
  return rows.map((r) => r.nomorSurat);
}

export interface SosialisasiPersistData {
  nomorSurat: string;
  namaTkRa: string;
  npsn: string | null;
  alamat: string;
  namaKepalaTk: string | null;
  noHpKontak: string | null;
  tanggalKunjungan: Date | null;
  waktuKunjungan: string | null;
  tempat: string | null;
  timPelaksana: string | null;
  perihal: string;
  isiTambahan: string | null;
  jumlahSiswaTk: number | null;
  status: StatusSosialisasi;
  catatanHasil: string | null;
}

export async function createSosialisasiWithAudit(params: {
  data: SosialisasiPersistData;
  petugasAssignments: Array<{ guruId: string; peran: string }>;
  actorUserId: string;
}): Promise<TargetSosialisasiDbRecord> {
  return prisma.$transaction(async (tx) => {
    const created = await tx.targetSosialisasi.create({
      data: {
        ...params.data,
        ...(params.petugasAssignments.length > 0
          ? {
              petugas: {
                create: params.petugasAssignments.map((p) => ({
                  guruId: p.guruId,
                  peran: p.peran,
                })),
              },
            }
          : {}),
      },
      include: SOSIALISASI_INCLUDE,
    });

    await tx.auditLog.create({
      data: {
        userId: params.actorUserId,
        action: "CREATE_SOSIALISASI_TK",
        targetType: "TARGET_SOSIALISASI",
        targetId: created.id,
        details: {
          nomorSurat: created.nomorSurat,
          namaTkRa: created.namaTkRa,
          status: created.status,
          petugasCount: created.petugas.length,
          petugas: created.petugas.map((p) => `${p.guru.namaLengkap} (${p.peran})`),
        },
      },
    });

    return created;
  });
}

export async function updateSosialisasiWithAudit(params: {
  id: string;
  data: SosialisasiPersistData;
  petugasAssignments: Array<{ guruId: string; peran: string }>;
  actorUserId: string;
  previousStatus: StatusSosialisasi;
}): Promise<TargetSosialisasiDbRecord> {
  return prisma.$transaction(async (tx) => {
    await tx.targetSosialisasiPetugas.deleteMany({
      where: { sosialisasiId: params.id },
    });

    const updated = await tx.targetSosialisasi.update({
      where: { id: params.id },
      data: {
        ...params.data,
        ...(params.petugasAssignments.length > 0
          ? {
              petugas: {
                create: params.petugasAssignments.map((p) => ({
                  guruId: p.guruId,
                  peran: p.peran,
                })),
              },
            }
          : {}),
      },
      include: SOSIALISASI_INCLUDE,
    });

    await tx.auditLog.create({
      data: {
        userId: params.actorUserId,
        action: "UPDATE_SOSIALISASI_TK",
        targetType: "TARGET_SOSIALISASI",
        targetId: updated.id,
        details: {
          nomorSurat: updated.nomorSurat,
          namaTkRa: updated.namaTkRa,
          previousStatus: params.previousStatus,
          newStatus: updated.status,
          petugasCount: updated.petugas.length,
          petugas: updated.petugas.map((p) => `${p.guru.namaLengkap} (${p.peran})`),
        },
      },
    });

    return updated;
  });
}

export async function bulkUpdateStatusSosialisasiWithAudit(params: {
  ids: string[];
  status: StatusSosialisasi;
  actorUserId: string;
}): Promise<number> {
  return prisma.$transaction(async (tx) => {
    const res = await tx.targetSosialisasi.updateMany({
      where: { id: { in: params.ids } },
      data: { status: params.status },
    });

    await tx.auditLog.create({
      data: {
        userId: params.actorUserId,
        action: "BULK_STATUS_SOSIALISASI",
        targetType: "TARGET_SOSIALISASI",
        targetId: `BATCH_${params.status}`,
        details: {
          status: params.status,
          updatedCount: res.count,
        },
      },
    });

    return res.count;
  });
}

export async function deleteSosialisasiWithAudit(params: {
  id: string;
  nomorSurat: string;
  namaTkRa: string;
  actorUserId: string;
}): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.targetSosialisasi.delete({
      where: { id: params.id },
    });

    await tx.auditLog.create({
      data: {
        userId: params.actorUserId,
        action: "DELETE_SOSIALISASI_TK",
        targetType: "TARGET_SOSIALISASI",
        targetId: params.id,
        details: {
          nomorSurat: params.nomorSurat,
          namaTkRa: params.namaTkRa,
        },
      },
    });
  });
}
