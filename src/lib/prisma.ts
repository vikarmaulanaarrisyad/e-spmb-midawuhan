import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "@/generated/prisma/client";
import { env } from "@/lib/env";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  prismaSchemaVersion: string | undefined;
};

const CURRENT_SCHEMA_VERSION = [
  "pool-v2",
  Object.keys(Prisma.UserScalarFieldEnum).join(","),
  Object.keys(Prisma.PendaftarScalarFieldEnum).join(","),
  Object.keys(Prisma.RolePanitiaScalarFieldEnum).join(","),
  Object.keys(Prisma.GuruScalarFieldEnum).join(","),
  Object.keys(Prisma.PengaturanMadrasahScalarFieldEnum).join(","),
  Object.keys(Prisma.TargetSosialisasiScalarFieldEnum).join(","),
  Object.keys(Prisma.TargetSosialisasiPetugasScalarFieldEnum).join(","),
].join("|");

/**
 * Membuat instance PrismaClient dengan driver adapter PostgreSQL (Prisma v7).
 */
function createPrismaClient(): PrismaClient {
  const adapter = new PrismaPg({
    connectionString: env.DATABASE_URL,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 15_000,
    keepAlive: true,
  });

  return new PrismaClient({
    adapter,
    transactionOptions: {
      maxWait: 15_000,
      timeout: 20_000,
    },
    log:
      env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"],
  });
}

function getPrismaClient(): PrismaClient {
  const cached = globalForPrisma.prisma;
  if (
    cached &&
    globalForPrisma.prismaSchemaVersion === CURRENT_SCHEMA_VERSION &&
    "rolePanitia" in cached &&
    "guru" in cached
  ) {
    return cached;
  }

  if (cached) {
    void cached.$disconnect().catch(() => {});
  }

  const client = createPrismaClient();
  globalForPrisma.prisma = client;
  globalForPrisma.prismaSchemaVersion = CURRENT_SCHEMA_VERSION;
  return client;
}

/**
 * Singleton PrismaClient bertipe lazy Proxy agar fase build Next.js (Collecting page data)
 * tidak memicu pembacaan `env.DATABASE_URL` sebelum query dijalankan di runtime.
 */
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    const client = getPrismaClient();
    const value = Reflect.get(client, prop, receiver);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
