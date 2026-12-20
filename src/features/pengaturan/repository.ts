import type { Prisma, Role } from "@/generated/prisma/client";
import type {
  RoleTableQueryInput,
  UserTableQueryInput,
} from "@/features/pengaturan/schema";
import { prisma } from "@/lib/prisma";

export interface RolePanitiaRecord {
  id: string;
  kode: string;
  nama: string;
  deskripsi: string | null;
  permissions: string[];
  isSystem: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  _count: {
    users: number;
  };
}

export interface PanitiaUserRecord {
  id: string;
  name: string;
  email: string;
  role: Role;
  rolePanitiaId: string | null;
  isActive: boolean;
  createdAt: Date;
  rolePanitia: {
    id: string;
    kode: string;
    nama: string;
  } | null;
  guru: {
    id: string;
    namaLengkap: string;
    jabatanSekolah: string | null;
  } | null;
}

export interface UnlinkedGuruOption {
  id: string;
  namaLengkap: string;
  email: string;
  jabatanSekolah: string | null;
}

const roleSelect = {
  id: true,
  kode: true,
  nama: true,
  deskripsi: true,
  permissions: true,
  isSystem: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      users: true,
    },
  },
} satisfies Prisma.RolePanitiaSelect;

const userSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  rolePanitiaId: true,
  isActive: true,
  createdAt: true,
  rolePanitia: {
    select: {
      id: true,
      kode: true,
      nama: true,
    },
  },
  guru: {
    select: {
      id: true,
      namaLengkap: true,
      jabatanSekolah: true,
    },
  },
} satisfies Prisma.UserSelect;

export async function queryRoleTable(query: RoleTableQueryInput): Promise<{
  items: RolePanitiaRecord[];
  totalCount: number;
}> {
  const where: Prisma.RolePanitiaWhereInput = query.search
    ? {
        OR: [
          { nama: { contains: query.search, mode: "insensitive" } },
          { kode: { contains: query.search, mode: "insensitive" } },
          { deskripsi: { contains: query.search, mode: "insensitive" } },
        ],
      }
    : {};

  const skip = (query.page - 1) * query.pageSize;

  const [items, totalCount] = await prisma.$transaction([
    prisma.rolePanitia.findMany({
      where,
      skip,
      take: query.pageSize,
      orderBy: [{ isSystem: "desc" }, { [query.sortBy]: query.sortOrder }],
      select: roleSelect,
    }),
    prisma.rolePanitia.count({ where }),
  ]);

  return { items, totalCount };
}

export async function findAllRoleOptions() {
  return prisma.rolePanitia.findMany({
    where: { isActive: true },
    orderBy: [{ isSystem: "desc" }, { nama: "asc" }],
    select: {
      id: true,
      kode: true,
      nama: true,
    },
  });
}

export async function findRoleById(id: string): Promise<RolePanitiaRecord | null> {
  return prisma.rolePanitia.findUnique({
    where: { id },
    select: roleSelect,
  });
}

export async function findRoleByNamaOrKode(nama: string, kode: string) {
  return prisma.rolePanitia.findFirst({
    where: {
      OR: [
        { nama: { equals: nama, mode: "insensitive" } },
        { kode: { equals: kode, mode: "insensitive" } },
      ],
    },
    select: { id: true, nama: true, kode: true },
  });
}

export async function createRoleRecord(data: {
  kode: string;
  nama: string;
  deskripsi: string | null;
  permissions: string[];
  isActive: boolean;
}): Promise<RolePanitiaRecord> {
  return prisma.rolePanitia.create({
    data: {
      ...data,
      isSystem: false,
    },
    select: roleSelect,
  });
}

export async function updateRoleRecord(
  id: string,
  data: {
    kode: string;
    nama: string;
    deskripsi: string | null;
    permissions: string[];
    isActive: boolean;
  }
): Promise<RolePanitiaRecord> {
  return prisma.rolePanitia.update({
    where: { id },
    data,
    select: roleSelect,
  });
}

export async function deleteRoleRecord(id: string): Promise<void> {
  await prisma.rolePanitia.delete({
    where: { id },
  });
}

export async function queryUserTable(query: UserTableQueryInput): Promise<{
  items: PanitiaUserRecord[];
  totalCount: number;
}> {
  const conditions: Prisma.UserWhereInput[] = [];

  if (query.search) {
    conditions.push({
      OR: [
        { name: { contains: query.search, mode: "insensitive" } },
        { email: { contains: query.search, mode: "insensitive" } },
        {
          rolePanitia: {
            nama: { contains: query.search, mode: "insensitive" },
          },
        },
      ],
    });
  }

  if (query.rolePanitiaId && query.rolePanitiaId !== "ALL") {
    if (query.rolePanitiaId === "SUPERADMIN") {
      conditions.push({ role: "SUPERADMIN" });
    } else {
      conditions.push({ rolePanitiaId: query.rolePanitiaId });
    }
  }

  const where: Prisma.UserWhereInput =
    conditions.length > 0 ? { AND: conditions } : {};
  const skip = (query.page - 1) * query.pageSize;

  const [items, totalCount] = await prisma.$transaction([
    prisma.user.findMany({
      where,
      skip,
      take: query.pageSize,
      orderBy: [{ role: "asc" }, { [query.sortBy]: query.sortOrder }],
      select: userSelect,
    }),
    prisma.user.count({ where }),
  ]);

  return { items, totalCount };
}

export async function findUnlinkedActiveGurus(): Promise<UnlinkedGuruOption[]> {
  return prisma.guru.findMany({
    where: {
      isActive: true,
      userId: null,
    },
    orderBy: { namaLengkap: "asc" },
    select: {
      id: true,
      namaLengkap: true,
      email: true,
      jabatanSekolah: true,
    },
  });
}

export async function findUserRecordById(
  id: string
): Promise<PanitiaUserRecord | null> {
  return prisma.user.findUnique({
    where: { id },
    select: userSelect,
  });
}

export async function findUserRecordByEmail(email: string) {
  return prisma.user.findUnique({
    where: { email: email.toLowerCase().trim() },
    select: { id: true },
  });
}

export async function createPanitiaUserRecord(params: {
  name: string;
  email: string;
  passwordHash: string;
  rolePanitiaId: string;
  isActive: boolean;
  guruId?: string | null;
}): Promise<PanitiaUserRecord> {
  return prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        name: params.name,
        email: params.email,
        passwordHash: params.passwordHash,
        role: "PANITIA",
        rolePanitiaId: params.rolePanitiaId,
        isActive: params.isActive,
      },
      select: userSelect,
    });

    if (params.guruId) {
      await tx.guru.update({
        where: { id: params.guruId },
        data: { userId: created.id },
      });
    }

    return created;
  });
}

export async function updatePanitiaUserRecord(
  id: string,
  data: {
    name: string;
    email: string;
    rolePanitiaId?: string | null;
    passwordHash?: string;
    isActive: boolean;
  }
): Promise<PanitiaUserRecord> {
  return prisma.user.update({
    where: { id },
    data: {
      name: data.name,
      email: data.email,
      ...(data.rolePanitiaId !== undefined
        ? { rolePanitiaId: data.rolePanitiaId }
        : {}),
      ...(data.passwordHash ? { passwordHash: data.passwordHash } : {}),
      isActive: data.isActive,
    },
    select: userSelect,
  });
}

export async function deletePanitiaUserRecord(id: string): Promise<void> {
  await prisma.user.delete({
    where: { id },
  });
}

export async function insertPengaturanAuditLog(params: {
  userId: string;
  action: string;
  targetType: "ROLE_PANITIA" | "USER";
  targetId: string;
  details: Prisma.InputJsonValue;
}): Promise<void> {
  await prisma.auditLog.create({
    data: {
      userId: params.userId,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId,
      details: params.details,
    },
  });
}
