import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

/**
 * Skrip pembersihan data simulasi sebelum go-live produksi.
 * Menghapus pendaftar simulasi (driveFolderId diawali `SIMULASI_FOLDER_`) beserta dokumen terkait
 * dan AuditLog simulasi, tanpa menghapus RolePanitia, Master Guru, Akun User, atau PengaturanMadrasah.
 */
async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL belum diatur.");
  }

  const adapter = new PrismaPg({ connectionString: databaseUrl });
  const prisma = new PrismaClient({ adapter });

  try {
    const deletedPendaftars = await prisma.pendaftar.deleteMany({
      where: {
        driveFolderId: { startsWith: "SIMULASI_" },
      },
    });

    const deletedSimAudit = await prisma.auditLog.deleteMany({
      where: {
        targetId: { in: ["SIMULASI_100_MURID", "BATCH_SIMULASI_DITERIMA", "1A,1B"] },
      },
    });

    console.info("Pembersihan data simulasi selesai:", {
      deletedSimulationStudents: deletedPendaftars.count,
      deletedSimulationAuditLogs: deletedSimAudit.count,
      note: "Data Role, Guru, User, Gelombang, dan PengaturanMadrasah tetap dipertahankan.",
    });
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("Gagal membersihkan data simulasi:", error);
  process.exit(1);
});
