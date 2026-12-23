import type { Prisma, Role } from "@/generated/prisma/client";
import type {
  RoleTableQueryInput,
  UserTableQueryInput,
} from "@/features/pengaturan/schema";
import { prisma } from "@/lib/prisma";

export interface MadrasahSettingsRecord {
  id: string;
  namaMadrasah: string;
  npsn: string;
  alamatMadrasah: string;
  noWaPanitia: string;
  jamLayanan: string;
  tahunAjaranAktif: string;
  namaKepalaMadrasah: string;
  nipKepalaMadrasah: string;
  namaKetuaPanitia: string;
  kopBaris1: string;
  kopBaris2: string;
  kopKontak: string;
  kopPosisiLogo: string;
  kopPerataanText: string;
  kopLogoKiriDataUrl: string | null;
  kopLogoKananDataUrl: string | null;
  namaMi01: string;
  npsnMi01: string;
  kepalaMi01: string;
  nipKepalaMi01: string;
  namaMi02: string;
  npsnMi02: string;
  kepalaMi02: string;
  nipKepalaMi02: string;
  updatedAt: Date;
}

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
    isActive: boolean;
  } | null;
  guru: {
    id: string;
    namaLengkap: string;
    email: string;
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
      isActive: true,
    },
  },
  guru: {
    select: {
      id: true,
      namaLengkap: true,
      email: true,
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

  const [items, totalCount] = await Promise.all([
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
    orderBy: [{ isActive: "desc" }, { isSystem: "desc" }, { nama: "asc" }],
    select: {
      id: true,
      kode: true,
      nama: true,
      isActive: true,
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

export async function createRoleWithAudit(params: {
  data: {
    kode: string;
    nama: string;
    deskripsi: string | null;
    permissions: string[];
    isActive: boolean;
  };
  actorUserId: string;
}): Promise<RolePanitiaRecord> {
  return prisma.$transaction(async (tx) => {
    const created = await tx.rolePanitia.create({
      data: {
        ...params.data,
        isSystem: false,
      },
      select: roleSelect,
    });

    await tx.auditLog.create({
      data: {
        userId: params.actorUserId,
        action: "CREATE_ROLE_PANITIA",
        targetType: "ROLE_PANITIA",
        targetId: created.id,
        details: {
          kode: created.kode,
          nama: created.nama,
          permissions: created.permissions,
        },
      },
    });

    return created;
  });
}

export async function updateRoleWithAudit(params: {
  id: string;
  data: {
    kode: string;
    nama: string;
    deskripsi: string | null;
    permissions: string[];
    isActive: boolean;
  };
  actorUserId: string;
  before: {
    nama: string;
    permissions: string[];
    isActive: boolean;
  };
}): Promise<RolePanitiaRecord> {
  return prisma.$transaction(async (tx) => {
    const updated = await tx.rolePanitia.update({
      where: { id: params.id },
      data: params.data,
      select: roleSelect,
    });

    await tx.auditLog.create({
      data: {
        userId: params.actorUserId,
        action: "UPDATE_ROLE_PANITIA",
        targetType: "ROLE_PANITIA",
        targetId: updated.id,
        details: {
          kode: updated.kode,
          nama: updated.nama,
          before: params.before,
          after: {
            nama: updated.nama,
            permissions: updated.permissions,
            isActive: updated.isActive,
          },
        },
      },
    });

    return updated;
  });
}

export async function deleteRoleWithAudit(params: {
  id: string;
  kode: string;
  nama: string;
  actorUserId: string;
}): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.rolePanitia.delete({
      where: { id: params.id },
    });

    await tx.auditLog.create({
      data: {
        userId: params.actorUserId,
        action: "DELETE_ROLE_PANITIA",
        targetType: "ROLE_PANITIA",
        targetId: params.id,
        details: {
          kode: params.kode,
          nama: params.nama,
        },
      },
    });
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

  const [items, totalCount] = await Promise.all([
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

export async function findGuruLinkCandidateById(id: string) {
  return prisma.guru.findUnique({
    where: { id },
    select: {
      id: true,
      namaLengkap: true,
      email: true,
      isActive: true,
      userId: true,
    },
  });
}

export async function findGuruByEmailConflict(
  email: string,
  excludeGuruId?: string
) {
  return prisma.guru.findFirst({
    where: {
      email: email.toLowerCase().trim(),
      ...(excludeGuruId ? { id: { not: excludeGuruId } } : {}),
    },
    select: { id: true, userId: true, isActive: true },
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

export async function createPanitiaUserWithAudit(params: {
  name: string;
  email: string;
  passwordHash: string;
  rolePanitiaId: string;
  roleNama: string;
  isActive: boolean;
  guruId?: string | null;
  actorUserId: string;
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
        data: {
          userId: created.id,
          namaLengkap: params.name,
          email: params.email,
        },
      });
    }

    await tx.auditLog.create({
      data: {
        userId: params.actorUserId,
        action: "CREATE_USER_PANITIA",
        targetType: "USER",
        targetId: created.id,
        details: {
          email: created.email,
          rolePanitia: params.roleNama,
          linkedGuruId: params.guruId ?? null,
        },
      },
    });

    return created;
  });
}

export async function updatePanitiaUserWithAudit(params: {
  id: string;
  data: {
    name: string;
    email: string;
    rolePanitiaId?: string | null;
    passwordHash?: string;
    isActive: boolean;
  };
  linkedGuruId?: string | null;
  actorUserId: string;
  before: {
    name: string;
    email: string;
    roleLabel: string;
    isActive: boolean;
  };
}): Promise<PanitiaUserRecord> {
  return prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id: params.id },
      data: {
        name: params.data.name,
        email: params.data.email,
        ...(params.data.rolePanitiaId !== undefined
          ? { rolePanitiaId: params.data.rolePanitiaId }
          : {}),
        ...(params.data.passwordHash
          ? { passwordHash: params.data.passwordHash }
          : {}),
        isActive: params.data.isActive,
      },
      select: userSelect,
    });

    if (params.linkedGuruId) {
      await tx.guru.update({
        where: { id: params.linkedGuruId },
        data: {
          namaLengkap: params.data.name,
          email: params.data.email,
        },
      });
    }

    await tx.auditLog.create({
      data: {
        userId: params.actorUserId,
        action: "UPDATE_USER_PANITIA",
        targetType: "USER",
        targetId: updated.id,
        details: {
          before: params.before,
          after: {
            name: updated.name,
            email: updated.email,
            roleLabel:
              updated.role === "SUPERADMIN"
                ? "Superadmin"
                : updated.rolePanitia?.nama ?? "Panitia",
            isActive: updated.isActive,
            passwordChanged: Boolean(params.data.passwordHash),
          },
        },
      },
    });

    return updated;
  });
}

export async function deletePanitiaUserWithAudit(params: {
  id: string;
  name: string;
  email: string;
  actorUserId: string;
}): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.user.delete({
      where: { id: params.id },
    });

    await tx.auditLog.create({
      data: {
        userId: params.actorUserId,
        action: "DELETE_USER_PANITIA",
        targetType: "USER",
        targetId: params.id,
        details: {
          name: params.name,
          email: params.email,
        },
      },
    });
  });
}

export async function findMadrasahSettingsRecord(): Promise<MadrasahSettingsRecord | null> {
  return prisma.pengaturanMadrasah.findUnique({
    where: { id: "DEFAULT" },
  });
}

export async function upsertMadrasahSettingsWithAudit(params: {
  data: {
    namaMadrasah: string;
    npsn: string;
    alamatMadrasah: string;
    noWaPanitia: string;
    jamLayanan: string;
    tahunAjaranAktif: string;
    namaKepalaMadrasah: string;
    nipKepalaMadrasah: string;
    namaKetuaPanitia: string;
    kopBaris1: string;
    kopBaris2: string;
    kopKontak: string;
    kopPosisiLogo: string;
    kopPerataanText: string;
    kopLogoKiriDataUrl: string | null;
    kopLogoKananDataUrl: string | null;
    namaMi01: string;
    npsnMi01: string;
    kepalaMi01: string;
    nipKepalaMi01: string;
    namaMi02: string;
    npsnMi02: string;
    kepalaMi02: string;
    nipKepalaMi02: string;
  };
  actorUserId: string;
}): Promise<MadrasahSettingsRecord> {
  return prisma.$transaction(async (tx) => {
    const saved = await tx.pengaturanMadrasah.upsert({
      where: { id: "DEFAULT" },
      update: params.data,
      create: {
        id: "DEFAULT",
        ...params.data,
      },
    });

    await tx.auditLog.create({
      data: {
        userId: params.actorUserId,
        action: "UPDATE_PENGATURAN_MADRASAH",
        targetType: "PENGATURAN_MADRASAH",
        targetId: "DEFAULT",
        details: {
          namaMadrasah: params.data.namaMadrasah,
          npsn: params.data.npsn,
          tahunAjaranAktif: params.data.tahunAjaranAktif,
          kopPosisiLogo: params.data.kopPosisiLogo,
          kopPerataanText: params.data.kopPerataanText,
          hasLogoKiri: Boolean(params.data.kopLogoKiriDataUrl),
          hasLogoKanan: Boolean(params.data.kopLogoKananDataUrl),
        },
      },
    });

    return saved;
  });
}
