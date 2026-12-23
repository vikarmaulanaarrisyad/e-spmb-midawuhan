import bcrypt from "bcryptjs";
import ExcelJS from "exceljs";
import type { Role } from "@/generated/prisma/client";
import {
  assignUserRoleForGuru,
  createGuruRecord,
  createGuruWithAudit,
  deleteGuruWithAudit,
  findActiveRoleOptions,
  findGuruByEmail,
  findGuruById,
  findGuruByIds,
  findGuruByNip,
  findRoleOptionById,
  findUserByEmailForLink,
  findUserConflictByEmail,
  insertGuruAuditLog,
  queryGuruTable,
  runGuruTransaction,
  updateGuruRecord,
  updateGuruWithAudit,
  type GuruRowRecord,
  type RoleOptionRecord,
} from "@/features/guru/repository";
import {
  guruFormSchema,
  type AssignGuruRoleInput,
  type GuruFormValues,
  type GuruTableQueryInput,
  type ImportGuruOptionsInput,
  type UpdateGuruValues,
} from "@/features/guru/schema";

export interface GuruListItem {
  id: string;
  nip: string | null;
  namaLengkap: string;
  email: string;
  noHpWa: string | null;
  jabatanSekolah: string | null;
  statusKepegawaian: string | null;
  isActive: boolean;
  createdAt: string;
  account: {
    userId: string;
    role: Role;
    isActive: boolean;
    rolePanitiaId: string | null;
    roleLabel: string;
  } | null;
}

export interface GuruTableResult {
  items: GuruListItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  roleOptions: RoleOptionRecord[];
}

export interface AssignGuruRoleResult {
  assignedCount: number;
  createdAccounts: number;
  updatedAccounts: number;
  roleNama: string;
}

export interface ImportGuruRowError {
  row: number;
  identifier: string;
  message: string;
}

export interface ImportGuruSummary {
  totalRows: number;
  insertedGuru: number;
  updatedGuru: number;
  createdAccounts: number;
  updatedAccounts: number;
  skippedRows: number;
  warningRows: number;
  errors: ImportGuruRowError[];
}

function normalizeOptionalString(val?: string | null): string | null {
  if (!val) {
    return null;
  }
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function serializeGuruItem(record: GuruRowRecord): GuruListItem {
  return {
    id: record.id,
    nip: record.nip,
    namaLengkap: record.namaLengkap,
    email: record.email,
    noHpWa: record.noHpWa,
    jabatanSekolah: record.jabatanSekolah,
    statusKepegawaian: record.statusKepegawaian,
    isActive: record.isActive,
    createdAt: record.createdAt.toISOString(),
    account: record.user
      ? {
          userId: record.user.id,
          role: record.user.role,
          isActive: record.user.isActive,
          rolePanitiaId: record.user.rolePanitiaId,
          roleLabel:
            record.user.role === "SUPERADMIN"
              ? "Superadmin"
              : record.user.rolePanitia
                ? record.user.rolePanitia.isActive
                  ? record.user.rolePanitia.nama
                  : `${record.user.rolePanitia.nama} (Nonaktif)`
                : "Panitia (Belum Ada Role)",
        }
      : null,
  };
}

export async function getGuruTableData(
  query: GuruTableQueryInput
): Promise<GuruTableResult> {
  const [{ items, totalCount }, roleOptions] = await Promise.all([
    queryGuruTable(query),
    findActiveRoleOptions(),
  ]);

  return {
    items: items.map(serializeGuruItem),
    totalCount,
    page: query.page,
    pageSize: query.pageSize,
    roleOptions,
  };
}

export async function createGuru(
  input: GuruFormValues,
  actorUserId: string
): Promise<GuruListItem> {
  const normalizedEmail = input.email.toLowerCase().trim();
  const existingEmail = await findGuruByEmail(normalizedEmail);
  if (existingEmail) {
    throw new Error(`Email "${normalizedEmail}" sudah terdaftar di Master Guru.`);
  }

  const normalizedNip = normalizeOptionalString(input.nip);
  if (normalizedNip) {
    const existingNip = await findGuruByNip(normalizedNip);
    if (existingNip) {
      throw new Error(`NIP/NUPTK "${normalizedNip}" sudah terdaftar.`);
    }
  }

  const created = await createGuruWithAudit({
    data: {
      nip: normalizedNip,
      namaLengkap: input.namaLengkap.trim(),
      email: normalizedEmail,
      noHpWa: normalizeOptionalString(input.noHpWa),
      jabatanSekolah: normalizeOptionalString(input.jabatanSekolah),
      statusKepegawaian: normalizeOptionalString(input.statusKepegawaian),
      isActive: input.isActive,
    },
    actorUserId,
  });

  return serializeGuruItem(created);
}

export async function updateGuru(
  input: UpdateGuruValues,
  actorUserId: string,
  actorRole: Role = "SUPERADMIN"
): Promise<GuruListItem> {
  const existing = await findGuruById(input.id);
  if (!existing) {
    throw new Error("Data guru tidak ditemukan.");
  }

  if (existing.user?.role === "SUPERADMIN" && actorRole !== "SUPERADMIN") {
    throw new Error(
      "Akses ditolak. Hanya SUPERADMIN yang dapat mengubah data guru yang terhubung ke akun SUPERADMIN."
    );
  }

  if (existing.user?.id === actorUserId && !input.isActive) {
    throw new Error("Anda tidak dapat menonaktifkan akun Anda sendiri.");
  }

  const normalizedEmail = input.email.toLowerCase().trim();
  if (normalizedEmail !== existing.email) {
    const conflictEmail = await findGuruByEmail(normalizedEmail);
    if (conflictEmail && conflictEmail.id !== existing.id) {
      throw new Error(`Email "${normalizedEmail}" sudah digunakan guru lain.`);
    }

    if (existing.user) {
      const userConflict = await findUserConflictByEmail(
        normalizedEmail,
        existing.user.id
      );
      if (userConflict) {
        throw new Error(
          `Email "${normalizedEmail}" sudah digunakan oleh akun login lain.`
        );
      }
    }
  }

  const normalizedNip = normalizeOptionalString(input.nip);
  if (normalizedNip && normalizedNip !== existing.nip) {
    const conflictNip = await findGuruByNip(normalizedNip);
    if (conflictNip && conflictNip.id !== existing.id) {
      throw new Error(`NIP/NUPTK "${normalizedNip}" sudah digunakan guru lain.`);
    }
  }

  const updated = await updateGuruWithAudit({
    id: existing.id,
    data: {
      nip: normalizedNip,
      namaLengkap: input.namaLengkap.trim(),
      email: normalizedEmail,
      noHpWa: normalizeOptionalString(input.noHpWa),
      jabatanSekolah: normalizeOptionalString(input.jabatanSekolah),
      statusKepegawaian: normalizeOptionalString(input.statusKepegawaian),
      isActive: input.isActive,
    },
    syncLinkedUser: existing.user
      ? {
          userId: existing.user.id,
          isSuperadmin: existing.user.role === "SUPERADMIN",
        }
      : undefined,
    before: {
      namaLengkap: existing.namaLengkap,
      email: existing.email,
      isActive: existing.isActive,
    },
    actorUserId,
  });

  return serializeGuruItem(updated);
}

export async function deleteGuru(
  id: string,
  actorUserId: string,
  actorRole: Role = "SUPERADMIN"
): Promise<void> {
  const existing = await findGuruById(id);
  if (!existing) {
    throw new Error("Data guru tidak ditemukan.");
  }

  if (existing.user?.id === actorUserId) {
    throw new Error(
      "Anda tidak dapat menghapus atau menonaktifkan akun Anda sendiri."
    );
  }

  if (existing.user?.role === "SUPERADMIN" && actorRole !== "SUPERADMIN") {
    throw new Error(
      "Akses ditolak. Hanya SUPERADMIN yang dapat menghapus data guru yang terhubung ke akun SUPERADMIN."
    );
  }

  await deleteGuruWithAudit({
    id: existing.id,
    namaLengkap: existing.namaLengkap,
    email: existing.email,
    linkedNonSuperadminUserId:
      existing.user && existing.user.role !== "SUPERADMIN"
        ? existing.user.id
        : null,
    actorUserId,
  });
}

function hasAllTargetPermissions(
  actorRole: Role,
  actorPermissions: readonly string[],
  targetPermissions: readonly string[]
): boolean {
  if (actorRole === "SUPERADMIN") {
    return true;
  }
  const allowed = new Set(actorPermissions);
  return targetPermissions.every((perm) => allowed.has(perm));
}

export async function assignGuruRoleAccounts(
  input: AssignGuruRoleInput,
  actorUserId: string,
  actorRole: Role = "SUPERADMIN",
  actorPermissions: readonly string[] = []
): Promise<AssignGuruRoleResult> {
  const targetRole = await findRoleOptionById(input.rolePanitiaId);
  if (!targetRole || !targetRole.isActive) {
    throw new Error("Role panitia tidak ditemukan atau sedang nonaktif.");
  }

  if (
    !hasAllTargetPermissions(
      actorRole,
      actorPermissions,
      targetRole.permissions
    )
  ) {
    throw new Error(
      "Akses ditolak. Anda tidak dapat menugaskan role yang memiliki hak akses di atas hak akses Anda sendiri."
    );
  }

  const gurus = await findGuruByIds(input.guruIds);
  if (gurus.length === 0) {
    throw new Error("Guru yang dipilih tidak ditemukan.");
  }

  const inactiveGuru = gurus.find((g) => !g.isActive);
  if (inactiveGuru) {
    throw new Error(
      `Guru "${inactiveGuru.namaLengkap}" berstatus nonaktif. Aktifkan guru terlebih dahulu sebelum dijadikan panitia.`
    );
  }

  const eligibleGurus = gurus.filter(
    (g) => g.user?.role !== "SUPERADMIN" && g.user?.id !== actorUserId
  );
  if (eligibleGurus.length === 0) {
    throw new Error(
      "Akun SUPERADMIN atau akun Anda sendiri tidak dapat diubah melalui penugasan massal."
    );
  }

  const resolvedTargets: Array<{
    guru: GuruRowRecord;
    existingUserId: string | undefined;
  }> = [];

  let needsPasswordForNewAccount = false;
  for (const guru of eligibleGurus) {
    const existingEmailUser = guru.user
      ? guru.user
      : await findUserByEmailForLink(guru.email);

    if (existingEmailUser?.role === "SUPERADMIN") {
      continue;
    }

    if (
      !guru.user &&
      existingEmailUser &&
      "guru" in existingEmailUser &&
      existingEmailUser.guru &&
      existingEmailUser.guru.id !== guru.id
    ) {
      throw new Error(
        `Email "${guru.email}" sudah terhubung ke data guru lain.`
      );
    }

    if (!existingEmailUser) {
      needsPasswordForNewAccount = true;
    }

    resolvedTargets.push({
      guru,
      existingUserId: existingEmailUser?.id,
    });
  }

  if (resolvedTargets.length === 0) {
    throw new Error("Tidak ada guru yang memenuhi syarat penugasan role.");
  }

  if (
    needsPasswordForNewAccount &&
    (!input.defaultPassword || input.defaultPassword.trim().length < 8)
  ) {
    throw new Error(
      "Password awal minimal 8 karakter wajib diisi untuk guru yang belum memiliki akun login."
    );
  }

  const passwordHash =
    input.defaultPassword && input.defaultPassword.trim().length >= 8
      ? await bcrypt.hash(input.defaultPassword.trim(), 12)
      : undefined;

  let createdAccounts = 0;
  let updatedAccounts = 0;
  const affectedEmails: string[] = [];

  await runGuruTransaction(async (tx) => {
    for (const target of resolvedTargets) {
      const result = await assignUserRoleForGuru(
        {
          guruId: target.guru.id,
          userId: target.existingUserId,
          name: target.guru.namaLengkap,
          email: target.guru.email,
          passwordHash,
          rolePanitiaId: targetRole.id,
          reactivateExisting: true,
        },
        tx
      );

      affectedEmails.push(target.guru.email);
      if (result === "CREATED") {
        createdAccounts += 1;
      } else {
        updatedAccounts += 1;
      }
    }

    await insertGuruAuditLog(
      {
        userId: actorUserId,
        action: "ASSIGN_GURU_ROLE",
        targetId:
          resolvedTargets.length === 1
            ? resolvedTargets[0].guru.id
            : targetRole.id,
        details: {
          roleNama: targetRole.nama,
          guruCount: affectedEmails.length,
          createdAccounts,
          updatedAccounts,
          affectedEmails: affectedEmails.slice(0, 50),
        },
      },
      tx
    );
  });

  return {
    assignedCount: createdAccounts + updatedAccounts,
    createdAccounts,
    updatedAccounts,
    roleNama: targetRole.nama,
  };
}

function getCellText(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) {
    return "";
  }
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return String(value).trim();
  }
  if (typeof value === "object") {
    if ("error" in value) {
      return "";
    }
    if ("richText" in value && Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text).join("").trim();
    }
    if ("text" in value) {
      if (typeof value.text === "string") {
        return value.text.trim();
      }
      if (
        value.text &&
        typeof value.text === "object" &&
        "richText" in value.text &&
        Array.isArray((value.text as { richText?: Array<{ text: string }> }).richText)
      ) {
        return (value.text as { richText: Array<{ text: string }> }).richText
          .map((part) => part.text)
          .join("")
          .trim();
      }
    }
    if ("result" in value && value.result !== undefined && value.result !== null) {
      if (typeof value.result === "object" && "error" in value.result) {
        return "";
      }
      return String(value.result).trim();
    }
  }
  return "";
}

/**
 * Menghasilkan buffer file Excel template untuk import Master Data Guru (.xlsx).
 */
export async function generateGuruTemplateWorkbookBuffer(): Promise<{
  buffer: Buffer;
  filename: string;
}> {
  const roles = await findActiveRoleOptions();
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "SPMB MI Bustanul Huda Dawuhan";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Data Guru", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  sheet.columns = [
    { header: "Nama Lengkap *", key: "namaLengkap", width: 32 },
    { header: "Email *", key: "email", width: 34 },
    { header: "NIP / NUPTK / PegID", key: "nip", width: 24 },
    { header: "No. HP / WhatsApp", key: "noHpWa", width: 20 },
    { header: "Jabatan di Madrasah", key: "jabatanSekolah", width: 24 },
    { header: "Status Kepegawaian", key: "statusKepegawaian", width: 20 },
    { header: "Role Panitia (Opsional)", key: "rolePanitia", width: 24 },
  ];

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF059669" },
  };
  headerRow.alignment = { vertical: "middle", horizontal: "left" };
  headerRow.height = 28;

  // Format kolom NIP & HP sebagai teks agar angka nol di depan tidak hilang dan NIP 18 digit tidak terpotong
  sheet.getColumn(3).numFmt = "@";
  sheet.getColumn(4).numFmt = "@";

  const guideSheet = workbook.addWorksheet("Panduan & Daftar Role");
  guideSheet.columns = [
    { header: "Aturan Pengisian", key: "aturan", width: 58 },
    { header: "Daftar Role Panitia Aktif", key: "roleNama", width: 28 },
    { header: "Kode Role", key: "roleKode", width: 20 },
  ];

  const guideHeader = guideSheet.getRow(1);
  guideHeader.font = { bold: true, color: { argb: "FFFFFFFF" } };
  guideHeader.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF0F172A" },
  };
  guideHeader.height = 24;

  const instructions = [
    "1. Isi data guru mulai dari baris ke-2 pada sheet 'Data Guru'.",
    "2. Kolom bertanda (*) wajib diisi (Nama Lengkap dan Email unik).",
    "3. Format NIP & No. HP disarankan teks (awali tanda petik ' jika perlu agar nol/digit panjang tidak berubah).",
    "4. Kolom 'Role Panitia (Opsional)' diisi sesuai daftar role aktif di sebelah kanan.",
    "5. Contoh baris 1: Ahmad Mudzakir, S.Pd.I | mudzakir@mibustanulhuda.sch.id | 198504122010011012 | 081234567890 | Guru Kelas | GTY | Panitia 1",
    "6. Contoh baris 2: Siti Khadijah, S.Pd | khadijah@mibustanulhuda.sch.id | (kosong) | 085712349999 | Staf TU | GTT | (kosong)",
  ];

  const maxRows = Math.max(instructions.length, roles.length);
  for (let i = 0; i < maxRows; i++) {
    guideSheet.addRow({
      aturan: instructions[i] ?? "",
      roleNama: roles[i]?.nama ?? "",
      roleKode: roles[i]?.kode ?? "",
    });
  }

  const rawBuffer = await workbook.xlsx.writeBuffer();
  return {
    buffer: Buffer.from(rawBuffer),
    filename: "Template_Master_Guru_SPMB.xlsx",
  };
}

/**
 * Mengimpor data Master Guru dari file Excel (.xlsx) berbasis template resmi.
 */
export async function importGuruFromExcelBuffer(
  buffer: Buffer,
  options: ImportGuruOptionsInput,
  actorUserId: string,
  actorRole: Role = "SUPERADMIN",
  actorPermissions: readonly string[] = []
): Promise<ImportGuruSummary> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(
    buffer as unknown as Parameters<ExcelJS.Workbook["xlsx"]["load"]>[0]
  );

  const sheet = workbook.getWorksheet("Data Guru") ?? workbook.worksheets[0];

  if (!sheet) {
    throw new Error("File Excel tidak memiliki sheet yang dapat dibaca.");
  }

  const headerCol1 = getCellText(sheet.getRow(1).getCell(1).value).toLowerCase();
  const headerCol2 = getCellText(sheet.getRow(1).getCell(2).value).toLowerCase();
  if (!headerCol1.includes("nama") || !headerCol2.includes("email")) {
    throw new Error(
      "Format header Excel tidak sesuai Template Master Guru (kolom A harus Nama Lengkap dan kolom B harus Email). Silakan unduh ulang template resmi."
    );
  }

  const activeRoles = await findActiveRoleOptions();
  const roleLookup = new Map<string, RoleOptionRecord>();
  for (const roleItem of activeRoles) {
    roleLookup.set(roleItem.nama.toLowerCase(), roleItem);
    roleLookup.set(roleItem.kode.toLowerCase(), roleItem);
  }

  const passwordHash =
    options.autoCreateAccount &&
    options.defaultPassword &&
    options.defaultPassword.trim().length >= 8
      ? await bcrypt.hash(options.defaultPassword.trim(), 12)
      : undefined;

  const summary: ImportGuruSummary = {
    totalRows: 0,
    insertedGuru: 0,
    updatedGuru: 0,
    createdAccounts: 0,
    updatedAccounts: 0,
    skippedRows: 0,
    warningRows: 0,
    errors: [],
  };

  const importedEmails: string[] = [];
  const rowCount = sheet.rowCount;
  for (let rowIndex = 2; rowIndex <= rowCount; rowIndex++) {
    const row = sheet.getRow(rowIndex);
    const namaLengkap = getCellText(row.getCell(1).value);
    const emailRaw = getCellText(row.getCell(2).value);
    const nip = getCellText(row.getCell(3).value);
    const noHpWa = getCellText(row.getCell(4).value);
    const jabatanSekolah = getCellText(row.getCell(5).value);
    const statusKepegawaian = getCellText(row.getCell(6).value);
    const rolePanitiaInput = getCellText(row.getCell(7).value);

    if (
      !namaLengkap &&
      !emailRaw &&
      !nip &&
      !noHpWa &&
      !jabatanSekolah &&
      !statusKepegawaian &&
      !rolePanitiaInput
    ) {
      continue;
    }

    summary.totalRows += 1;

    const parsed = guruFormSchema.safeParse({
      namaLengkap,
      email: emailRaw,
      nip,
      noHpWa,
      jabatanSekolah,
      statusKepegawaian,
      isActive: true,
    });

    if (!parsed.success) {
      summary.skippedRows += 1;
      summary.errors.push({
        row: rowIndex,
        identifier: emailRaw || namaLengkap || `Baris ${rowIndex}`,
        message: parsed.error.issues[0]?.message ?? "Format data tidak valid.",
      });
      continue;
    }

    const validData = parsed.data;
    const normalizedNip = normalizeOptionalString(validData.nip);

    try {
      const existingByEmail = await findGuruByEmail(validData.email);
      if (normalizedNip) {
        const existingByNip = await findGuruByNip(normalizedNip);
        if (
          existingByNip &&
          (!existingByEmail || existingByNip.id !== existingByEmail.id)
        ) {
          summary.skippedRows += 1;
          summary.errors.push({
            row: rowIndex,
            identifier: validData.email,
            message: `NIP/NUPTK "${normalizedNip}" sudah dimiliki guru lain.`,
          });
          continue;
        }
      }

      let savedGuru: GuruRowRecord;
      if (existingByEmail) {
        savedGuru = await updateGuruRecord(
          existingByEmail.id,
          {
            nip: normalizedNip ?? existingByEmail.nip,
            namaLengkap: validData.namaLengkap,
            email: validData.email,
            noHpWa:
              normalizeOptionalString(validData.noHpWa) ??
              existingByEmail.noHpWa,
            jabatanSekolah:
              normalizeOptionalString(validData.jabatanSekolah) ??
              existingByEmail.jabatanSekolah,
            statusKepegawaian:
              normalizeOptionalString(validData.statusKepegawaian) ??
              existingByEmail.statusKepegawaian,
            isActive: existingByEmail.isActive,
          },
          existingByEmail.user
            ? {
                userId: existingByEmail.user.id,
                isSuperadmin: existingByEmail.user.role === "SUPERADMIN",
              }
            : undefined
        );
        summary.updatedGuru += 1;
      } else {
        savedGuru = await createGuruRecord({
          nip: normalizedNip,
          namaLengkap: validData.namaLengkap,
          email: validData.email,
          noHpWa: normalizeOptionalString(validData.noHpWa),
          jabatanSekolah: normalizeOptionalString(validData.jabatanSekolah),
          statusKepegawaian: normalizeOptionalString(
            validData.statusKepegawaian
          ),
          isActive: true,
        });
        summary.insertedGuru += 1;
      }

      importedEmails.push(savedGuru.email);

      if (options.autoCreateAccount && rolePanitiaInput) {
        const matchedRole = roleLookup.get(rolePanitiaInput.toLowerCase());
        if (!matchedRole) {
          summary.warningRows += 1;
          summary.errors.push({
            row: rowIndex,
            identifier: validData.email,
            message: `Data guru tersimpan, tetapi role "${rolePanitiaInput}" tidak ditemukan.`,
          });
          continue;
        }

        if (
          !hasAllTargetPermissions(
            actorRole,
            actorPermissions,
            matchedRole.permissions
          )
        ) {
          summary.warningRows += 1;
          summary.errors.push({
            row: rowIndex,
            identifier: validData.email,
            message: `Data guru tersimpan, tetapi role "${matchedRole.nama}" memiliki hak akses melebihi akun Anda.`,
          });
          continue;
        }

        if (!savedGuru.isActive) {
          summary.warningRows += 1;
          summary.errors.push({
            row: rowIndex,
            identifier: validData.email,
            message:
              "Data guru tersimpan (status nonaktif), sehingga akun panitia tidak diaktifkan.",
          });
          continue;
        }

        const existingUser =
          savedGuru.user ?? (await findUserByEmailForLink(savedGuru.email));

        if (existingUser?.role === "SUPERADMIN") {
          continue;
        }

        if (
          existingUser &&
          "guru" in existingUser &&
          existingUser.guru &&
          existingUser.guru.id !== savedGuru.id
        ) {
          summary.warningRows += 1;
          summary.errors.push({
            row: rowIndex,
            identifier: validData.email,
            message:
              "Data guru tersimpan, tetapi akun email ini sudah tertaut ke guru lain.",
          });
          continue;
        }

        if (!existingUser && !passwordHash) {
          summary.warningRows += 1;
          summary.errors.push({
            row: rowIndex,
            identifier: validData.email,
            message:
              "Data guru tersimpan, tetapi Password Awal Default (min. 8 karakter) wajib diisi untuk membuat akun panitia baru.",
          });
          continue;
        }

        const accountOutcome = await assignUserRoleForGuru({
          guruId: savedGuru.id,
          userId: existingUser?.id,
          name: savedGuru.namaLengkap,
          email: savedGuru.email,
          passwordHash,
          rolePanitiaId: matchedRole.id,
          reactivateExisting: false,
        });

        if (accountOutcome === "CREATED") {
          summary.createdAccounts += 1;
        } else {
          summary.updatedAccounts += 1;
        }
      }
    } catch (error: unknown) {
      summary.skippedRows += 1;
      summary.errors.push({
        row: rowIndex,
        identifier: validData.email,
        message:
          error instanceof Error
            ? error.message
            : "Gagal menyimpan baris data guru.",
      });
    }
  }

  await insertGuruAuditLog({
    userId: actorUserId,
    action: "IMPORT_GURU_EXCEL",
    targetId: "MASTER_GURU_IMPORT",
    details: {
      totalRows: summary.totalRows,
      insertedGuru: summary.insertedGuru,
      updatedGuru: summary.updatedGuru,
      createdAccounts: summary.createdAccounts,
      updatedAccounts: summary.updatedAccounts,
      skippedRows: summary.skippedRows,
      warningRows: summary.warningRows,
      importedEmails: importedEmails.slice(0, 50),
    },
  });

  return summary;
}
