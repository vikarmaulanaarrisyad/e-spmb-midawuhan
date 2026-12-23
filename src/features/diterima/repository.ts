import type {
  JenisKelamin,
  LembagaTujuan,
  Prisma,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import type { DiterimaFilterQueryValues } from "@/features/diterima/schema";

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
  lembagaTujuan: LembagaTujuan | null;
  kelasPenempatan: string | null;
  nisMadrasah: string | null;
  catatanDaftarUlang: string | null;
  dapatSeragamSekolah: boolean;
  dapatKerudung: boolean;
  dapatBahanSeragam: boolean;
  ukuranSeragam: string | null;
  tanggalAmbilPerlengkapan: Date | null;
  catatanPerlengkapan: string | null;
  ruangTesAkademik: string | null;
  noPesertaTes: string | null;
  jadwalTesAkademik: string | null;
  catatanTesAkademik: string | null;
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

export interface RuangTesGuruOptionRecord {
  id: string;
  nip: string | null;
  namaLengkap: string;
  jabatanSekolah: string | null;
  noHpWa: string | null;
}

export interface RuangTesPengawasItem {
  id: string;
  ruangNama: string;
  guruId: string;
  nip: string | null;
  namaLengkap: string;
  jabatanSekolah: string | null;
  noHpWa: string | null;
  peran: string;
  lokasiRuang: string | null;
  jadwalTes: string | null;
  catatan: string | null;
}

export interface RuangTesBreakdownItem {
  nama: string;
  total: number;
  lakiLaki: number;
  perempuan: number;
  lokasiRuang: string | null;
  jadwalTes: string | null;
  catatan: string | null;
  pengawas: RuangTesPengawasItem[];
}

export interface DiterimaSummaryRecord {
  totalDiterima: number;
  sudahDaftarUlang: number;
  belumDaftarUlang: number;
  sudahKelas: number;
  sudahNis: number;
  perlengkapanLengkap: number;
  belumLengkapPerlengkapan: number;
  sudahSeragam: number;
  sudahKerudung: number;
  sudahBahan: number;
  jumlahMi01: number;
  jumlahMi02: number;
  belumDitetapkanLembaga: number;
  sudahRuangTes: number;
  belumRuangTes: number;
  ruangOptions: string[];
  ruangBreakdown: RuangTesBreakdownItem[];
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
  lembagaTujuan: true,
  kelasPenempatan: true,
  nisMadrasah: true,
  catatanDaftarUlang: true,
  dapatSeragamSekolah: true,
  dapatKerudung: true,
  dapatBahanSeragam: true,
  ukuranSeragam: true,
  tanggalAmbilPerlengkapan: true,
  catatanPerlengkapan: true,
  ruangTesAkademik: true,
  noPesertaTes: true,
  jadwalTesAkademik: true,
  catatanTesAkademik: true,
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
    perlengkapanLengkap,
    sudahSeragam,
    sudahKerudung,
    sudahBahan,
    jumlahMi01,
    jumlahMi02,
    sudahRuangTes,
    distinctKelasRows,
    groupedRuangRows,
    pengawasRows,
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
    prisma.pendaftar.count({
      where: {
        ...baseWhere,
        dapatSeragamSekolah: true,
        dapatKerudung: true,
        dapatBahanSeragam: true,
      },
    }),
    prisma.pendaftar.count({
      where: { ...baseWhere, dapatSeragamSekolah: true },
    }),
    prisma.pendaftar.count({
      where: { ...baseWhere, dapatKerudung: true },
    }),
    prisma.pendaftar.count({
      where: { ...baseWhere, dapatBahanSeragam: true },
    }),
    prisma.pendaftar.count({
      where: { ...baseWhere, lembagaTujuan: "MI_01" },
    }),
    prisma.pendaftar.count({
      where: { ...baseWhere, lembagaTujuan: "MI_02" },
    }),
    prisma.pendaftar.count({
      where: {
        ...baseWhere,
        AND: [
          { ruangTesAkademik: { not: null } },
          { ruangTesAkademik: { not: "" } },
        ],
      },
    }),
    prisma.pendaftar.findMany({
      where: {
        ...baseWhere,
        kelasPenempatan: { not: null },
      },
      distinct: ["kelasPenempatan"],
      orderBy: { kelasPenempatan: "asc" },
      select: { kelasPenempatan: true },
    }),
    prisma.pendaftar.groupBy({
      by: ["ruangTesAkademik", "jenisKelamin"],
      where: {
        ...baseWhere,
        AND: [
          { ruangTesAkademik: { not: null } },
          { ruangTesAkademik: { not: "" } },
        ],
      },
      _count: { _all: true },
    }),
    prisma.ruangTesPengawas.findMany({
      orderBy: [{ ruangNama: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        ruangNama: true,
        guruId: true,
        peran: true,
        lokasiRuang: true,
        jadwalTes: true,
        catatan: true,
        guru: {
          select: {
            nip: true,
            namaLengkap: true,
            jabatanSekolah: true,
            noHpWa: true,
          },
        },
      },
    }),
  ]);

  const kelasOptions = distinctKelasRows
    .map((item) => item.kelasPenempatan)
    .filter((val): val is string => Boolean(val && val.trim().length > 0));

  const ruangMap = new Map<string, RuangTesBreakdownItem>();
  for (const row of groupedRuangRows) {
    const nama = row.ruangTesAkademik?.trim();
    if (!nama) {
      continue;
    }
    const entry = ruangMap.get(nama) ?? {
      nama,
      total: 0,
      lakiLaki: 0,
      perempuan: 0,
      lokasiRuang: null,
      jadwalTes: null,
      catatan: null,
      pengawas: [],
    };
    const count = row._count._all;
    entry.total += count;
    if (row.jenisKelamin === "LAKI_LAKI") {
      entry.lakiLaki += count;
    } else {
      entry.perempuan += count;
    }
    ruangMap.set(nama, entry);
  }

  for (const pRow of pengawasRows) {
    const nama = pRow.ruangNama.trim();
    if (!nama) continue;
    const entry = ruangMap.get(nama) ?? {
      nama,
      total: 0,
      lakiLaki: 0,
      perempuan: 0,
      lokasiRuang: null,
      jadwalTes: null,
      catatan: null,
      pengawas: [],
    };
    if (!entry.lokasiRuang && pRow.lokasiRuang) {
      entry.lokasiRuang = pRow.lokasiRuang;
    }
    if (!entry.jadwalTes && pRow.jadwalTes) {
      entry.jadwalTes = pRow.jadwalTes;
    }
    if (!entry.catatan && pRow.catatan) {
      entry.catatan = pRow.catatan;
    }
    entry.pengawas.push({
      id: pRow.id,
      ruangNama: nama,
      guruId: pRow.guruId,
      nip: pRow.guru.nip,
      namaLengkap: pRow.guru.namaLengkap,
      jabatanSekolah: pRow.guru.jabatanSekolah,
      noHpWa: pRow.guru.noHpWa,
      peran: pRow.peran,
      lokasiRuang: pRow.lokasiRuang,
      jadwalTes: pRow.jadwalTes,
      catatan: pRow.catatan,
    });
    ruangMap.set(nama, entry);
  }

  const ruangBreakdown = Array.from(ruangMap.values()).sort((a, b) =>
    a.nama.localeCompare(b.nama, "id-ID", { numeric: true })
  );
  const ruangOptions = ruangBreakdown.map((item) => item.nama);

  return {
    totalDiterima,
    sudahDaftarUlang,
    belumDaftarUlang: Math.max(0, totalDiterima - sudahDaftarUlang),
    sudahKelas,
    sudahNis,
    perlengkapanLengkap,
    belumLengkapPerlengkapan: Math.max(0, totalDiterima - perlengkapanLengkap),
    sudahSeragam,
    sudahKerudung,
    sudahBahan,
    jumlahMi01,
    jumlahMi02,
    belumDitetapkanLembaga: Math.max(
      0,
      totalDiterima - jumlahMi01 - jumlahMi02
    ),
    sudahRuangTes,
    belumRuangTes: Math.max(0, totalDiterima - sudahRuangTes),
    ruangOptions,
    ruangBreakdown,
    kelasOptions,
  };
}

function buildDiterimaWhere(
  query: DiterimaFilterQueryValues,
  scopeUserId?: string
): Prisma.PendaftarWhereInput {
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

  if (query.perlengkapanFilter === "LENGKAP") {
    conditions.push({
      dapatSeragamSekolah: true,
      dapatKerudung: true,
      dapatBahanSeragam: true,
    });
  } else if (query.perlengkapanFilter === "SEBAGIAN") {
    conditions.push({
      OR: [
        { dapatSeragamSekolah: true },
        { dapatKerudung: true },
        { dapatBahanSeragam: true },
      ],
      NOT: {
        AND: [
          { dapatSeragamSekolah: true },
          { dapatKerudung: true },
          { dapatBahanSeragam: true },
        ],
      },
    });
  } else if (query.perlengkapanFilter === "BELUM_DAPAT") {
    conditions.push({
      dapatSeragamSekolah: false,
      dapatKerudung: false,
      dapatBahanSeragam: false,
    });
  } else if (query.perlengkapanFilter === "BELUM_SERAGAM") {
    conditions.push({ dapatSeragamSekolah: false });
  } else if (query.perlengkapanFilter === "BELUM_KERUDUNG") {
    conditions.push({ dapatKerudung: false });
  } else if (query.perlengkapanFilter === "BELUM_BAHAN") {
    conditions.push({ dapatBahanSeragam: false });
  }

  if (query.lembagaFilter === "UNASSIGNED") {
    conditions.push({ lembagaTujuan: null });
  } else if (query.lembagaFilter === "MI_01") {
    conditions.push({ lembagaTujuan: "MI_01" });
  } else if (query.lembagaFilter === "MI_02") {
    conditions.push({ lembagaTujuan: "MI_02" });
  }

  if (query.kelasFilter === "UNASSIGNED") {
    conditions.push({
      OR: [{ kelasPenempatan: null }, { kelasPenempatan: "" }],
    });
  } else if (query.kelasFilter !== "ALL") {
    conditions.push({ kelasPenempatan: query.kelasFilter });
  }

  if (query.ruangTesFilter === "UNASSIGNED") {
    conditions.push({
      OR: [{ ruangTesAkademik: null }, { ruangTesAkademik: "" }],
    });
  } else if (query.ruangTesFilter !== "ALL") {
    conditions.push({ ruangTesAkademik: query.ruangTesFilter });
  }

  if (query.search.length > 0) {
    conditions.push({
      OR: [
        { namaLengkap: { contains: query.search, mode: "insensitive" } },
        { nomorPendaftaran: { contains: query.search, mode: "insensitive" } },
        { nik: { contains: query.search, mode: "insensitive" } },
        { nisMadrasah: { contains: query.search, mode: "insensitive" } },
        { noPesertaTes: { contains: query.search, mode: "insensitive" } },
        { ruangTesAkademik: { contains: query.search, mode: "insensitive" } },
      ],
    });
  }

  return { AND: conditions };
}

/**
 * Query server-side pagination, sorting, & filtering untuk tabel Murid Diterima.
 */
export async function findDiterimaPaginated(
  query: DiterimaFilterQueryValues,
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
  const where = buildDiterimaWhere(query, scopeUserId);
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

/**
 * Mengambil seluruh baris yang cocok dengan filter (maks 500) untuk keperluan cetak penuh lintas halaman.
 */
export async function findDiterimaForPrint(
  query: DiterimaFilterQueryValues,
  scopeUserId?: string,
  orderByRuang?: boolean
): Promise<DiterimaDbRecord[]> {
  const where = buildDiterimaWhere(query, scopeUserId);
  return prisma.pendaftar.findMany({
    where,
    orderBy: orderByRuang
      ? [
          { ruangTesAkademik: "asc" },
          { noPesertaTes: "asc" },
          { namaLengkap: "asc" },
        ]
      : [
          { kelasPenempatan: "asc" },
          { nomorPendaftaran: "asc" },
          { namaLengkap: "asc" },
        ],
    take: 500,
    select: DITERIMA_SELECT,
  });
}

export async function findDiterimaById(
  pendaftarId: string
): Promise<DiterimaDbRecord | null> {
  return prisma.pendaftar.findFirst({
    where: { id: pendaftarId, status: "DITERIMA" },
    select: DITERIMA_SELECT,
  });
}

export async function findDiterimaByScopeForBatch(input: {
  targetScope: "SELECTED" | "UNASSIGNED_RUANG" | "ALL_DITERIMA";
  pendaftarIds: string[];
  gelombangId?: string;
  scopeUserId?: string;
}) {
  const conditions: Prisma.PendaftarWhereInput[] = [{ status: "DITERIMA" }];

  if (input.scopeUserId) {
    conditions.push({ penanggungJawabId: input.scopeUserId });
  }
  if (input.gelombangId && input.gelombangId !== "ALL") {
    conditions.push({ gelombangId: input.gelombangId });
  }

  if (input.targetScope === "SELECTED") {
    conditions.push({ id: { in: input.pendaftarIds } });
  } else if (input.targetScope === "UNASSIGNED_RUANG") {
    conditions.push({
      OR: [{ ruangTesAkademik: null }, { ruangTesAkademik: "" }],
    });
  }

  return prisma.pendaftar.findMany({
    where: { AND: conditions },
    orderBy: [
      { jenisKelamin: "asc" },
      { nomorPendaftaran: "asc" },
      { namaLengkap: "asc" },
    ],
    select: {
      id: true,
      nomorPendaftaran: true,
      namaLengkap: true,
      jenisKelamin: true,
      isDaftarUlang: true,
      tanggalDaftarUlang: true,
      kelasPenempatan: true,
      nisMadrasah: true,
      ruangTesAkademik: true,
      noPesertaTes: true,
    },
  });
}

export async function findExistingRoomOccupancyTx(
  tx: Prisma.TransactionClient,
  excludeIds: string[]
): Promise<Map<string, number>> {
  const rows = await tx.pendaftar.groupBy({
    by: ["ruangTesAkademik"],
    where: {
      status: "DITERIMA",
      id: { notIn: excludeIds },
      AND: [
        { ruangTesAkademik: { not: null } },
        { ruangTesAkademik: { not: "" } },
      ],
    },
    _count: { _all: true },
  });

  const map = new Map<string, number>();
  for (const row of rows) {
    const nama = row.ruangTesAkademik?.trim();
    if (nama) {
      map.set(nama, row._count._all);
    }
  }
  return map;
}

export async function findConflictingNoPesertaTesOwnerTx(
  tx: Prisma.TransactionClient,
  noPesertaTes: string,
  excludePendaftarId: string
): Promise<{ id: string; namaLengkap: string } | null> {
  return tx.pendaftar.findFirst({
    where: {
      noPesertaTes,
      id: { not: excludePendaftarId },
    },
    select: {
      id: true,
      namaLengkap: true,
    },
  });
}

export async function findMaxNoPesertaTesSuffixByPrefixTx(
  tx: Prisma.TransactionClient,
  prefix: string
): Promise<number> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`peserta-tes:${prefix}`}))`;

  const rows = await tx.pendaftar.findMany({
    where: {
      noPesertaTes: { startsWith: prefix },
    },
    select: { noPesertaTes: true },
  });

  let maxNum = 0;
  for (const row of rows) {
    if (!row.noPesertaTes || row.noPesertaTes.length <= prefix.length) {
      continue;
    }
    const tail = row.noPesertaTes.slice(prefix.length);
    if (/^\d+$/.test(tail)) {
      const parsed = Number(tail);
      if (Number.isSafeInteger(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }
  return maxNum;
}

export async function findConflictingNisOwnerTx(
  tx: Prisma.TransactionClient,
  nisMadrasah: string,
  excludePendaftarId: string
): Promise<{ id: string; namaLengkap: string } | null> {
  return tx.pendaftar.findFirst({
    where: {
      nisMadrasah,
      id: { not: excludePendaftarId },
    },
    select: {
      id: true,
      namaLengkap: true,
    },
  });
}

export async function findMaxNisSuffixByPrefixTx(
  tx: Prisma.TransactionClient,
  prefix: string
): Promise<number> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`nis:${prefix}`}))`;

  const rows = await tx.pendaftar.findMany({
    where: {
      nisMadrasah: { startsWith: prefix },
    },
    select: { nisMadrasah: true },
  });

  let maxNum = 0;
  for (const row of rows) {
    if (!row.nisMadrasah || row.nisMadrasah.length <= prefix.length) {
      continue;
    }
    const tail = row.nisMadrasah.slice(prefix.length);
    if (/^\d+$/.test(tail)) {
      const parsed = Number(tail);
      if (Number.isSafeInteger(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }
  return maxNum;
}

export async function updateSingleDiterimaTx(
  tx: Prisma.TransactionClient,
  input: {
    pendaftarId: string;
    updateSection?:
      | "ALL"
      | "DAFTAR_ULANG"
      | "PERLENGKAPAN"
      | "RUANG_TES"
      | "PENEMPATAN";
    isDaftarUlang: boolean;
    tanggalDaftarUlang: Date | null;
    lembagaTujuan: LembagaTujuan | null;
    kelasPenempatan: string | null;
    nisMadrasah: string | null;
    catatanDaftarUlang: string | null;
    dapatSeragamSekolah: boolean;
    dapatKerudung: boolean;
    dapatBahanSeragam: boolean;
    ukuranSeragam: string | null;
    tanggalAmbilPerlengkapan: Date | null;
    catatanPerlengkapan: string | null;
    ruangTesAkademik: string | null;
    noPesertaTes: string | null;
    jadwalTesAkademik: string | null;
    catatanTesAkademik: string | null;
  }
): Promise<DiterimaDbRecord> {
  const section = input.updateSection ?? "ALL";

  if (section === "DAFTAR_ULANG") {
    return tx.pendaftar.update({
      where: { id: input.pendaftarId },
      data: {
        isDaftarUlang: input.isDaftarUlang,
        tanggalDaftarUlang: input.tanggalDaftarUlang,
        catatanDaftarUlang: input.catatanDaftarUlang,
      },
      select: DITERIMA_SELECT,
    });
  }

  if (section === "PERLENGKAPAN") {
    return tx.pendaftar.update({
      where: { id: input.pendaftarId },
      data: {
        dapatSeragamSekolah: input.dapatSeragamSekolah,
        dapatKerudung: input.dapatKerudung,
        dapatBahanSeragam: input.dapatBahanSeragam,
        ukuranSeragam: input.ukuranSeragam,
        tanggalAmbilPerlengkapan: input.tanggalAmbilPerlengkapan,
        catatanPerlengkapan: input.catatanPerlengkapan,
      },
      select: DITERIMA_SELECT,
    });
  }

  if (section === "RUANG_TES") {
    return tx.pendaftar.update({
      where: { id: input.pendaftarId },
      data: {
        ruangTesAkademik: input.ruangTesAkademik,
        noPesertaTes: input.noPesertaTes,
        jadwalTesAkademik: input.jadwalTesAkademik,
        catatanTesAkademik: input.catatanTesAkademik,
      },
      select: DITERIMA_SELECT,
    });
  }

  if (section === "PENEMPATAN") {
    return tx.pendaftar.update({
      where: { id: input.pendaftarId },
      data: {
        lembagaTujuan: input.lembagaTujuan,
        kelasPenempatan: input.kelasPenempatan,
        nisMadrasah: input.nisMadrasah,
        catatanDaftarUlang: input.catatanDaftarUlang,
      },
      select: DITERIMA_SELECT,
    });
  }

  return tx.pendaftar.update({
    where: { id: input.pendaftarId },
    data: {
      isDaftarUlang: input.isDaftarUlang,
      tanggalDaftarUlang: input.tanggalDaftarUlang,
      lembagaTujuan: input.lembagaTujuan,
      kelasPenempatan: input.kelasPenempatan,
      nisMadrasah: input.nisMadrasah,
      catatanDaftarUlang: input.catatanDaftarUlang,
      dapatSeragamSekolah: input.dapatSeragamSekolah,
      dapatKerudung: input.dapatKerudung,
      dapatBahanSeragam: input.dapatBahanSeragam,
      ukuranSeragam: input.ukuranSeragam,
      tanggalAmbilPerlengkapan: input.tanggalAmbilPerlengkapan,
      catatanPerlengkapan: input.catatanPerlengkapan,
      ruangTesAkademik: input.ruangTesAkademik,
      noPesertaTes: input.noPesertaTes,
      jadwalTesAkademik: input.jadwalTesAkademik,
      catatanTesAkademik: input.catatanTesAkademik,
    },
    select: DITERIMA_SELECT,
  });
}

export async function toggleSinglePerlengkapanFieldTx(
  tx: Prisma.TransactionClient,
  input: {
    pendaftarId: string;
    item: "SERAGAM" | "KERUDUNG" | "BAHAN";
    value: boolean;
    now: Date;
  }
): Promise<DiterimaDbRecord> {
  const updated = await tx.pendaftar.update({
    where: { id: input.pendaftarId },
    data: {
      ...(input.item === "SERAGAM" ? { dapatSeragamSekolah: input.value } : {}),
      ...(input.item === "KERUDUNG" ? { dapatKerudung: input.value } : {}),
      ...(input.item === "BAHAN" ? { dapatBahanSeragam: input.value } : {}),
    },
    select: DITERIMA_SELECT,
  });

  const hasAny =
    updated.dapatSeragamSekolah ||
    updated.dapatKerudung ||
    updated.dapatBahanSeragam;

  if (hasAny && !updated.tanggalAmbilPerlengkapan) {
    return tx.pendaftar.update({
      where: { id: input.pendaftarId },
      data: { tanggalAmbilPerlengkapan: input.now },
      select: DITERIMA_SELECT,
    });
  }

  if (!hasAny && updated.tanggalAmbilPerlengkapan) {
    return tx.pendaftar.update({
      where: { id: input.pendaftarId },
      data: { tanggalAmbilPerlengkapan: null },
      select: DITERIMA_SELECT,
    });
  }

  return updated;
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

export async function findActiveGuruOptionsForRuangTes(): Promise<
  RuangTesGuruOptionRecord[]
> {
  return prisma.guru.findMany({
    where: { isActive: true },
    orderBy: [{ namaLengkap: "asc" }],
    select: {
      id: true,
      nip: true,
      namaLengkap: true,
      jabatanSekolah: true,
      noHpWa: true,
    },
  });
}

export async function replaceRuangTesPengawasTx(
  tx: Prisma.TransactionClient,
  input: {
    ruangNama: string;
    lokasiRuang: string | null;
    jadwalTes: string | null;
    catatan: string | null;
    assignments: Array<{ guruId: string; peran: string }>;
  }
): Promise<void> {
  await tx.ruangTesPengawas.deleteMany({
    where: { ruangNama: input.ruangNama },
  });

  if (input.assignments.length > 0) {
    await tx.ruangTesPengawas.createMany({
      data: input.assignments.map((item) => ({
        ruangNama: input.ruangNama,
        guruId: item.guruId,
        peran: item.peran,
        lokasiRuang: input.lokasiRuang,
        jadwalTes: input.jadwalTes,
        catatan: input.catatan,
      })),
    });
  }
}
