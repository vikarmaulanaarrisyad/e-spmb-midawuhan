import type {
  JenisDokumen,
  JenisKelamin,
  Prisma,
  Role,
  StatusDokumen,
  StatusPendaftaran,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import type {
  AuditLogQueryInput,
  PendaftarFilterQueryInput,
} from "@/features/verifikasi/schema";

export interface AdminDokumenRecord {
  id: string;
  jenis: JenisDokumen;
  namaFile: string;
  mimeType: string;
  ukuranByte: number;
  driveFileId: string;
  status: StatusDokumen;
  catatan: string | null;
}

export interface AdminPendaftarRecord {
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
  pekerjaanAyah: string | null;
  namaIbu: string;
  pekerjaanIbu: string | null;
  namaWali: string | null;
  noHpWa: string;
  emailOrtu: string | null;
  driveFolderId: string | null;
  penanggungJawabId: string | null;
  submittedAt: Date | null;
  status: StatusPendaftaran;
  catatanVerifikasi: string | null;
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
    email: string;
    role: Role;
    rolePanitia: {
      nama: string;
    } | null;
  } | null;
  verifiedBy: {
    id: string;
    name: string;
  } | null;
  dokumen: AdminDokumenRecord[];
}

export interface PenanggungJawabOptionRecord {
  id: string;
  name: string;
  roleLabel: string;
}

export interface GelombangOptionRecord {
  id: string;
  nama: string;
  tahunAjaran: string;
  isActive: boolean;
}

export interface DashboardQuotaPerWaveRecord {
  id: string;
  nama: string;
  tahunAjaran: string;
  kuota: number;
  terisiKuota: number;
  isActive: boolean;
}

export interface DashboardTeacherBreakdownRecord {
  key: string;
  label: string;
  roleLabel: string;
  total: number;
  diterima: number;
}

export interface DashboardSummaryDbData {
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
  waves: DashboardQuotaPerWaveRecord[];
  teacherBreakdown: DashboardTeacherBreakdownRecord[];
  recentPendaftars: Array<{
    id: string;
    nomorPendaftaran: string;
    namaLengkap: string;
    jenisKelamin: JenisKelamin;
    status: StatusPendaftaran;
    createdAt: Date;
    gelombang: {
      nama: string;
    };
    penanggungJawab: {
      name: string;
    } | null;
  }>;
}

export interface AuditLogDbRecord {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  details: Prisma.JsonValue;
  createdAt: Date;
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

export interface AcceptedPendaftarExportRecord {
  nomorPendaftaran: string;
  namaLengkap: string;
  nik: string;
  nisn: string | null;
  noKk: string;
  noAktaLahir: string | null;
  tempatLahir: string;
  tanggalLahir: Date;
  jenisKelamin: JenisKelamin;
  agama: string;
  kewarganegaraan: string;
  anakKe: number | null;
  jumlahSaudara: number | null;
  citaCita: string | null;
  hobi: string | null;
  tinggalDengan: string | null;
  jarakKeSekolah: string | null;
  transportasi: string | null;
  asalSekolah: string | null;
  npsnAsal: string | null;
  noKip: string | null;
  alamat: string;
  rt: string | null;
  rw: string | null;
  desaKelurahan: string | null;
  kecamatan: string | null;
  kabupaten: string | null;
  provinsi: string | null;
  kodePos: string | null;
  namaKepalaKeluarga: string | null;
  namaAyah: string;
  statusAyah: string | null;
  nikAyah: string | null;
  tempatLahirAyah: string | null;
  tanggalLahirAyah: Date | null;
  pendidikanAyah: string | null;
  pekerjaanAyah: string | null;
  penghasilanAyah: string | null;
  namaIbu: string;
  statusIbu: string | null;
  nikIbu: string | null;
  tempatLahirIbu: string | null;
  tanggalLahirIbu: Date | null;
  pendidikanIbu: string | null;
  pekerjaanIbu: string | null;
  penghasilanIbu: string | null;
  namaWali: string | null;
  nikWali: string | null;
  hubunganWali: string | null;
  pendidikanWali: string | null;
  pekerjaanWali: string | null;
  penghasilanWali: string | null;
  noHpWa: string;
  emailOrtu: string | null;
  isDaftarUlang: boolean;
  lembagaTujuan: "MI_01" | "MI_02" | null;
  kelasPenempatan: string | null;
  nisMadrasah: string | null;
  createdAt: Date;
  verifiedAt: Date | null;
  gelombang: {
    nama: string;
    tahunAjaran: string;
  };
}

const ADMIN_PENDAFTAR_SELECT = {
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
  pekerjaanAyah: true,
  namaIbu: true,
  pekerjaanIbu: true,
  namaWali: true,
  noHpWa: true,
  emailOrtu: true,
  driveFolderId: true,
  penanggungJawabId: true,
  submittedAt: true,
  status: true,
  catatanVerifikasi: true,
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
      email: true,
      role: true,
      rolePanitia: {
        select: { nama: true },
      },
    },
  },
  verifiedBy: {
    select: {
      id: true,
      name: true,
    },
  },
  dokumen: {
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      jenis: true,
      namaFile: true,
      mimeType: true,
      ukuranByte: true,
      driveFileId: true,
      status: true,
      catatan: true,
    },
  },
} satisfies Prisma.PendaftarSelect;

export async function runInTransaction<T>(
  callback: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  return prisma.$transaction(callback);
}

/**
 * Mengambil statistik ringkas dashboard admin dan sisa kuota per gelombang.
 */
export async function findDashboardSummary(
  scopeUserId?: string
): Promise<DashboardSummaryDbData> {
  const scopeWhere: Prisma.PendaftarWhereInput = scopeUserId
    ? { penanggungJawabId: scopeUserId }
    : {};

  const [
    statusCounts,
    genderCounts,
    acceptedGenderCounts,
    sudahDaftarUlang,
    sudahKelas,
    waves,
    quotaUsageGrouped,
    recentPendaftars,
    teacherGrouped,
  ] = await Promise.all([
    prisma.pendaftar.groupBy({
      by: ["status"],
      where: scopeWhere,
      _count: { _all: true },
    }),
    prisma.pendaftar.groupBy({
      by: ["jenisKelamin"],
      where: scopeWhere,
      _count: { _all: true },
    }),
    prisma.pendaftar.groupBy({
      by: ["jenisKelamin"],
      where: { ...scopeWhere, status: "DITERIMA" },
      _count: { _all: true },
    }),
    prisma.pendaftar.count({
      where: { ...scopeWhere, status: "DITERIMA", isDaftarUlang: true },
    }),
    prisma.pendaftar.count({
      where: {
        ...scopeWhere,
        status: "DITERIMA",
        AND: [
          { kelasPenempatan: { not: null } },
          { kelasPenempatan: { not: "" } },
        ],
      },
    }),
    prisma.gelombangPendaftaran.findMany({
      orderBy: [{ isActive: "desc" }, { tanggalMulai: "desc" }],
      select: {
        id: true,
        nama: true,
        tahunAjaran: true,
        kuota: true,
        isActive: true,
      },
    }),
    prisma.pendaftar.groupBy({
      by: ["gelombangId"],
      where: { status: { not: "DITOLAK" } },
      _count: { _all: true },
    }),
    prisma.pendaftar.findMany({
      where: scopeWhere,
      take: 6,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        nomorPendaftaran: true,
        namaLengkap: true,
        jenisKelamin: true,
        status: true,
        createdAt: true,
        gelombang: {
          select: { nama: true },
        },
        penanggungJawab: {
          select: { name: true },
        },
      },
    }),
    scopeUserId
      ? Promise.resolve([])
      : prisma.pendaftar.groupBy({
          by: ["penanggungJawabId", "status"],
          _count: { _all: true },
        }),
  ]);

  const countMap: Record<StatusPendaftaran, number> = {
    DRAFT: 0,
    MENUNGGU_VERIFIKASI: 0,
    PERLU_PERBAIKAN: 0,
    TERVERIFIKASI: 0,
    DITERIMA: 0,
    DITOLAK: 0,
  };

  let totalPendaftar = 0;
  for (const row of statusCounts) {
    countMap[row.status] = row._count._all;
    totalPendaftar += row._count._all;
  }

  let lakiLaki = 0;
  let perempuan = 0;
  for (const row of genderCounts) {
    if (row.jenisKelamin === "LAKI_LAKI") {
      lakiLaki = row._count._all;
    } else if (row.jenisKelamin === "PEREMPUAN") {
      perempuan = row._count._all;
    }
  }

  let diterimaLakiLaki = 0;
  let diterimaPerempuan = 0;
  for (const row of acceptedGenderCounts) {
    if (row.jenisKelamin === "LAKI_LAKI") {
      diterimaLakiLaki = row._count._all;
    } else if (row.jenisKelamin === "PEREMPUAN") {
      diterimaPerempuan = row._count._all;
    }
  }

  const quotaMap: Record<string, number> = {};
  for (const item of quotaUsageGrouped) {
    quotaMap[item.gelombangId] = item._count._all;
  }

  let teacherBreakdown: DashboardTeacherBreakdownRecord[] = [];
  if (!scopeUserId && teacherGrouped.length > 0) {
    const teacherIds = Array.from(
      new Set(
        teacherGrouped
          .map((item) => item.penanggungJawabId)
          .filter((id): id is string => Boolean(id))
      )
    );

    const teacherUsers =
      teacherIds.length > 0
        ? await prisma.user.findMany({
            where: { id: { in: teacherIds } },
            select: {
              id: true,
              name: true,
              role: true,
              rolePanitia: { select: { nama: true } },
            },
          })
        : [];

    const userMeta = new Map(
      teacherUsers.map((u) => [
        u.id,
        {
          name: u.name,
          roleLabel:
            u.role === "SUPERADMIN"
              ? "Superadmin"
              : u.rolePanitia?.nama ?? "Panitia",
        },
      ])
    );

    const aggMap = new Map<string, DashboardTeacherBreakdownRecord>();
    for (const row of teacherGrouped) {
      const key = row.penanggungJawabId ?? "ONLINE";
      const meta = row.penanggungJawabId
        ? userMeta.get(row.penanggungJawabId)
        : null;
      const current = aggMap.get(key) ?? {
        key,
        label: meta ? meta.name : "Pendaftaran Mandiri (Online)",
        roleLabel: meta ? meta.roleLabel : "Portal Wali Murid",
        total: 0,
        diterima: 0,
      };
      current.total += row._count._all;
      if (row.status === "DITERIMA") {
        current.diterima += row._count._all;
      }
      aggMap.set(key, current);
    }

    teacherBreakdown = Array.from(aggMap.values()).sort(
      (a, b) => b.total - a.total
    );
  }

  return {
    totalPendaftar,
    lakiLaki,
    perempuan,
    diterimaLakiLaki,
    diterimaPerempuan,
    draft: countMap.DRAFT,
    menungguVerifikasi: countMap.MENUNGGU_VERIFIKASI,
    perluPerbaikan: countMap.PERLU_PERBAIKAN,
    terverifikasi: countMap.TERVERIFIKASI,
    diterima: countMap.DITERIMA,
    ditolak: countMap.DITOLAK,
    sudahDaftarUlang,
    sudahKelas,
    waves: waves.map((wave) => ({
      ...wave,
      terisiKuota: quotaMap[wave.id] ?? 0,
    })),
    teacherBreakdown,
    recentPendaftars,
  };
}

/**
 * Mengambil daftar penanggung jawab (guru/panitia) untuk filter admin/verifikator.
 */
export async function findPenanggungJawabOptions(): Promise<
  PenanggungJawabOptionRecord[]
> {
  const users = await prisma.user.findMany({
    where: { isActive: true },
    orderBy: [{ role: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      role: true,
      rolePanitia: {
        select: { nama: true },
      },
    },
  });

  return users.map((u) => ({
    id: u.id,
    name: u.name,
    roleLabel:
      u.role === "SUPERADMIN"
        ? "Superadmin"
        : u.rolePanitia?.nama ?? "Panitia",
  }));
}

/**
 * Mengambil daftar gelombang untuk opsi dropdown filter.
 */
export async function findGelombangOptions(): Promise<GelombangOptionRecord[]> {
  return prisma.gelombangPendaftaran.findMany({
    orderBy: [{ isActive: "desc" }, { tanggalMulai: "desc" }],
    select: {
      id: true,
      nama: true,
      tahunAjaran: true,
      isActive: true,
    },
  });
}

/**
 * Query server-side pagination, sorting, & filtering untuk DataTable pendaftar.
 */
export async function findPendaftarPaginated(
  query: PendaftarFilterQueryInput,
  scopeUserId?: string
): Promise<{ rows: AdminPendaftarRecord[]; totalCount: number }> {
  const conditions: Prisma.PendaftarWhereInput[] = [];

  if (scopeUserId) {
    conditions.push({ penanggungJawabId: scopeUserId });
  } else if (query.penanggungJawabId && query.penanggungJawabId !== "ALL") {
    if (query.penanggungJawabId === "ONLINE") {
      conditions.push({ penanggungJawabId: null });
    } else {
      conditions.push({ penanggungJawabId: query.penanggungJawabId });
    }
  }

  if (query.search.length > 0) {
    conditions.push({
      OR: [
        { namaLengkap: { contains: query.search, mode: "insensitive" } },
        { nomorPendaftaran: { contains: query.search, mode: "insensitive" } },
        { nik: { contains: query.search, mode: "insensitive" } },
      ],
    });
  }

  if (query.status !== "ALL") {
    conditions.push({ status: query.status });
  }

  if (query.gelombangId !== "ALL") {
    conditions.push({ gelombangId: query.gelombangId });
  }

  const where: Prisma.PendaftarWhereInput =
    conditions.length > 0 ? { AND: conditions } : {};

  const orderBy: Prisma.PendaftarOrderByWithRelationInput = {
    [query.sortBy]: query.sortOrder,
  };

  const skip = (query.page - 1) * query.pageSize;

  const [rows, totalCount] = await Promise.all([
    prisma.pendaftar.findMany({
      where,
      orderBy,
      skip,
      take: query.pageSize,
      select: ADMIN_PENDAFTAR_SELECT,
    }),
    prisma.pendaftar.count({ where }),
  ]);

  return { rows, totalCount };
}

export async function findPendaftarByIdForAdmin(
  id: string
): Promise<AdminPendaftarRecord | null> {
  return prisma.pendaftar.findUnique({
    where: { id },
    select: ADMIN_PENDAFTAR_SELECT,
  });
}

export async function findPendaftarsByIdsForWorkflow(ids: string[]) {
  return prisma.pendaftar.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      nomorPendaftaran: true,
      namaLengkap: true,
      status: true,
      penanggungJawabId: true,
      gelombangId: true,
      gelombang: {
        select: { nama: true },
      },
    },
  });
}

export async function submitPendaftarBatchTx(
  tx: Prisma.TransactionClient,
  params: {
    ids: string[];
    actorUserId: string;
    submittedAt: Date;
    assignOwnerIfNull?: boolean;
  }
): Promise<void> {
  await tx.pendaftar.updateMany({
    where: {
      id: { in: params.ids },
      status: { in: ["DRAFT", "PERLU_PERBAIKAN"] },
    },
    data: {
      status: "MENUNGGU_VERIFIKASI",
      submittedAt: params.submittedAt,
      catatanVerifikasi: null,
      verifiedById: null,
      verifiedAt: null,
    },
  });

  if (params.assignOwnerIfNull) {
    await tx.pendaftar.updateMany({
      where: {
        id: { in: params.ids },
        penanggungJawabId: null,
      },
      data: {
        penanggungJawabId: params.actorUserId,
      },
    });
  }
}

export async function advanceStageBatchTx(
  tx: Prisma.TransactionClient,
  params: {
    ids: string[];
    targetStatus: "TERVERIFIKASI" | "DITERIMA";
    verifiedById: string;
    verifiedAt: Date;
  }
): Promise<void> {
  await tx.pendaftar.updateMany({
    where: {
      id: { in: params.ids },
    },
    data: {
      status: params.targetStatus,
      catatanVerifikasi: null,
      verifiedById: params.verifiedById,
      verifiedAt: params.verifiedAt,
    },
  });
}

export async function updatePendaftarStatusRecord(
  tx: Prisma.TransactionClient,
  input: {
    pendaftarId: string;
    status: StatusPendaftaran;
    catatanVerifikasi: string | null;
    verifiedById: string | null;
    verifiedAt: Date | null;
  }
): Promise<AdminPendaftarRecord> {
  return tx.pendaftar.update({
    where: { id: input.pendaftarId },
    data: {
      status: input.status,
      catatanVerifikasi: input.catatanVerifikasi,
      verifiedById: input.verifiedById,
      verifiedAt: input.verifiedAt,
    },
    select: ADMIN_PENDAFTAR_SELECT,
  });
}

export async function findDokumenByIdForAdmin(dokumenId: string) {
  return prisma.dokumenPendaftar.findUnique({
    where: { id: dokumenId },
    select: {
      id: true,
      pendaftarId: true,
      jenis: true,
      namaFile: true,
      mimeType: true,
      ukuranByte: true,
      status: true,
      catatan: true,
      pendaftar: {
        select: {
          nomorPendaftaran: true,
          namaLengkap: true,
        },
      },
    },
  });
}

export async function updateDokumenStatusRecord(
  tx: Prisma.TransactionClient,
  input: {
    dokumenId: string;
    status: StatusDokumen;
    catatan: string | null;
  }
) {
  return tx.dokumenPendaftar.update({
    where: { id: input.dokumenId },
    data: {
      status: input.status,
      catatan: input.catatan,
    },
    select: {
      id: true,
      pendaftarId: true,
      jenis: true,
      namaFile: true,
      mimeType: true,
      ukuranByte: true,
      status: true,
      catatan: true,
    },
  });
}

export async function lockWaveAndCountQuotaTx(
  tx: Prisma.TransactionClient,
  gelombangId: string
): Promise<{ kuota: number; terisi: number }> {
  const rows = await tx.$queryRaw<Array<{ id: string; kuota: number }>>`
    SELECT "id", "kuota" FROM "GelombangPendaftaran" WHERE "id" = ${gelombangId} FOR UPDATE
  `;
  const wave = rows[0];
  if (!wave) {
    throw new Error("Gelombang pendaftaran terkait tidak ditemukan.");
  }
  const terisi = await tx.pendaftar.count({
    where: {
      gelombangId,
      status: { not: "DITOLAK" },
    },
  });
  return { kuota: wave.kuota, terisi };
}

export async function deletePendaftarRecord(
  tx: Prisma.TransactionClient,
  pendaftarId: string
): Promise<void> {
  await tx.pendaftar.delete({
    where: { id: pendaftarId },
  });
}

export async function createVerifikasiAuditLog(
  tx: Prisma.TransactionClient,
  input: {
    userId: string;
    action: string;
    targetType: string;
    targetId: string;
    pendaftarId?: string | null;
    details: Prisma.InputJsonValue;
  }
): Promise<void> {
  await tx.auditLog.create({
    data: {
      userId: input.userId,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId,
      pendaftarId: input.pendaftarId ?? null,
      details: input.details,
    },
  });
}

/**
 * Mengambil seluruh data pendaftar berstatus `DITERIMA` untuk export Excel EMIS/RDM.
 */
export async function findAcceptedPendaftarForExport(
  gelombangId?: string,
  kelas?: string,
  lembaga?: string,
  scopeUserId?: string
): Promise<AcceptedPendaftarExportRecord[]> {
  const normalizedWaveId = gelombangId?.trim();
  const normalizedKelas = kelas?.trim();
  const normalizedLembaga = lembaga?.trim();

  const conditions: Prisma.PendaftarWhereInput[] = [{ status: "DITERIMA" }];
  if (scopeUserId) {
    conditions.push({ penanggungJawabId: scopeUserId });
  }
  if (normalizedWaveId && normalizedWaveId !== "ALL") {
    conditions.push({ gelombangId: normalizedWaveId });
  }
  if (normalizedKelas && normalizedKelas !== "ALL") {
    if (normalizedKelas === "UNASSIGNED") {
      conditions.push({
        OR: [{ kelasPenempatan: null }, { kelasPenempatan: "" }],
      });
    } else {
      conditions.push({ kelasPenempatan: normalizedKelas });
    }
  }
  if (normalizedLembaga && normalizedLembaga !== "ALL") {
    if (normalizedLembaga === "UNASSIGNED") {
      conditions.push({ lembagaTujuan: null });
    } else if (
      normalizedLembaga === "MI_01" ||
      normalizedLembaga === "MI_02"
    ) {
      conditions.push({ lembagaTujuan: normalizedLembaga });
    }
  }

  return prisma.pendaftar.findMany({
    where: { AND: conditions },
    orderBy: [{ kelasPenempatan: "asc" }, { nomorPendaftaran: "asc" }],
    select: {
      nomorPendaftaran: true,
      namaLengkap: true,
      nik: true,
      nisn: true,
      noKk: true,
      noAktaLahir: true,
      tempatLahir: true,
      tanggalLahir: true,
      jenisKelamin: true,
      agama: true,
      kewarganegaraan: true,
      anakKe: true,
      jumlahSaudara: true,
      citaCita: true,
      hobi: true,
      tinggalDengan: true,
      jarakKeSekolah: true,
      transportasi: true,
      asalSekolah: true,
      npsnAsal: true,
      noKip: true,
      alamat: true,
      rt: true,
      rw: true,
      desaKelurahan: true,
      kecamatan: true,
      kabupaten: true,
      provinsi: true,
      kodePos: true,
      namaKepalaKeluarga: true,
      namaAyah: true,
      statusAyah: true,
      nikAyah: true,
      tempatLahirAyah: true,
      tanggalLahirAyah: true,
      pendidikanAyah: true,
      pekerjaanAyah: true,
      penghasilanAyah: true,
      namaIbu: true,
      statusIbu: true,
      nikIbu: true,
      tempatLahirIbu: true,
      tanggalLahirIbu: true,
      pendidikanIbu: true,
      pekerjaanIbu: true,
      penghasilanIbu: true,
      namaWali: true,
      nikWali: true,
      hubunganWali: true,
      pendidikanWali: true,
      pekerjaanWali: true,
      penghasilanWali: true,
      noHpWa: true,
      emailOrtu: true,
      isDaftarUlang: true,
      lembagaTujuan: true,
      kelasPenempatan: true,
      nisMadrasah: true,
      createdAt: true,
      verifiedAt: true,
      gelombang: {
        select: {
          nama: true,
          tahunAjaran: true,
        },
      },
    },
  });
}

/**
 * Query server-side pagination, sorting, & filtering untuk tabel AuditLog.
 */
export async function findAuditLogsPaginated(
  query: AuditLogQueryInput
): Promise<{ rows: AuditLogDbRecord[]; totalCount: number; actions: string[] }> {
  const conditions: Prisma.AuditLogWhereInput[] = [];

  if (query.search.length > 0) {
    conditions.push({
      OR: [
        { action: { contains: query.search, mode: "insensitive" } },
        { targetId: { contains: query.search, mode: "insensitive" } },
        { user: { name: { contains: query.search, mode: "insensitive" } } },
        { user: { email: { contains: query.search, mode: "insensitive" } } },
        {
          pendaftar: {
            namaLengkap: { contains: query.search, mode: "insensitive" },
          },
        },
        {
          pendaftar: {
            nomorPendaftaran: { contains: query.search, mode: "insensitive" },
          },
        },
      ],
    });
  }

  if (query.action !== "ALL") {
    conditions.push({ action: query.action });
  }

  const where: Prisma.AuditLogWhereInput =
    conditions.length > 0 ? { AND: conditions } : {};

  const skip = (query.page - 1) * query.pageSize;

  const [rows, totalCount, distinctActions] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: query.sortOrder },
      skip,
      take: query.pageSize,
      select: {
        id: true,
        action: true,
        targetType: true,
        targetId: true,
        details: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
        pendaftar: {
          select: {
            id: true,
            nomorPendaftaran: true,
            namaLengkap: true,
          },
        },
      },
    }),
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      distinct: ["action"],
      select: { action: true },
      orderBy: { action: "asc" },
    }),
  ]);

  return {
    rows,
    totalCount,
    actions: distinctActions.map((item) => item.action),
  };
}
