import type {
  JenisDokumen,
  JenisKelamin,
  Prisma,
  StatusPendaftaran,
} from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export interface AdminWaveOption {
  id: string;
  nama: string;
  tahunAjaran: string;
  kuota: number;
  terisiKuota: number;
  isActive: boolean;
}

export interface PendaftarEmisPersistInput {
  gelombangId: string;
  penanggungJawabId?: string | null;
  submittedAt?: Date | null;
  status: StatusPendaftaran;
  catatanVerifikasi: string | null;
  verifiedById: string | null;
  verifiedAt: Date | null;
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
}

export interface UpsertDokumenDbInput {
  jenis: JenisDokumen;
  namaFile: string;
  mimeType: string;
  ukuranByte: number;
  driveFileId: string;
}

export async function runInTransaction<T>(
  callback: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  return prisma.$transaction(callback);
}

/**
 * Mengambil seluruh daftar gelombang beserta hitungan kuota terisi untuk form admin.
 */
export async function findGelombangForAdminInput(): Promise<AdminWaveOption[]> {
  const [waves, usage] = await Promise.all([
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
  ]);

  const usageMap: Record<string, number> = {};
  for (const row of usage) {
    usageMap[row.gelombangId] = row._count._all;
  }

  return waves.map((wave) => ({
    ...wave,
    terisiKuota: usageMap[wave.id] ?? 0,
  }));
}

export async function findGelombangByIdSimple(id: string) {
  return prisma.gelombangPendaftaran.findUnique({
    where: { id },
    select: {
      id: true,
      nama: true,
      tahunAjaran: true,
      kuota: true,
      isActive: true,
    },
  });
}

export async function countQuotaUsageByGelombangId(
  gelombangId: string,
  tx?: Prisma.TransactionClient
): Promise<number> {
  const client = tx ?? prisma;
  return client.pendaftar.count({
    where: {
      gelombangId,
      status: { not: "DITOLAK" },
    },
  });
}

export async function lockGelombangAndCheckQuota(
  tx: Prisma.TransactionClient,
  gelombangId: string
): Promise<{ kuota: number; terisi: number }> {
  const rows = await tx.$queryRaw<Array<{ id: string; kuota: number }>>`
    SELECT "id", "kuota" FROM "GelombangPendaftaran" WHERE "id" = ${gelombangId} FOR UPDATE
  `;
  const waveRow = rows[0];
  if (!waveRow) {
    throw new Error("Gelombang pendaftaran yang dipilih tidak ditemukan.");
  }
  const terisi = await countQuotaUsageByGelombangId(gelombangId, tx);
  return { kuota: waveRow.kuota, terisi };
}

export async function findPendaftarByNikExcludeId(
  nik: string,
  excludeId?: string
) {
  return prisma.pendaftar.findFirst({
    where: {
      nik,
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: {
      id: true,
      nomorPendaftaran: true,
    },
  });
}

export async function findLastNomorPendaftaranByPrefix(
  prefix: string,
  tx?: Prisma.TransactionClient
): Promise<string | null> {
  const client = tx ?? prisma;
  const rows = await client.pendaftar.findMany({
    where: {
      nomorPendaftaran: { startsWith: prefix },
    },
    select: { nomorPendaftaran: true },
  });

  if (rows.length === 0) {
    return null;
  }

  let maxNum = 0;
  let maxNomor: string | null = null;
  for (const row of rows) {
    const seq = Number(row.nomorPendaftaran.split("-")[2]);
    if (Number.isFinite(seq) && seq >= maxNum) {
      maxNum = seq;
      maxNomor = row.nomorPendaftaran;
    }
  }
  return maxNomor;
}

export async function findPendaftarsEmisForPdf(
  ids: string[],
  scopeUserId?: string
) {
  return prisma.pendaftar.findMany({
    where: {
      id: { in: ids },
      ...(scopeUserId ? { penanggungJawabId: scopeUserId } : {}),
    },
    orderBy: { nomorPendaftaran: "asc" },
    include: {
      gelombang: {
        select: {
          nama: true,
          tahunAjaran: true,
        },
      },
      penanggungJawab: {
        select: {
          name: true,
          rolePanitia: {
            select: { nama: true },
          },
        },
      },
      dokumen: {
        select: {
          jenis: true,
        },
      },
    },
  });
}

export async function findPendaftarForAdminEdit(id: string) {
  return prisma.pendaftar.findUnique({
    where: { id },
    include: {
      gelombang: {
        select: {
          id: true,
          nama: true,
          tahunAjaran: true,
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
        },
      },
    },
  });
}

export async function createPendaftarByAdminRecord(
  tx: Prisma.TransactionClient,
  data: PendaftarEmisPersistInput & {
    nomorPendaftaran: string;
    driveFolderId: string | null;
  },
  dokumenList: UpsertDokumenDbInput[]
) {
  return tx.pendaftar.create({
    data: {
      ...data,
      ...(dokumenList.length > 0
        ? {
            dokumen: {
              create: dokumenList,
            },
          }
        : {}),
    },
    select: {
      id: true,
      nomorPendaftaran: true,
      namaLengkap: true,
    },
  });
}

export async function updatePendaftarByAdminRecord(
  tx: Prisma.TransactionClient,
  id: string,
  data: PendaftarEmisPersistInput & {
    driveFolderId?: string | null;
  }
) {
  return tx.pendaftar.update({
    where: { id },
    data,
    select: {
      id: true,
      nomorPendaftaran: true,
      namaLengkap: true,
    },
  });
}

export async function upsertDokumenPendaftarRecord(
  tx: Prisma.TransactionClient,
  pendaftarId: string,
  doc: UpsertDokumenDbInput
) {
  return tx.dokumenPendaftar.upsert({
    where: {
      pendaftarId_jenis: {
        pendaftarId,
        jenis: doc.jenis,
      },
    },
    update: {
      namaFile: doc.namaFile,
      mimeType: doc.mimeType,
      ukuranByte: doc.ukuranByte,
      driveFileId: doc.driveFileId,
      status: "BELUM_DIVERIFIKASI",
      catatan: null,
    },
    create: {
      pendaftarId,
      jenis: doc.jenis,
      namaFile: doc.namaFile,
      mimeType: doc.mimeType,
      ukuranByte: doc.ukuranByte,
      driveFileId: doc.driveFileId,
    },
  });
}

export async function createAdminPendaftarAuditLog(
  tx: Prisma.TransactionClient,
  input: {
    userId: string;
    action: string;
    targetType?: string;
    targetId: string;
    pendaftarId?: string | null;
    details: Prisma.InputJsonValue;
  }
) {
  await tx.auditLog.create({
    data: {
      userId: input.userId,
      action: input.action,
      targetType: input.targetType ?? "PENDAFTAR",
      targetId: input.targetId,
      pendaftarId: input.pendaftarId ?? null,
      details: input.details,
    },
  });
}
