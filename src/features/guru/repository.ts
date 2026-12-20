import type { Prisma, Role } from "@/generated/prisma/client";
import type { GuruTableQueryInput } from "@/features/guru/schema";
import { prisma } from "@/lib/prisma";

export interface GuruRowRecord {
  id: string;
  nip: string | null;
  namaLengkap: string;
  email: string;
  noHpWa: string | null;
  jabatanSekolah: string | null;
  statusKepegawaian: string | null;
  isActive: boolean;
  userId: string | null;
  createdAt: Date;
  updatedAt: Date;
  user: {
    id: string;
    name: string;
    email: string;
    role: Role;
    isActive: boolean;
    rolePanitiaId: string | null;
    rolePanitia: {
      id: string;
      kode: string;
      nama: string;
    } | null;
  } | null;
}

export interface RoleOptionRecord {
  id: string;
  kode: string;
  nama: string;
  deskripsi: string | null;
  isActive: boolean;
}

function buildGuruWhere(query: GuruTableQueryInput): Prisma.GuruWhereInput {
  const conditions: Prisma.GuruWhereInput[] = [];

  if (query.search) {
    conditions.push({
      OR: [
        { namaLengkap: { contains: query.search, mode: "insensitive" } },
        { email: { contains: query.search, mode: "insensitive" } },
        { nip: { contains: query.search, mode: "insensitive" } },
        { jabatanSekolah: { contains: query.search, mode: "insensitive" } },
      ],
    });
  }

  if (query.status === "ACTIVE") {
    conditions.push({ isActive: true });
  } else if (query.status === "INACTIVE") {
    conditions.push({ isActive: false });
  } else if (query.status === "PANITIA") {
    conditions.push({ userId: { not: null } });
  } else if (query.status === "NON_PANITIA") {
    conditions.push({ userId: null });
  }

  return conditions.length > 0 ? { AND: conditions } : {};
}

const guruSelect = {
  id: true,
  nip: true,
  namaLengkap: true,
  email: true,
  noHpWa: true,
  jabatanSekolah: true,
  statusKepegawaian: true,
  isActive: true,
  userId: true,
  createdAt: true,
  updatedAt: true,
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      rolePanitiaId: true,
      rolePanitia: {
        select: {
          id: true,
          kode: true,
          nama: true,
        },
      },
    },
  },
} satisfies Prisma.GuruSelect;

export async function queryGuruTable(query: GuruTableQueryInput): Promise<{
  items: GuruRowRecord[];
  totalCount: number;
}> {
  const where = buildGuruWhere(query);
  const skip = (query.page - 1) * query.pageSize;

  const [items, totalCount] = await prisma.$transaction([
    prisma.guru.findMany({
      where,
      skip,
      take: query.pageSize,
      orderBy: { [query.sortBy]: query.sortOrder },
      select: guruSelect,
    }),
    prisma.guru.count({ where }),
  ]);

  return { items, totalCount };
}

export async function findActiveRoleOptions(): Promise<RoleOptionRecord[]> {
  return prisma.rolePanitia.findMany({
    where: { isActive: true },
    orderBy: [{ isSystem: "desc" }, { nama: "asc" }],
    select: {
      id: true,
      kode: true,
      nama: true,
      deskripsi: true,
      isActive: true,
    },
  });
}

export async function findRoleOptionById(
  id: string
): Promise<RoleOptionRecord | null> {
  return prisma.rolePanitia.findUnique({
    where: { id },
    select: {
      id: true,
      kode: true,
      nama: true,
      deskripsi: true,
      isActive: true,
    },
  });
}

export async function findGuruById(id: string): Promise<GuruRowRecord | null> {
  return prisma.guru.findUnique({
    where: { id },
    select: guruSelect,
  });
}

export async function findGuruByIds(ids: string[]): Promise<GuruRowRecord[]> {
  return prisma.guru.findMany({
    where: { id: { in: ids } },
    select: guruSelect,
  });
}

export async function findGuruByEmail(
  email: string
): Promise<GuruRowRecord | null> {
  return prisma.guru.findUnique({
    where: { email: email.toLowerCase().trim() },
    select: guruSelect,
  });
}

export async function findGuruByNip(nip: string): Promise<{ id: string } | null> {
  return prisma.guru.findUnique({
    where: { nip },
    select: { id: true },
  });
}

export async function createGuruRecord(data: {
  nip: string | null;
  namaLengkap: string;
  email: string;
  noHpWa: string | null;
  jabatanSekolah: string | null;
  statusKepegawaian: string | null;
  isActive: boolean;
}): Promise<GuruRowRecord> {
  return prisma.guru.create({
    data,
    select: guruSelect,
  });
}

export async function updateGuruRecord(
  id: string,
  data: {
    nip: string | null;
    namaLengkap: string;
    email: string;
    noHpWa: string | null;
    jabatanSekolah: string | null;
    statusKepegawaian: string | null;
    isActive: boolean;
  }
): Promise<GuruRowRecord> {
  return prisma.guru.update({
    where: { id },
    data,
    select: guruSelect,
  });
}

export async function deleteGuruRecord(id: string): Promise<void> {
  await prisma.guru.delete({
    where: { id },
  });
}

export async function findUserByEmailForLink(email: string) {
  return prisma.user.findUnique({
    where: { email: email.toLowerCase().trim() },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      rolePanitiaId: true,
      isActive: true,
    },
  });
}

export async function assignUserRoleForGuru(params: {
  guruId: string;
  userId?: string;
  name: string;
  email: string;
  passwordHash?: string;
  rolePanitiaId: string;
}): Promise<"CREATED" | "UPDATED"> {
  if (params.userId) {
    await prisma.$transaction([
      prisma.user.update({
        where: { id: params.userId },
        data: {
          name: params.name,
          rolePanitiaId: params.rolePanitiaId,
          isActive: true,
        },
      }),
      prisma.guru.update({
        where: { id: params.guruId },
        data: { userId: params.userId },
      }),
    ]);
    return "UPDATED";
  }

  if (!params.passwordHash) {
    throw new Error("Password awal wajib diisi untuk membuat akun panitia baru.");
  }

  const created = await prisma.user.create({
    data: {
      name: params.name,
      email: params.email,
      passwordHash: params.passwordHash,
      role: "PANITIA",
      rolePanitiaId: params.rolePanitiaId,
      isActive: true,
    },
    select: { id: true },
  });

  await prisma.guru.update({
    where: { id: params.guruId },
    data: { userId: created.id },
  });

  return "CREATED";
}

export async function insertGuruAuditLog(params: {
  userId: string;
  action: string;
  targetId: string;
  details: Prisma.InputJsonValue;
}): Promise<void> {
  await prisma.auditLog.create({
    data: {
      userId: params.userId,
      action: params.action,
      targetType: "GURU",
      targetId: params.targetId,
      details: params.details,
    },
  });
}
