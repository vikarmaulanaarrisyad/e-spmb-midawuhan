"use client";

import * as React from "react";
import Link from "next/link";
import type {
  PaginationState,
  SortingState,
  Updater,
} from "@tanstack/react-table";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  Building2,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ClipboardCheck,
  DoorOpen,
  FileSpreadsheet,
  Hash,
  Layers,
  Loader2,
  MessageCircle,
  MoreHorizontal,
  PackageCheck,
  Pencil,
  Printer,
  School,
  Shirt,
  Square,
  UserCheck,
} from "lucide-react";
import type { Role } from "@/generated/prisma/client";
import { hasAnyPermission, type PermissionKey } from "@/lib/permissions";
import {
  swalClose,
  swalError,
  swalLoading,
  swalSuccess,
  swalToast,
} from "@/lib/swal";
import {
  bulkProcessDiterimaAction,
  getDiterimaPrintListAction,
  getDiterimaTableAction,
  togglePerlengkapanItemAction,
  updateSingleDiterimaAction,
} from "@/features/diterima/actions";
import { BatchSkPrintDialog } from "@/features/diterima/components/batch-sk-print-dialog";
import { DaftarHadirPrintDialog } from "@/features/diterima/components/daftar-hadir-print-dialog";
import { PerlengkapanPrintDialog } from "@/features/diterima/components/perlengkapan-print-dialog";
import { RuangTesPengawasDialog } from "@/features/diterima/components/ruang-tes-pengawas-dialog";
import { RuangTesPrintDialog } from "@/features/diterima/components/ruang-tes-print-dialog";
import { SkDiterimaDialog } from "@/features/diterima/components/sk-diterima-dialog";
import type {
  BulkProcessDiterimaInput,
  DiterimaFilterQueryInput,
  LembagaFilterKey,
  LembagaTujuanInputValue,
  PerlengkapanFilterKey,
  PerlengkapanItemKey,
} from "@/features/diterima/schema";
import { cn } from "@/lib/utils";
import type {
  DiterimaItem,
  DiterimaTableResult,
} from "@/features/diterima/service";
import {
  DEFAULT_MADRASAH_SETTINGS,
  resolveUnitMadrasahInfo,
  type MadrasahSettingsData,
} from "@/features/pengaturan/schema";
import { StatCard } from "@/components/molecules/stat-card";
import {
  DataTable,
  createDataTableColumnHelper,
  type DataTableColumns,
} from "@/components/organisms/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

export type DiterimaManagementMode =
  | "DITERIMA"
  | "PERLENGKAPAN"
  | "RUANG_TES"
  | "PENEMPATAN";

export interface DiterimaManagementViewProps {
  initialData: DiterimaTableResult;
  userRole: Role;
  userPermissions?: readonly PermissionKey[];
  madrasahSettings?: MadrasahSettingsData;
  mode?: DiterimaManagementMode;
}

const columnHelper = createDataTableColumnHelper<DiterimaItem>();

const ALLOWED_SORTS = new Set([
  "nomorPendaftaran",
  "namaLengkap",
  "lembagaTujuan",
  "kelasPenempatan",
  "nisMadrasah",
  "ruangTesAkademik",
  "noPesertaTes",
  "createdAt",
]);

function resolveSortField(id?: string): DiterimaFilterQueryInput["sortBy"] {
  if (id && ALLOWED_SORTS.has(id)) {
    return id as DiterimaFilterQueryInput["sortBy"];
  }
  return "nomorPendaftaran";
}

function formatDateShort(iso: string | null): string {
  if (!iso) {
    return "-";
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function DiterimaManagementView({
  initialData,
  userRole,
  userPermissions = [],
  madrasahSettings,
  mode = "DITERIMA",
}: DiterimaManagementViewProps) {
  const isDiterimaMode = mode === "DITERIMA";
  const isPerlengkapanMode = mode === "PERLENGKAPAN";
  const isRuangTesMode = mode === "RUANG_TES";
  const isPenempatanMode = mode === "PENEMPATAN";
  const canManage = hasAnyPermission(userRole, userPermissions, [
    "VERIFIKASI_MANAGE",
  ]);
  const canExport = hasAnyPermission(userRole, userPermissions, [
    "EXPORT_EXCEL",
  ]);

  const [tableData, setTableData] =
    React.useState<DiterimaTableResult>(initialData);
  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: 10,
  });
  const [sorting, setSorting] = React.useState<SortingState>([
    { id: "nomorPendaftaran", desc: false },
  ]);
  const [searchInput, setSearchInput] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [gelombangFilter, setGelombangFilter] = React.useState("ALL");
  const [daftarUlangFilter, setDaftarUlangFilter] =
    React.useState<DiterimaFilterQueryInput["daftarUlangFilter"]>("ALL");
  const [perlengkapanFilter, setPerlengkapanFilter] =
    React.useState<PerlengkapanFilterKey>("ALL");
  const [lembagaFilter, setLembagaFilter] =
    React.useState<LembagaFilterKey>("ALL");
  const [kelasFilter, setKelasFilter] = React.useState("ALL");
  const [ruangTesFilter, setRuangTesFilter] = React.useState("ALL");
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(
    () => new Set()
  );

  const [isLoading, setIsLoading] = React.useState(false);
  const [isBatchBusy, setIsBatchBusy] = React.useState(false);
  const [quickRuangStudentId, setQuickRuangStudentId] = React.useState<
    string | null
  >(null);
  const [togglingKey, setTogglingKey] = React.useState<string | null>(null);
  const [feedbackError, setFeedbackError] = React.useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = React.useState<string | null>(
    null
  );

  // Dialog states
  const [editingStudent, setEditingStudent] =
    React.useState<DiterimaItem | null>(null);
  const [editDaftarUlang, setEditDaftarUlang] = React.useState(false);
  const [editLembagaTujuan, setEditLembagaTujuan] =
    React.useState<LembagaTujuanInputValue>("UNSET");
  const [editKelas, setEditKelas] = React.useState("");
  const [editNis, setEditNis] = React.useState("");
  const [editCatatan, setEditCatatan] = React.useState("");
  const [editDapatSeragam, setEditDapatSeragam] = React.useState(false);
  const [editDapatKerudung, setEditDapatKerudung] = React.useState(false);
  const [editDapatBahan, setEditDapatBahan] = React.useState(false);
  const [editUkuranSeragam, setEditUkuranSeragam] = React.useState("");
  const [editCatatanPerlengkapan, setEditCatatanPerlengkapan] =
    React.useState("");
  const [editRuangTes, setEditRuangTes] = React.useState("");
  const [editNoPesertaTes, setEditNoPesertaTes] = React.useState("");
  const [editJadwalTes, setEditJadwalTes] = React.useState("");
  const [editCatatanTes, setEditCatatanTes] = React.useState("");
  const [isSavingSingle, setIsSavingSingle] = React.useState(false);

  const [skStudent, setSkStudent] = React.useState<DiterimaItem | null>(null);
  const [batchSkOpen, setBatchSkOpen] = React.useState(false);
  const [daftarHadirOpen, setDaftarHadirOpen] = React.useState(false);
  const [perlengkapanPrintOpen, setPerlengkapanPrintOpen] = React.useState(false);
  const [ruangTesPrintOpen, setRuangTesPrintOpen] = React.useState(false);
  const [pengawasDialogOpen, setPengawasDialogOpen] = React.useState(false);
  const [pengawasInitialRoom, setPengawasInitialRoom] = React.useState<
    string | null
  >(null);
  const [fullPrintStudents, setFullPrintStudents] = React.useState<
    DiterimaItem[] | null
  >(null);
  const [isLoadingPrint, setIsLoadingPrint] = React.useState(false);
  const [classDialogMode, setClassDialogMode] = React.useState<
    "ASSIGN" | "DISTRIBUTE" | "NIS" | "ASSIGN_RUANG" | "DISTRIBUTE_RUANG" | null
  >(null);
  const [batchClassInput, setBatchClassInput] = React.useState("1A");
  const [batchDistributeInput, setBatchDistributeInput] =
    React.useState("1A, 1B");
  const [batchNisPrefix, setBatchNisPrefix] = React.useState("2627");
  const [batchRuangInput, setBatchRuangInput] = React.useState("Ruang 01");
  const [batchRuangScope, setBatchRuangScope] = React.useState<
    "SELECTED" | "UNASSIGNED_RUANG" | "ALL_DITERIMA"
  >("UNASSIGNED_RUANG");
  const [batchDistributionMode, setBatchDistributionMode] = React.useState<
    "BY_CAPACITY" | "BY_LIST"
  >("BY_CAPACITY");
  const [batchMaxPerRoom, setBatchMaxPerRoom] = React.useState(20);
  const [batchRoomPrefix, setBatchRoomPrefix] = React.useState("Ruang");
  const [batchRuangListInput, setBatchRuangListInput] = React.useState(
    "Ruang 01, Ruang 02"
  );
  const [batchJadwalTesInput, setBatchJadwalTesInput] = React.useState(
    "Sabtu, 18 Juli 2026 • 08.00 – 09.30 WIB"
  );
  const [batchNoPesertaPrefix, setBatchNoPesertaPrefix] =
    React.useState("TA-");

  const isFirstRender = React.useRef(true);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPagination((prev) =>
        prev.pageIndex === 0 ? prev : { ...prev, pageIndex: 0 }
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchTableData = React.useCallback(
    async (options?: { preserveSelection?: boolean }) => {
      setIsLoading(true);
      setFeedbackError(null);
      const activeSort = sorting[0];
      try {
        const res = await getDiterimaTableAction({
          page: pagination.pageIndex + 1,
          pageSize: pagination.pageSize,
          search: debouncedSearch,
          gelombangId: gelombangFilter,
          daftarUlangFilter,
          perlengkapanFilter,
          lembagaFilter,
          kelasFilter,
          ruangTesFilter,
          sortBy: resolveSortField(activeSort?.id),
          sortOrder: activeSort?.desc ? "desc" : "asc",
        });

        if (!res.success || !res.data) {
          setFeedbackError(res.error ?? "Gagal memuat daftar murid diterima.");
          return;
        }

        setTableData(res.data);
        if (!options?.preserveSelection) {
          setSelectedIds(new Set());
        }
      } finally {
        setIsLoading(false);
      }
    },
    [
    pagination,
    sorting,
    debouncedSearch,
    gelombangFilter,
    daftarUlangFilter,
    perlengkapanFilter,
    lembagaFilter,
    kelasFilter,
    ruangTesFilter,
  ]);

  React.useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    void fetchTableData();
  }, [fetchTableData]);

  const openEditDialog = React.useCallback((student: DiterimaItem) => {
    setEditingStudent(student);
    setEditDaftarUlang(student.isDaftarUlang);
    setEditLembagaTujuan(student.lembagaTujuan ?? "UNSET");
    setEditKelas(student.kelasPenempatan ?? "");
    setEditNis(student.nisMadrasah ?? "");
    setEditCatatan(student.catatanDaftarUlang ?? "");
    setEditDapatSeragam(student.dapatSeragamSekolah);
    setEditDapatKerudung(student.dapatKerudung);
    setEditDapatBahan(student.dapatBahanSeragam);
    setEditUkuranSeragam(student.ukuranSeragam ?? "");
    setEditCatatanPerlengkapan(student.catatanPerlengkapan ?? "");
    setEditRuangTes(student.ruangTesAkademik ?? "");
    setEditNoPesertaTes(student.noPesertaTes ?? "");
    setEditJadwalTes(student.jadwalTesAkademik ?? "");
    setEditCatatanTes(student.catatanTesAkademik ?? "");
  }, []);

  const handleTogglePerlengkapan = React.useCallback(
    async (
      student: DiterimaItem,
      item: PerlengkapanItemKey,
      nextValue: boolean
    ) => {
      if (!canManage) {
        return;
      }
      const key = `${student.id}:${item}`;
      setTogglingKey(key);
      try {
        const res = await togglePerlengkapanItemAction({
          pendaftarId: student.id,
          item,
          value: nextValue,
        });
        if (!res.success || !res.data) {
          swalToast("error", res.error ?? "Gagal memperbarui ceklis perlengkapan.");
          return;
        }

        const itemLabel =
          item === "SERAGAM"
            ? "Seragam Sekolah"
            : item === "KERUDUNG"
              ? "Kerudung"
              : "Bahan Seragam";
        swalToast(
          "success",
          `${itemLabel} (${student.namaLengkap}): ${
            nextValue ? "Sudah Dapat" : "Belum Dapat"
          }`
        );
        await fetchTableData({ preserveSelection: true });
      } finally {
        setTogglingKey(null);
      }
    },
    [canManage, fetchTableData]
  );

  const handleSaveSingle = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingStudent) {
      return;
    }
    const target = editingStudent;
    setIsSavingSingle(true);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    setEditingStudent(null);
    swalLoading(
      "Menyimpan Data Registrasi...",
      `Memperbarui daftar ulang, penempatan, dan ceklis perlengkapan ${target.namaLengkap}.`
    );
    try {
      const updateSection =
        mode === "DITERIMA"
          ? "DAFTAR_ULANG"
          : mode === "PERLENGKAPAN"
            ? "PERLENGKAPAN"
            : mode === "RUANG_TES"
              ? "RUANG_TES"
              : "PENEMPATAN";
      const res = await updateSingleDiterimaAction({
        pendaftarId: target.id,
        updateSection,
        isDaftarUlang: editDaftarUlang,
        lembagaTujuan: editLembagaTujuan,
        kelasPenempatan: editKelas,
        nisMadrasah: editNis,
        catatanDaftarUlang: editCatatan,
        dapatSeragamSekolah: editDapatSeragam,
        dapatKerudung: editDapatKerudung,
        dapatBahanSeragam: editDapatBahan,
        ukuranSeragam: editUkuranSeragam,
        catatanPerlengkapan: editCatatanPerlengkapan,
        ruangTesAkademik: editRuangTes,
        noPesertaTes: editNoPesertaTes,
        jadwalTesAkademik: editJadwalTes,
        catatanTesAkademik: editCatatanTes,
      });
      swalClose();

      if (!res.success || !res.data) {
        const msg = res.error ?? "Gagal menyimpan data daftar ulang.";
        setFeedbackError(msg);
        await swalError("Gagal Menyimpan", msg);
        return;
      }

      const msg = `Data pasca-diterima ${res.data.namaLengkap} (${res.data.nomorPendaftaran}) berhasil diperbarui.`;
      setFeedbackSuccess(msg);
      await fetchTableData();
      await swalSuccess("Berhasil Disimpan!", msg);
    } finally {
      setIsSavingSingle(false);
    }
  };

  const handleQuickAssignRuang = React.useCallback(
    async (student: DiterimaItem, nextRuang: string) => {
      if (!canManage) {
        return;
      }
      setQuickRuangStudentId(student.id);
      setFeedbackError(null);
      try {
        const res = await updateSingleDiterimaAction({
          pendaftarId: student.id,
          updateSection: "RUANG_TES",
          isDaftarUlang: student.isDaftarUlang,
          lembagaTujuan: student.lembagaTujuan ?? "UNSET",
          kelasPenempatan: student.kelasPenempatan ?? "",
          nisMadrasah: student.nisMadrasah ?? "",
          catatanDaftarUlang: student.catatanDaftarUlang ?? "",
          dapatSeragamSekolah: student.dapatSeragamSekolah,
          dapatKerudung: student.dapatKerudung,
          dapatBahanSeragam: student.dapatBahanSeragam,
          ukuranSeragam: student.ukuranSeragam ?? "",
          catatanPerlengkapan: student.catatanPerlengkapan ?? "",
          ruangTesAkademik: nextRuang,
          noPesertaTes: nextRuang.trim() ? (student.noPesertaTes ?? "") : "",
          jadwalTesAkademik: nextRuang.trim()
            ? student.jadwalTesAkademik || batchJadwalTesInput
            : "",
          catatanTesAkademik: student.catatanTesAkademik ?? "",
        });

        if (!res.success || !res.data) {
          swalToast(
            "error",
            res.error ?? "Gagal memperbarui ruang tes akademik."
          );
          return;
        }

        swalToast(
          "success",
          nextRuang.trim()
            ? `${res.data.namaLengkap} → ${nextRuang} (${res.data.noPesertaTes ?? "-"})`
            : `Penempatan ruang ${res.data.namaLengkap} dikosongkan`
        );
        await fetchTableData({ preserveSelection: true });
      } finally {
        setQuickRuangStudentId(null);
      }
    },
    [batchJadwalTesInput, canManage, fetchTableData]
  );

  const handleRunBatch = async (
    action: BulkProcessDiterimaInput["action"],
    overrideScope?: "SELECTED" | "UNASSIGNED_RUANG" | "ALL_DITERIMA"
  ) => {
    const isRuangAutoAction = action === "AUTO_DISTRIBUTE_RUANG_TES";
    const resolvedScope: "SELECTED" | "UNASSIGNED_RUANG" | "ALL_DITERIMA" =
      overrideScope ??
      (isRuangAutoAction ? batchRuangScope : "SELECTED");

    const ids = Array.from(selectedIds);
    if (resolvedScope === "SELECTED" && ids.length === 0) {
      await swalError(
        "Belum Ada Murid Dipilih",
        "Centang minimal 1 murid terlebih dahulu atau pilih cakupan Otomatis."
      );
      return;
    }

    if (action === "ASSIGN_KELAS" && !batchClassInput.trim()) {
      await swalError("Nama Kelas Kosong", "Masukkan nama kelas tujuan (mis. 1A).");
      return;
    }
    if (action === "ASSIGN_RUANG_TES" && !batchRuangInput.trim()) {
      await swalError("Nama Ruang Kosong", "Masukkan nama ruang tes (mis. Ruang 01).");
      return;
    }
    if (
      action === "AUTO_DISTRIBUTE_RUANG_TES" &&
      batchDistributionMode === "BY_LIST" &&
      batchRuangListInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean).length === 0
    ) {
      await swalError(
        "Daftar Ruang Kosong",
        "Masukkan minimal 1 nama ruang tes dipisah koma (mis. Ruang 01, Ruang 02)."
      );
      return;
    }

    setIsBatchBusy(true);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    setClassDialogMode(null);
    swalLoading(
      "Memproses Murid Diterima...",
      resolvedScope === "SELECTED"
        ? `Menerapkan pembaruan untuk ${ids.length} murid terpilih.`
        : "Membagi dan memperbarui penempatan seluruh murid sesuai cakupan..."
    );
    try {
      const res = await bulkProcessDiterimaAction({
        pendaftarIds: resolvedScope === "SELECTED" ? ids : [],
        targetScope: resolvedScope,
        gelombangId: gelombangFilter !== "ALL" ? gelombangFilter : undefined,
        action,
        kelasPenempatan: batchClassInput,
        kelasListRaw: batchDistributeInput,
        nisPrefix: batchNisPrefix,
        ruangTesAkademik: batchRuangInput,
        ruangListRaw: batchRuangListInput,
        distributionMode: batchDistributionMode,
        maxPerRoom: batchMaxPerRoom,
        roomPrefix: batchRoomPrefix,
        jadwalTesAkademik: batchJadwalTesInput,
        noPesertaPrefix: batchNoPesertaPrefix,
      });
      swalClose();
      if (!res.success || !res.data) {
        const msg = res.error ?? "Gagal memproses aksi massal murid diterima.";
        setFeedbackError(msg);
        await swalError("Proses Massal Gagal", msg);
        return;
      }

      setFeedbackSuccess(res.data.message);
      await fetchTableData();
      await swalSuccess("Proses Selesai!", res.data.message);
    } finally {
      setIsBatchBusy(false);
    }
  };

  const handlePaginationChange = (updater: Updater<PaginationState>) => {
    setPagination((prev) =>
      typeof updater === "function" ? updater(prev) : updater
    );
  };

  const handleSortingChange = (updater: Updater<SortingState>) => {
    setSorting((prev) =>
      typeof updater === "function" ? updater(prev) : updater
    );
    setPagination((prev) => ({ ...prev, pageIndex: 0 }));
  };

  const exportParams = new URLSearchParams();
  if (gelombangFilter !== "ALL") {
    exportParams.set("gelombangId", gelombangFilter);
  }
  if (kelasFilter !== "ALL") {
    exportParams.set("kelas", kelasFilter);
  }
  if (lembagaFilter !== "ALL") {
    exportParams.set("lembaga", lembagaFilter);
  }
  const exportQueryStr = exportParams.toString();
  const exportUrl = exportQueryStr
    ? `/api/export/excel?${exportQueryStr}`
    : "/api/export/excel";

  const unitSettings = madrasahSettings ?? DEFAULT_MADRASAH_SETTINGS;

  const selectedStudents = React.useMemo(
    () => tableData.items.filter((item) => selectedIds.has(item.id)),
    [tableData.items, selectedIds]
  );

  const printableStudents =
    selectedStudents.length > 0
      ? selectedStudents
      : fullPrintStudents ?? tableData.items;

  const openAutoDistributeRuangModal = React.useCallback(() => {
    if (selectedIds.size > 0) {
      setBatchRuangScope("SELECTED");
    } else if (tableData.summary.belumRuangTes > 0) {
      setBatchRuangScope("UNASSIGNED_RUANG");
    } else {
      setBatchRuangScope("ALL_DITERIMA");
    }
    setClassDialogMode("DISTRIBUTE_RUANG");
  }, [selectedIds.size, tableData.summary.belumRuangTes]);

  const handleOpenFullPrint = React.useCallback(
    async (target: "RUANG_TES" | "DAFTAR_HADIR" | "PERLENGKAPAN") => {
      if (selectedStudents.length > 0) {
        setFullPrintStudents(null);
        if (target === "RUANG_TES") setRuangTesPrintOpen(true);
        if (target === "DAFTAR_HADIR") setDaftarHadirOpen(true);
        if (target === "PERLENGKAPAN") setPerlengkapanPrintOpen(true);
        return;
      }

      if (tableData.totalCount <= tableData.items.length) {
        setFullPrintStudents(tableData.items);
        if (target === "RUANG_TES") setRuangTesPrintOpen(true);
        if (target === "DAFTAR_HADIR") setDaftarHadirOpen(true);
        if (target === "PERLENGKAPAN") setPerlengkapanPrintOpen(true);
        return;
      }

      setIsLoadingPrint(true);
      try {
        const res = await getDiterimaPrintListAction(
          {
            search: debouncedSearch,
            gelombangId: gelombangFilter,
            daftarUlangFilter,
            perlengkapanFilter,
            lembagaFilter,
            kelasFilter,
            ruangTesFilter,
          },
          target === "RUANG_TES"
        );
        if (!res.success || !res.data) {
          swalToast("error", res.error ?? "Gagal memuat data cetak lengkap.");
          return;
        }
        setFullPrintStudents(res.data);
        if (target === "RUANG_TES") setRuangTesPrintOpen(true);
        if (target === "DAFTAR_HADIR") setDaftarHadirOpen(true);
        if (target === "PERLENGKAPAN") setPerlengkapanPrintOpen(true);
      } finally {
        setIsLoadingPrint(false);
      }
    },
    [
      daftarUlangFilter,
      debouncedSearch,
      gelombangFilter,
      kelasFilter,
      lembagaFilter,
      perlengkapanFilter,
      ruangTesFilter,
      selectedStudents.length,
      tableData.items,
      tableData.totalCount,
    ]
  );

  const quickRoomSuggestions = React.useMemo(() => {
    const existing = tableData.summary.ruangBreakdown.map((r) => r.nama);
    const presets = ["Ruang 01", "Ruang 02", "Ruang 03", "Ruang 04"];
    return Array.from(new Set([...existing, ...presets]));
  }, [tableData.summary.ruangBreakdown]);
  const activeKelasLabel =
    kelasFilter === "ALL"
      ? "Semua Kelas"
      : kelasFilter === "UNASSIGNED"
        ? "Belum Dapat Kelas"
        : `Kelas ${kelasFilter}`;

  const activeRuangTesLabel =
    ruangTesFilter === "ALL"
      ? "Semua Ruang Tes"
      : ruangTesFilter === "UNASSIGNED"
        ? "Belum Dapat Ruang Tes"
        : ruangTesFilter;

  const activeLembagaLabel =
    lembagaFilter === "MI_01"
      ? unitSettings.namaMi01
      : lembagaFilter === "MI_02"
        ? unitSettings.namaMi02
        : lembagaFilter === "UNASSIGNED"
          ? "Belum Ditetapkan Lembaga"
          : null;

  const activePerlengkapanLabel =
    perlengkapanFilter === "LENGKAP"
      ? "Perlengkapan Lengkap"
      : perlengkapanFilter === "SEBAGIAN"
        ? "Perlengkapan Sebagian"
        : perlengkapanFilter === "BELUM_DAPAT"
          ? "Belum Dapat Perlengkapan"
          : perlengkapanFilter === "BELUM_SERAGAM"
            ? "Belum Dapat Seragam"
            : perlengkapanFilter === "BELUM_KERUDUNG"
              ? "Belum Dapat Kerudung"
              : perlengkapanFilter === "BELUM_BAHAN"
                ? "Belum Dapat Bahan Seragam"
                : null;

  const activePrintFilterLabel = [
    activeLembagaLabel,
    activeKelasLabel,
    activePerlengkapanLabel,
  ]
    .filter((part): part is string => Boolean(part))
    .join(" • ");

  const printableUnitInfo =
    lembagaFilter === "MI_01" || lembagaFilter === "MI_02"
      ? resolveUnitMadrasahInfo(unitSettings, lembagaFilter)
      : null;

  const printableSettings: MadrasahSettingsData = printableUnitInfo
    ? {
        ...unitSettings,
        namaMadrasah: printableUnitInfo.namaMadrasah,
        npsn: printableUnitInfo.npsn,
        namaKepalaMadrasah: printableUnitInfo.namaKepalaMadrasah,
        nipKepalaMadrasah: printableUnitInfo.nipKepalaMadrasah,
      }
    : unitSettings;

  const columns = React.useMemo<DataTableColumns<DiterimaItem>>(() => {
    const noDaftarCol = columnHelper.accessor("nomorPendaftaran", {
      header: "No. Daftar",
      cell: (info) => {
        const item = info.row.original;
        return (
          <div className="space-y-0.5">
            <p className="font-mono text-xs font-bold text-primary">
              {item.nomorPendaftaran}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {item.gelombangNama}
            </p>
          </div>
        );
      },
    });

    const muridCol = columnHelper.accessor("namaLengkap", {
      header: "Murid Diterima",
      cell: (info) => {
        const item = info.row.original;
        return (
          <div className="min-w-[180px] space-y-0.5">
            <p className="font-semibold text-foreground">
              {item.namaLengkap}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {item.jenisKelamin === "LAKI_LAKI" ? "L" : "P"} •{" "}
              {item.namaAyah} / {item.namaIbu}
            </p>
          </div>
        );
      },
    });

    const daftarUlangCol = columnHelper.display({
      id: "daftarUlang",
      header: "Daftar Ulang",
      cell: (info) => {
        const item = info.row.original;
        return item.isDaftarUlang ? (
          <div className="space-y-0.5">
            <Badge variant="default">Sudah Daftar Ulang</Badge>
            {item.tanggalDaftarUlang && (
              <p className="text-[10px] text-muted-foreground">
                {formatDateShort(item.tanggalDaftarUlang)}
              </p>
            )}
          </div>
        ) : (
          <Badge
            variant="secondary"
            className="bg-accent/15 text-accent font-medium"
          >
            Belum Daftar Ulang
          </Badge>
        );
      },
    });

    const lembagaCol = columnHelper.accessor("lembagaTujuan", {
      header: isPenempatanMode
        ? "Sekolah Tujuan (Pasca-MATSAMA)"
        : "Status Sekolah",
      cell: (info) => {
        const value = info.getValue();
        if (value === "MI_01") {
          return (
            <div className="space-y-0.5">
              <Badge variant="default" className="font-semibold">
                MI Bustanul Huda 01
              </Badge>
              <p className="text-[10px] text-muted-foreground">
                Kep: {unitSettings.kepalaMi01}
              </p>
            </div>
          );
        }
        if (value === "MI_02") {
          return (
            <div className="space-y-0.5">
              <Badge
                variant="secondary"
                className="bg-accent text-accent-foreground font-semibold"
              >
                MI Bustanul Huda 02
              </Badge>
              <p className="text-[10px] text-muted-foreground">
                Kep: {unitSettings.kepalaMi02}
              </p>
            </div>
          );
        }
        return (
          <Badge variant="outline" className="font-normal">
            Menunggu MATSAMA
          </Badge>
        );
      },
    });

    const kelasCol = columnHelper.accessor("kelasPenempatan", {
      header: "Kelas / Rombel",
      cell: (info) => {
        const value = info.getValue();
        return value ? (
          <Badge variant="default" className="font-semibold">
            Kelas {value}
          </Badge>
        ) : (
          <Badge variant="outline" className="font-normal">
            Belum ditempatkan
          </Badge>
        );
      },
    });

    const nisCol = columnHelper.accessor("nisMadrasah", {
      header: "NIS Madrasah",
      cell: (info) => {
        const value = info.getValue();
        return value ? (
          <span className="font-mono text-xs font-semibold text-foreground">
            {value}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">Belum ada</span>
        );
      },
    });

    const perlengkapanCol = columnHelper.display({
      id: "perlengkapan",
      header: "Ceklis Perlengkapan (Seragam / Kerudung / Bahan)",
      cell: (info) => {
        const item = info.row.original;
        const checkItems: Array<{
          key: PerlengkapanItemKey;
          label: string;
          checked: boolean;
        }> = [
          {
            key: "SERAGAM",
            label: "Seragam",
            checked: item.dapatSeragamSekolah,
          },
          {
            key: "KERUDUNG",
            label: "Kerudung",
            checked: item.dapatKerudung,
          },
          {
            key: "BAHAN",
            label: "Bahan",
            checked: item.dapatBahanSeragam,
          },
        ];
        const doneCount = checkItems.filter((c) => c.checked).length;

        return (
          <div
            className="min-w-[235px] space-y-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center gap-1">
              {checkItems.map((c) => {
                const busy = togglingKey === `${item.id}:${c.key}`;
                const rowBusy = Boolean(
                  togglingKey?.startsWith(`${item.id}:`)
                );
                return (
                  <button
                    key={c.key}
                    type="button"
                    disabled={!canManage || rowBusy}
                    title={
                      canManage
                        ? `Klik untuk menandai ${c.label} (${c.checked ? "Sudah Dapat" : "Belum Dapat"})`
                        : c.label
                    }
                    onClick={() =>
                      void handleTogglePerlengkapan(item, c.key, !c.checked)
                    }
                    className={cn(
                      "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-medium transition-colors",
                      c.checked
                        ? "border-primary/40 bg-primary/10 text-primary hover:bg-primary/20"
                        : "border-border bg-card text-muted-foreground hover:border-primary/30 hover:text-foreground",
                      (!canManage || rowBusy) && "cursor-default opacity-80"
                    )}
                  >
                    {busy ? (
                      <Loader2 className="size-3 animate-spin" />
                    ) : c.checked ? (
                      <CheckSquare className="size-3 text-primary" />
                    ) : (
                      <Square className="size-3" />
                    )}
                    <span>{c.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
              <span
                className={cn(
                  "font-semibold",
                  doneCount === 3
                    ? "text-primary"
                    : doneCount > 0
                      ? "text-accent"
                      : "text-muted-foreground"
                )}
              >
                {doneCount === 3
                  ? "Lengkap (3/3)"
                  : doneCount > 0
                    ? `Sebagian (${doneCount}/3)`
                    : "Belum dapat"}
              </span>
              {item.ukuranSeragam && (
                <span>• Ukuran: {item.ukuranSeragam}</span>
              )}
            </div>
          </div>
        );
      },
    });

    const perlengkapanSummaryCol = columnHelper.display({
      id: "perlengkapanSummary",
      header: "Status Perlengkapan",
      cell: (info) => {
        const item = info.row.original;
        const doneCount = [
          item.dapatSeragamSekolah,
          item.dapatKerudung,
          item.dapatBahanSeragam,
        ].filter(Boolean).length;
        return (
          <div className="space-y-0.5">
            <Badge
              variant={
                doneCount === 3
                  ? "default"
                  : doneCount > 0
                    ? "secondary"
                    : "outline"
              }
              className={cn(
                doneCount === 1 || doneCount === 2
                  ? "bg-accent text-accent-foreground"
                  : undefined
              )}
            >
              {doneCount === 3
                ? "Lengkap (3/3)"
                : doneCount > 0
                  ? `Sebagian (${doneCount}/3)`
                  : "Belum Dapat"}
            </Badge>
            {item.ukuranSeragam && (
              <p className="text-[10px] text-muted-foreground">
                Ukuran: {item.ukuranSeragam}
              </p>
            )}
          </div>
        );
      },
    });

    const perlengkapanNoteCol = columnHelper.display({
      id: "perlengkapanNote",
      header: "Tgl Ambil & Catatan",
      cell: (info) => {
        const item = info.row.original;
        return (
          <div className="max-w-[200px] space-y-0.5 text-xs">
            <p className="text-foreground">
              {item.tanggalAmbilPerlengkapan
                ? `Diambil: ${formatDateShort(item.tanggalAmbilPerlengkapan)}`
                : "Belum diambil"}
            </p>
            {item.catatanPerlengkapan && (
              <p className="truncate text-[11px] text-muted-foreground">
                {item.catatanPerlengkapan}
              </p>
            )}
          </div>
        );
      },
    });

    const ruangTesCol = columnHelper.accessor("ruangTesAkademik", {
      header: "Ruang & No. Peserta Tes",
      cell: (info) => {
        const item = info.row.original;
        const rowQuickBusy = quickRuangStudentId === item.id;
        const roomMeta = item.ruangTesAkademik
          ? tableData.summary.ruangBreakdown.find(
              (r) => r.nama === item.ruangTesAkademik
            )
          : undefined;
        return (
          <div className="space-y-1" onClick={(e) => e.stopPropagation()}>
            <div className="flex flex-wrap items-center gap-1.5">
              {canManage ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      disabled={rowQuickBusy}
                      title="Klik untuk memilih atau memindahkan ruang tes dengan cepat"
                      className={cn(
                        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold transition-colors",
                        item.ruangTesAkademik
                          ? "border-primary/40 bg-primary/10 text-primary hover:bg-primary/20"
                          : "border-dashed border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
                        rowQuickBusy && "opacity-70"
                      )}
                    >
                      {rowQuickBusy ? (
                        <Loader2 className="size-3 animate-spin" />
                      ) : (
                        <DoorOpen className="size-3" />
                      )}
                      <span>
                        {item.ruangTesAkademik || "Pilih Ruang Cepat"}
                      </span>
                      <ChevronDown className="size-3 opacity-70" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-60">
                    {quickRoomSuggestions.map((roomName) => {
                      const stats = tableData.summary.ruangBreakdown.find(
                        (r) => r.nama === roomName
                      );
                      const isCurrent = item.ruangTesAkademik === roomName;
                      return (
                        <DropdownMenuItem
                          key={roomName}
                          onClick={() =>
                            void handleQuickAssignRuang(item, roomName)
                          }
                        >
                          <DoorOpen
                            className={cn(
                              "size-4",
                              isCurrent
                                ? "text-primary"
                                : "text-muted-foreground"
                            )}
                          />
                          <span className="flex-1 truncate font-medium">
                            {roomName}
                          </span>
                          {stats && (
                            <span className="text-[11px] text-muted-foreground">
                              {stats.total} ({stats.lakiLaki}L/{stats.perempuan}P)
                            </span>
                          )}
                        </DropdownMenuItem>
                      );
                    })}
                    {item.ruangTesAkademik && (
                      <DropdownMenuItem
                        onClick={() => void handleQuickAssignRuang(item, "")}
                      >
                        <Square className="size-4 text-muted-foreground" />
                        <span>Kosongkan Ruang Tes</span>
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem onClick={() => openEditDialog(item)}>
                      <Pencil className="size-4 text-primary" />
                      <span>Atur Ruang Baru / Jadwal...</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : item.ruangTesAkademik ? (
                <Badge variant="default" className="font-semibold">
                  {item.ruangTesAkademik}
                </Badge>
              ) : (
                <Badge variant="outline" className="font-normal">
                  Belum dibagi ruang
                </Badge>
              )}

              {item.noPesertaTes && (
                <span className="font-mono text-xs font-bold text-primary">
                  {item.noPesertaTes}
                </span>
              )}
            </div>
            {item.jadwalTesAkademik && (
              <p className="text-[11px] text-muted-foreground">
                {item.jadwalTesAkademik}
              </p>
            )}
            {roomMeta && roomMeta.pengawas.length > 0 && (
              <p className="text-[11px] font-medium text-primary">
                PJ: {roomMeta.pengawas.map((p) => p.namaLengkap).join(", ")}
              </p>
            )}
          </div>
        );
      },
    });

    const catatanTesCol = columnHelper.display({
      id: "catatanTes",
      header: "Asal TK/RA & Catatan Tes",
      cell: (info) => {
        const item = info.row.original;
        return (
          <div className="max-w-[210px] space-y-0.5 text-xs">
            <p className="truncate font-medium text-foreground">
              {item.asalSekolah || "-"}
            </p>
            {item.catatanTesAkademik && (
              <p className="truncate text-[11px] text-muted-foreground">
                {item.catatanTesAkademik}
              </p>
            )}
          </div>
        );
      },
    });

    const penginputCol = columnHelper.display({
      id: "penanggungJawab",
      header: "Guru Penginput",
      cell: (info) => {
        const item = info.row.original;
        return (
          <span className="text-xs text-muted-foreground">
            {item.penanggungJawabName || "Mandiri (Online)"}
          </span>
        );
      },
    });

    const actionsCol = columnHelper.display({
      id: "actions",
      header: "Aksi",
      enableHiding: false,
      cell: (info) => {
        const item = info.row.original;
        return (
          <div
            className="flex items-center gap-1"
            onClick={(e) => e.stopPropagation()}
          >
            {canManage && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => openEditDialog(item)}
                className="gap-1.5 bg-card"
              >
                {isPenempatanMode ? (
                  <Building2 className="size-3.5 text-primary" />
                ) : isRuangTesMode ? (
                  <DoorOpen className="size-3.5 text-primary" />
                ) : isPerlengkapanMode ? (
                  <Shirt className="size-3.5 text-primary" />
                ) : (
                  <ClipboardCheck className="size-3.5 text-primary" />
                )}
                <span>
                  {isPenempatanMode
                    ? "Pilih Sekolah"
                    : isRuangTesMode
                      ? "Atur Ruang"
                      : isPerlengkapanMode
                        ? "Perlengkapan"
                        : "Daftar Ulang"}
                </span>
              </Button>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Aksi lanjutan ${item.namaLengkap}`}
                >
                  <MoreHorizontal className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                {canManage && (
                  <DropdownMenuItem onClick={() => openEditDialog(item)}>
                    <Pencil className="size-4 text-primary" />
                    <span>
                      {isPenempatanMode
                        ? "Atur Sekolah, Kelas & NIS"
                        : isRuangTesMode
                          ? "Atur Ruang & Jadwal Tes Akademik"
                          : isPerlengkapanMode
                            ? "Atur Ukuran & Catatan Perlengkapan"
                            : "Atur Status Daftar Ulang"}
                    </span>
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={() => setSkStudent(item)}>
                  <Printer className="size-4 text-primary" />
                  <span>Cetak Surat Keterangan Diterima</span>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <a
                    href={item.whatsappAcceptanceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle className="size-4 text-primary" />
                    <span>Kirim Info Diterima (WA)</span>
                  </a>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      },
    });

    if (isPenempatanMode) {
      return columnHelper.columns([
        noDaftarCol,
        muridCol,
        daftarUlangCol,
        lembagaCol,
        kelasCol,
        nisCol,
        penginputCol,
        actionsCol,
      ]);
    }

    if (isRuangTesMode) {
      return columnHelper.columns([
        noDaftarCol,
        muridCol,
        daftarUlangCol,
        ruangTesCol,
        catatanTesCol,
        penginputCol,
        actionsCol,
      ]);
    }

    if (isPerlengkapanMode) {
      return columnHelper.columns([
        noDaftarCol,
        muridCol,
        daftarUlangCol,
        perlengkapanCol,
        perlengkapanNoteCol,
        penginputCol,
        actionsCol,
      ]);
    }

    return columnHelper.columns([
      noDaftarCol,
      muridCol,
      daftarUlangCol,
      perlengkapanSummaryCol,
      lembagaCol,
      penginputCol,
      actionsCol,
    ]);
  }, [
    canManage,
    handleQuickAssignRuang,
    handleTogglePerlengkapan,
    isPenempatanMode,
    isPerlengkapanMode,
    isRuangTesMode,
    openEditDialog,
    quickRoomSuggestions,
    quickRuangStudentId,
    tableData.summary.ruangBreakdown,
    togglingKey,
    unitSettings.kepalaMi01,
    unitSettings.kepalaMi02,
  ]);

  const selectedCount = selectedIds.size;

  return (
    <div className="space-y-5 print:hidden">
      {/* Panduan Alur Aplikasi Berurutan */}
      <div className="flex flex-col gap-3 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge variant="outline" className="bg-card font-medium">
            1. Verifikasi Lulus
          </Badge>
          <ArrowRight className="size-3.5 text-muted-foreground" />
          <Link href="/admin/diterima">
            <Badge
              variant={isDiterimaMode ? "default" : "outline"}
              className={cn(!isDiterimaMode && "bg-card hover:bg-muted")}
            >
              2. Murid Diterima
            </Badge>
          </Link>
          <ArrowRight className="size-3.5 text-muted-foreground" />
          <Link href="/admin/perlengkapan">
            <Badge
              variant={isPerlengkapanMode ? "default" : "outline"}
              className={cn(!isPerlengkapanMode && "bg-card hover:bg-muted")}
            >
              3. Ceklis Perlengkapan
            </Badge>
          </Link>
          <ArrowRight className="size-3.5 text-muted-foreground" />
          <Link href="/admin/ruang-tes">
            <Badge
              variant={isRuangTesMode ? "default" : "outline"}
              className={cn(!isRuangTesMode && "bg-card hover:bg-muted")}
            >
              4. Ruang Tes Akademik
            </Badge>
          </Link>
          <ArrowRight className="size-3.5 text-muted-foreground" />
          <Link href="/admin/penempatan">
            <Badge
              variant={isPenempatanMode ? "default" : "outline"}
              className={cn(!isPenempatanMode && "bg-card hover:bg-muted")}
            >
              5. Penempatan Sekolah (MI 01 / MI 02)
            </Badge>
          </Link>
          <ArrowRight className="size-3.5 text-muted-foreground" />
          <Badge variant="outline" className="bg-card font-medium">
            6. Export EMIS / RDM
          </Badge>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {isDiterimaMode && (
            <Button size="sm" asChild className="gap-1.5">
              <Link href="/admin/perlengkapan">
                <Shirt className="size-4" />
                <span>Lanjut: Ceklis Perlengkapan</span>
                <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          )}
          {isPerlengkapanMode && (
            <>
              <Button
                variant="outline"
                size="sm"
                asChild
                className="gap-1.5 bg-card"
              >
                <Link href="/admin/diterima">
                  <ArrowLeft className="size-3.5" />
                  <span>Murid Diterima</span>
                </Link>
              </Button>
              <Button size="sm" asChild className="gap-1.5">
                <Link href="/admin/ruang-tes">
                  <DoorOpen className="size-4" />
                  <span>Lanjut: Ruang Tes Akademik</span>
                  <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            </>
          )}
          {isRuangTesMode && (
            <>
              <Button
                variant="outline"
                size="sm"
                asChild
                className="gap-1.5 bg-card"
              >
                <Link href="/admin/perlengkapan">
                  <ArrowLeft className="size-3.5" />
                  <span>Ceklis Perlengkapan</span>
                </Link>
              </Button>
              <Button size="sm" asChild className="gap-1.5">
                <Link href="/admin/penempatan">
                  <Building2 className="size-4" />
                  <span>Lanjut: Penempatan Sekolah</span>
                  <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            </>
          )}
          {isPenempatanMode && (
            <Button
              variant="outline"
              size="sm"
              asChild
              className="gap-1.5 bg-card"
            >
              <Link href="/admin/ruang-tes">
                <ArrowLeft className="size-3.5" />
                <span>Kembali ke Ruang Tes Akademik</span>
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* KPI sesuai Tahap Aktif */}
      {isDiterimaMode && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Total Murid Diterima"
            value={tableData.summary.totalDiterima}
            subtitle="Lolos seleksi verifikator"
            icon={Award}
            tone="primary"
          />
          <StatCard
            title="Sudah Daftar Ulang"
            value={tableData.summary.sudahDaftarUlang}
            subtitle="Terkonfirmasi masuk madrasah"
            icon={ClipboardCheck}
            tone="primary"
          />
          <StatCard
            title="Belum Daftar Ulang"
            value={tableData.summary.belumDaftarUlang}
            subtitle="Perlu konfirmasi / tindak lanjut WA"
            icon={Award}
            tone="accent"
          />
          <StatCard
            title="Siap Ceklis Perlengkapan"
            value={tableData.summary.perlengkapanLengkap}
            subtitle={`Lengkap 3/3 dari ${tableData.summary.totalDiterima} murid`}
            icon={Shirt}
            tone="primary"
          />
        </div>
      )}

      {isPerlengkapanMode && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Total Murid Diterima"
            value={tableData.summary.totalDiterima}
            subtitle={`${tableData.summary.sudahDaftarUlang} sudah daftar ulang`}
            icon={Award}
            tone="primary"
          />
          <StatCard
            title="Perlengkapan Lengkap"
            value={tableData.summary.perlengkapanLengkap}
            subtitle="Sudah dapat 3 item (Seragam, Kerudung, Bahan)"
            icon={PackageCheck}
            tone="primary"
          />
          <StatCard
            title="Sudah Dapat Seragam"
            value={tableData.summary.sudahSeragam}
            subtitle={`Kerudung: ${tableData.summary.sudahKerudung} murid`}
            icon={Shirt}
            tone="accent"
          />
          <StatCard
            title="Sudah Dapat Bahan"
            value={tableData.summary.sudahBahan}
            subtitle={`Belum lengkap: ${Math.max(
              0,
              tableData.summary.totalDiterima -
                tableData.summary.perlengkapanLengkap
            )} murid`}
            icon={CheckSquare}
            tone="primary"
          />
        </div>
      )}

      {isRuangTesMode && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Total Murid Diterima"
            value={tableData.summary.totalDiterima}
            subtitle={`${tableData.summary.sudahDaftarUlang} sudah daftar ulang`}
            icon={Award}
            tone="primary"
          />
          <StatCard
            title="Sudah Dapat Ruang Tes"
            value={tableData.summary.sudahRuangTes}
            subtitle="Siap mengikuti tes akademik"
            icon={DoorOpen}
            tone="primary"
          />
          <StatCard
            title="Belum Dapat Ruang Tes"
            value={tableData.summary.belumRuangTes}
            subtitle="Perlu pembagian ruang ujian"
            icon={DoorOpen}
            tone="accent"
          />
          <StatCard
            title="Jumlah Ruang Terbentuk"
            value={tableData.summary.ruangOptions.length}
            subtitle={
              tableData.summary.ruangOptions.length > 0
                ? tableData.summary.ruangOptions.slice(0, 3).join(", ")
                : "Belum ada ruang dibuat"
            }
            icon={Layers}
            tone="primary"
          />
        </div>
      )}

      {isPenempatanMode && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Total Murid Diterima"
            value={tableData.summary.totalDiterima}
            subtitle={`${tableData.summary.sudahDaftarUlang} sudah daftar ulang`}
            icon={Award}
            tone="primary"
          />
          <StatCard
            title="MI Bustanul Huda 01"
            value={tableData.summary.jumlahMi01}
            subtitle={`Kepala: ${unitSettings.kepalaMi01}`}
            icon={Building2}
            tone="primary"
          />
          <StatCard
            title="MI Bustanul Huda 02"
            value={tableData.summary.jumlahMi02}
            subtitle={`Kepala: ${unitSettings.kepalaMi02}`}
            icon={Building2}
            tone="accent"
          />
          <StatCard
            title="Rombel & NIS Lokal"
            value={tableData.summary.sudahKelas}
            subtitle={`NIS: ${tableData.summary.sudahNis} • Belum sekolah: ${tableData.summary.belumDitetapkanLembaga}`}
            icon={School}
            tone="primary"
          />
        </div>
      )}

      {/* Ringkasan Progres Tahap Aktif */}
      {isDiterimaMode && (
        <div className="flex flex-col gap-2 rounded-xl border border-border bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
            <ClipboardCheck className="size-4 text-primary" />
            <span>Ringkasan Daftar Ulang &amp; Lanjutan:</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <Badge variant="default">
              Sudah Daftar Ulang: {tableData.summary.sudahDaftarUlang}
            </Badge>
            <Badge variant="outline">
              Belum Daftar Ulang: {tableData.summary.belumDaftarUlang}
            </Badge>
            <Badge variant="outline">
              Perlengkapan Lengkap: {tableData.summary.perlengkapanLengkap}
            </Badge>
            <Badge variant="outline">
              MI 01: {tableData.summary.jumlahMi01} • MI 02:{" "}
              {tableData.summary.jumlahMi02}
            </Badge>
          </div>
        </div>
      )}

      {isPerlengkapanMode && (
        <div className="flex flex-col gap-2 rounded-xl border border-border bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
            <Shirt className="size-4 text-primary" />
            <span>Progres Pembagian Perlengkapan Registrasi:</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <Badge variant="default" className="gap-1">
              <PackageCheck className="size-3" />
              <span>
                Lengkap: {tableData.summary.perlengkapanLengkap}/
                {tableData.summary.totalDiterima}
              </span>
            </Badge>
            <Badge variant="outline">
              Seragam: {tableData.summary.sudahSeragam}
            </Badge>
            <Badge variant="outline">
              Kerudung: {tableData.summary.sudahKerudung}
            </Badge>
            <Badge variant="outline">
              Bahan: {tableData.summary.sudahBahan}
            </Badge>
          </div>
        </div>
      )}

      {isRuangTesMode && (
        <div className="space-y-2.5 rounded-xl border border-border bg-card px-4 py-3">
          <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
              <DoorOpen className="size-4 text-primary" />
              <span>
                Filter Cepat &amp; Kapasitas Per Ruang Tes Akademik (Klik untuk
                menyaring):
              </span>
            </div>
            <span className="text-[11px] text-muted-foreground">
              {tableData.summary.sudahRuangTes} terjadwal •{" "}
              {tableData.summary.belumRuangTes} belum dapat ruang
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => {
                setRuangTesFilter("ALL");
                setPagination((prev) => ({ ...prev, pageIndex: 0 }));
              }}
              className={cn(
                "rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                ruangTesFilter === "ALL"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-foreground hover:border-primary/40"
              )}
            >
              Semua ({tableData.summary.totalDiterima})
            </button>

            <button
              type="button"
              onClick={() => {
                setRuangTesFilter("UNASSIGNED");
                setPagination((prev) => ({ ...prev, pageIndex: 0 }));
              }}
              className={cn(
                "rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                ruangTesFilter === "UNASSIGNED"
                  ? "border-accent bg-accent text-accent-foreground"
                  : "border-border bg-background text-foreground hover:border-accent/60"
              )}
            >
              Belum Dapat Ruang ({tableData.summary.belumRuangTes})
            </button>

            {tableData.summary.ruangBreakdown.map((room) => (
              <div
                key={room.nama}
                className={cn(
                  "inline-flex items-center overflow-hidden rounded-md border text-xs transition-colors",
                  ruangTesFilter === room.nama
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-foreground hover:border-primary/40"
                )}
              >
                <button
                  type="button"
                  onClick={() => {
                    setRuangTesFilter(room.nama);
                    setPagination((prev) => ({ ...prev, pageIndex: 0 }));
                  }}
                  className="px-2.5 py-1 text-left font-medium"
                >
                  <span>
                    {room.nama}: {room.total} ({room.lakiLaki}L/{room.perempuan}P)
                  </span>
                  <span
                    className={cn(
                      "ml-1.5 text-[11px]",
                      ruangTesFilter === room.nama
                        ? "text-primary-foreground/90"
                        : room.pengawas.length > 0
                          ? "text-primary"
                          : "text-accent"
                    )}
                  >
                    •{" "}
                    {room.pengawas.length > 0
                      ? `PJ: ${room.pengawas[0].namaLengkap}${
                          room.pengawas.length > 1
                            ? ` +${room.pengawas.length - 1}`
                            : ""
                        }`
                      : "Belum PJ"}
                  </span>
                </button>
                {canManage && (
                  <button
                    type="button"
                    title={`Atur guru penanggung jawab ${room.nama}`}
                    onClick={() => {
                      setPengawasInitialRoom(room.nama);
                      setPengawasDialogOpen(true);
                    }}
                    className={cn(
                      "border-l px-2 py-1 text-[11px] font-semibold transition-colors",
                      ruangTesFilter === room.nama
                        ? "border-primary-foreground/30 hover:bg-primary-foreground/10"
                        : "border-border text-primary hover:bg-primary/10"
                    )}
                  >
                    PJ
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {isPenempatanMode && (
        <div className="flex flex-col gap-2 rounded-xl border border-border bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
            <Building2 className="size-4 text-primary" />
            <span>Sebaran Pasca-MATSAMA (MI 01 &amp; MI 02):</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <Badge variant="default">
              MI 01: {tableData.summary.jumlahMi01}
            </Badge>
            <Badge
              variant="secondary"
              className="bg-accent text-accent-foreground"
            >
              MI 02: {tableData.summary.jumlahMi02}
            </Badge>
            <Badge variant="outline">
              Belum Ditetapkan: {tableData.summary.belumDitetapkanLembaga}
            </Badge>
            <Badge variant="outline">
              Sudah Kelas: {tableData.summary.sudahKelas}
            </Badge>
            <Badge variant="outline">
              NIS Terbit: {tableData.summary.sudahNis}
            </Badge>
          </div>
        </div>
      )}

      {/* Feedback & Top Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          {feedbackError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              <AlertCircle className="size-4 shrink-0" />
              <span>{feedbackError}</span>
            </div>
          )}
          {feedbackSuccess && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-lg border border-primary/40 bg-primary/10 px-3 py-2 text-xs text-primary"
            >
              <CheckCircle2 className="size-4 shrink-0" />
              <span>{feedbackSuccess}</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isDiterimaMode && (
            <Button variant="outline" size="sm" asChild className="bg-card">
              <Link href="/admin/verifikasi">Antrean Verifikasi</Link>
            </Button>
          )}
          {isRuangTesMode && canManage && (
            <>
              <Button
                type="button"
                size="sm"
                disabled={isBatchBusy}
                onClick={openAutoDistributeRuangModal}
                className="gap-1.5"
              >
                <Layers className="size-4" />
                <span>
                  Bagi Ruang Otomatis
                  {tableData.summary.belumRuangTes > 0
                    ? ` (${tableData.summary.belumRuangTes} Belum Dapat)`
                    : ""}
                </span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setPengawasInitialRoom(
                    ruangTesFilter !== "ALL" && ruangTesFilter !== "UNASSIGNED"
                      ? ruangTesFilter
                      : tableData.summary.ruangBreakdown[0]?.nama ?? null
                  );
                  setPengawasDialogOpen(true);
                }}
                className="gap-1.5 bg-card"
              >
                <UserCheck className="size-4 text-primary" />
                <span>Guru Penanggung Jawab Ruang</span>
              </Button>
            </>
          )}
          {tableData.items.length > 0 && (
            <>
              {isPerlengkapanMode && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isLoadingPrint}
                  onClick={() => void handleOpenFullPrint("PERLENGKAPAN")}
                  className="gap-1.5 bg-card"
                >
                  {isLoadingPrint ? (
                    <Loader2 className="size-4 animate-spin text-primary" />
                  ) : (
                    <Printer className="size-4 text-primary" />
                  )}
                  <span>
                    Cetak Ceklis Perlengkapan (
                    {selectedCount > 0
                      ? `${selectedCount} Terpilih`
                      : `${tableData.totalCount} Murid`}
                    )
                  </span>
                </Button>
              )}
              {isRuangTesMode && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isLoadingPrint}
                  onClick={() => void handleOpenFullPrint("RUANG_TES")}
                  className="gap-1.5 bg-card"
                >
                  {isLoadingPrint ? (
                    <Loader2 className="size-4 animate-spin text-primary" />
                  ) : (
                    <Printer className="size-4 text-primary" />
                  )}
                  <span>
                    Cetak Label Pintu, Meja &amp; Absen (
                    {selectedCount > 0
                      ? `${selectedCount} Terpilih`
                      : `${tableData.totalCount} Peserta`}
                    )
                  </span>
                </Button>
              )}
              {(isDiterimaMode || isPenempatanMode) && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isLoadingPrint}
                  onClick={() => void handleOpenFullPrint("DAFTAR_HADIR")}
                  className="gap-1.5 bg-card"
                >
                  {isLoadingPrint ? (
                    <Loader2 className="size-4 animate-spin text-primary" />
                  ) : (
                    <Printer className="size-4 text-primary" />
                  )}
                  <span>
                    Daftar Hadir (
                    {selectedCount > 0
                      ? `${selectedCount} Terpilih`
                      : `${tableData.totalCount} Murid`}
                    )
                  </span>
                </Button>
              )}
            </>
          )}
          {isPenempatanMode && canExport && (
            <Button size="sm" asChild className="gap-1.5">
              <a href={exportUrl}>
                <FileSpreadsheet className="size-4" />
                <span>
                  Export EMIS/RDM
                  {lembagaFilter !== "ALL"
                    ? ` (${
                        lembagaFilter === "MI_01"
                          ? "MI 01"
                          : lembagaFilter === "MI_02"
                            ? "MI 02"
                            : "Belum Lembaga"
                      })`
                    : ""}
                  {kelasFilter !== "ALL" ? ` (${activeKelasLabel})` : ""} (.xlsx)
                </span>
              </a>
            </Button>
          )}
        </div>
      </div>

      {/* Bulk Action Bar (via Select All) */}
      {canManage && selectedCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3">
          <p className="text-xs font-medium text-foreground">
            <span className="font-bold text-primary">{selectedCount}</span>{" "}
            murid diterima dipilih.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBatchBusy}
              onClick={() => setSelectedIds(new Set())}
            >
              Batal
            </Button>
            {isDiterimaMode && (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isBatchBusy}
                  onClick={() => void handleRunBatch("MARK_DAFTAR_ULANG")}
                  className="gap-1.5 bg-card"
                >
                  <ClipboardCheck className="size-3.5 text-primary" />
                  <span>Tandai Daftar Ulang</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isBatchBusy}
                  onClick={() => void handleRunBatch("UNMARK_DAFTAR_ULANG")}
                  className="gap-1.5 bg-card"
                >
                  <Square className="size-3.5 text-muted-foreground" />
                  <span>Batalkan Daftar Ulang</span>
                </Button>
              </>
            )}
            {isPerlengkapanMode && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isBatchBusy}
                    className="gap-1.5 bg-card"
                  >
                    <Shirt className="size-3.5 text-primary" />
                    <span>Ceklis Perlengkapan</span>
                    <ChevronDown className="size-3.5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60">
                  <DropdownMenuItem
                    onClick={() => void handleRunBatch("MARK_ALL_PERLENGKAPAN")}
                  >
                    <PackageCheck className="size-4 text-primary" />
                    <span>Tandai Lengkap (Seragam + Kerudung + Bahan)</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => void handleRunBatch("MARK_SERAGAM")}
                  >
                    <CheckSquare className="size-4 text-primary" />
                    <span>Tandai Sudah Dapat Seragam</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => void handleRunBatch("MARK_KERUDUNG")}
                  >
                    <CheckSquare className="size-4 text-primary" />
                    <span>Tandai Sudah Dapat Kerudung</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => void handleRunBatch("MARK_BAHAN")}
                  >
                    <CheckSquare className="size-4 text-primary" />
                    <span>Tandai Sudah Dapat Bahan</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => void handleRunBatch("RESET_PERLENGKAPAN")}
                  >
                    <Square className="size-4 text-muted-foreground" />
                    <span>Reset Belum Dapat Semua</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            {isRuangTesMode && (
              <>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setBatchRuangScope("SELECTED");
                    setClassDialogMode("DISTRIBUTE_RUANG");
                  }}
                  disabled={isBatchBusy}
                  className="gap-1.5"
                >
                  <Layers className="size-3.5" />
                  <span>Bagi Ruang Otomatis ({selectedCount})</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isBatchBusy}
                  onClick={() => setClassDialogMode("ASSIGN_RUANG")}
                  className="gap-1.5 bg-card"
                >
                  <DoorOpen className="size-3.5 text-primary" />
                  <span>Tetapkan Ruang Tes</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isBatchBusy}
                  onClick={() => void handleRunBatch("RESET_RUANG_TES")}
                  className="gap-1.5 bg-card"
                >
                  <Square className="size-3.5 text-muted-foreground" />
                  <span>Reset Ruang Tes</span>
                </Button>
              </>
            )}
            {isPenempatanMode && (
              <>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isBatchBusy}
                      className="gap-1.5 bg-card"
                    >
                      <Building2 className="size-3.5 text-primary" />
                      <span>Penempatan MI 01 / MI 02</span>
                      <ChevronDown className="size-3.5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-64">
                    <DropdownMenuItem
                      onClick={() => void handleRunBatch("ASSIGN_MI_01")}
                    >
                      <Building2 className="size-4 text-primary" />
                      <span>Tetapkan ke MI 01 ({unitSettings.kepalaMi01})</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => void handleRunBatch("ASSIGN_MI_02")}
                    >
                      <Building2 className="size-4 text-accent" />
                      <span>Tetapkan ke MI 02 ({unitSettings.kepalaMi02})</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() =>
                        void handleRunBatch("AUTO_DISTRIBUTE_LEMBAGA")
                      }
                    >
                      <Layers className="size-4 text-primary" />
                      <span>Bagi Merata L/P ke MI 01 &amp; MI 02</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => void handleRunBatch("RESET_LEMBAGA")}
                    >
                      <Square className="size-4 text-muted-foreground" />
                      <span>Reset Belum Ditetapkan</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isBatchBusy}
                  onClick={() => setClassDialogMode("ASSIGN")}
                  className="gap-1.5 bg-card"
                >
                  <School className="size-3.5 text-primary" />
                  <span>Tetapkan Kelas</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isBatchBusy}
                  onClick={() => setClassDialogMode("DISTRIBUTE")}
                  className="gap-1.5 bg-card"
                >
                  <Layers className="size-3.5 text-primary" />
                  <span>Bagi Rombel Otomatis</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={isBatchBusy}
                  onClick={() => setClassDialogMode("NIS")}
                  className="gap-1.5"
                >
                  <Hash className="size-3.5" />
                  <span>Generate NIS Lokal</span>
                </Button>
              </>
            )}
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isBatchBusy}
              onClick={() => setBatchSkOpen(true)}
              className="gap-1.5 bg-card"
            >
              <Printer className="size-3.5 text-primary" />
              <span>Cetak SK Kolektif ({selectedCount})</span>
            </Button>
          </div>
        </div>
      )}

      {/* Tabel Murid Diterima */}
      <DataTable
        columns={columns}
        data={tableData.items}
        rowCount={tableData.totalCount}
        pagination={pagination}
        onPaginationChange={handlePaginationChange}
        sorting={sorting}
        onSortingChange={handleSortingChange}
        searchValue={searchInput}
        onSearchChange={setSearchInput}
        searchPlaceholder={
          isPenempatanMode
            ? "Cari nama, no. daftar, NIK, atau NIS..."
            : isRuangTesMode
              ? "Cari nama, no. daftar, no. peserta, atau ruang..."
              : "Cari nama, no. daftar, atau NIK..."
        }
        selectedRowIds={selectedIds}
        onSelectedRowIdsChange={setSelectedIds}
        hideSelectionSummary
        isLoading={isLoading}
        emptyMessage="Belum ada murid berstatus Diterima sesuai filter."
        filterToolbar={
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
            {isRuangTesMode && (
              <Select
                value={ruangTesFilter}
                onValueChange={(value) => {
                  setRuangTesFilter(value);
                  setPagination((prev) => ({ ...prev, pageIndex: 0 }));
                }}
              >
                <SelectTrigger className="w-full bg-card sm:w-[205px]">
                  <SelectValue placeholder="Filter ruang tes" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Semua Ruang Tes</SelectItem>
                  <SelectItem value="UNASSIGNED">Belum Dapat Ruang</SelectItem>
                  {tableData.summary.ruangOptions.map((ruang) => (
                    <SelectItem key={ruang} value={ruang}>
                      {ruang}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {isPenempatanMode && (
              <Select
                value={lembagaFilter}
                onValueChange={(value) => {
                  setLembagaFilter(value as LembagaFilterKey);
                  setPagination((prev) => ({ ...prev, pageIndex: 0 }));
                }}
              >
                <SelectTrigger className="w-full bg-card sm:w-[215px]">
                  <SelectValue placeholder="Filter lembaga MI" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">
                    Semua Lembaga (MI 01 &amp; 02)
                  </SelectItem>
                  <SelectItem value="MI_01">MI Bustanul Huda 01</SelectItem>
                  <SelectItem value="MI_02">MI Bustanul Huda 02</SelectItem>
                  <SelectItem value="UNASSIGNED">
                    Belum Ditetapkan (MATSAMA)
                  </SelectItem>
                </SelectContent>
              </Select>
            )}

            <Select
              value={daftarUlangFilter}
              onValueChange={(value) => {
                setDaftarUlangFilter(
                  value as DiterimaFilterQueryInput["daftarUlangFilter"]
                );
                setPagination((prev) => ({ ...prev, pageIndex: 0 }));
              }}
            >
              <SelectTrigger className="w-full bg-card sm:w-[190px]">
                <SelectValue placeholder="Status daftar ulang" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Daftar Ulang</SelectItem>
                <SelectItem value="SUDAH">Sudah Daftar Ulang</SelectItem>
                <SelectItem value="BELUM">Belum Daftar Ulang</SelectItem>
              </SelectContent>
            </Select>

            {isPerlengkapanMode && (
              <Select
                value={perlengkapanFilter}
                onValueChange={(value) => {
                  setPerlengkapanFilter(value as PerlengkapanFilterKey);
                  setPagination((prev) => ({ ...prev, pageIndex: 0 }));
                }}
              >
                <SelectTrigger className="w-full bg-card sm:w-[210px]">
                  <SelectValue placeholder="Filter perlengkapan" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Semua Status Perlengkapan</SelectItem>
                  <SelectItem value="LENGKAP">Sudah Lengkap (3/3)</SelectItem>
                  <SelectItem value="SEBAGIAN">Baru Sebagian</SelectItem>
                  <SelectItem value="BELUM_DAPAT">
                    Belum Dapat Sama Sekali
                  </SelectItem>
                  <SelectItem value="BELUM_SERAGAM">
                    Belum Dapat Seragam
                  </SelectItem>
                  <SelectItem value="BELUM_KERUDUNG">
                    Belum Dapat Kerudung
                  </SelectItem>
                  <SelectItem value="BELUM_BAHAN">Belum Dapat Bahan</SelectItem>
                </SelectContent>
              </Select>
            )}

            {isPenempatanMode && (
              <Select
                value={kelasFilter}
                onValueChange={(value) => {
                  setKelasFilter(value);
                  setPagination((prev) => ({ ...prev, pageIndex: 0 }));
                }}
              >
                <SelectTrigger className="w-full bg-card sm:w-[180px]">
                  <SelectValue placeholder="Filter kelas" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Semua Kelas</SelectItem>
                  <SelectItem value="UNASSIGNED">Belum Dapat Kelas</SelectItem>
                  {tableData.summary.kelasOptions.map((kelas) => (
                    <SelectItem key={kelas} value={kelas}>
                      Kelas {kelas}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            <Select
              value={gelombangFilter}
              onValueChange={(value) => {
                setGelombangFilter(value);
                setPagination((prev) => ({ ...prev, pageIndex: 0 }));
              }}
            >
              <SelectTrigger className="w-full bg-card sm:w-[190px]">
                <SelectValue placeholder="Filter gelombang" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Gelombang</SelectItem>
                {tableData.gelombangOptions.map((wave) => (
                  <SelectItem key={wave.id} value={wave.id}>
                    {wave.nama} ({wave.tahunAjaran})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        }
      />

      {/* Dialog Edit Satuan sesuai Tahap Aktif */}
      <Dialog
        open={Boolean(editingStudent)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setEditingStudent(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {isPenempatanMode
                ? "Penempatan Sekolah (MI 01 / MI 02), Kelas & NIS"
                : isRuangTesMode
                  ? "Atur Ruang & Jadwal Tes Akademik"
                  : isPerlengkapanMode
                    ? "Ceklis Pembagian Perlengkapan Registrasi"
                    : "Konfirmasi Daftar Ulang Murid Diterima"}
            </DialogTitle>
            <DialogDescription>
              {editingStudent?.namaLengkap} ({editingStudent?.nomorPendaftaran})
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveSingle} className="space-y-4">
            {isDiterimaMode && (
              <>
                <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2.5">
                  <div>
                    <Label
                      htmlFor="single-daftar-ulang"
                      className="text-sm font-medium"
                    >
                      Sudah Daftar Ulang
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Centang jika wali murid sudah registrasi ulang.
                    </p>
                  </div>
                  <Switch
                    id="single-daftar-ulang"
                    checked={editDaftarUlang}
                    onCheckedChange={setEditDaftarUlang}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="single-catatan">Catatan Daftar Ulang</Label>
                  <Textarea
                    id="single-catatan"
                    rows={3}
                    value={editCatatan}
                    onChange={(e) => setEditCatatan(e.target.value)}
                    placeholder="Contoh: Berkas ijazah TK menyusul."
                  />
                </div>
              </>
            )}

            {isPerlengkapanMode && (
              <div className="space-y-3 rounded-xl border border-primary/25 bg-primary/5 p-3.5">
                <div className="flex items-center gap-2 text-xs font-bold text-primary uppercase">
                  <Shirt className="size-4" />
                  <span>Ceklis Pembagian Perlengkapan Registrasi</span>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div className="flex items-center justify-between rounded-lg border border-border bg-card px-2.5 py-2">
                    <Label
                      htmlFor="single-seragam"
                      className="text-xs font-medium"
                    >
                      Seragam
                    </Label>
                    <Switch
                      id="single-seragam"
                      checked={editDapatSeragam}
                      onCheckedChange={setEditDapatSeragam}
                    />
                  </div>

                  <div className="flex items-center justify-between rounded-lg border border-border bg-card px-2.5 py-2">
                    <Label
                      htmlFor="single-kerudung"
                      className="text-xs font-medium"
                    >
                      Kerudung
                    </Label>
                    <Switch
                      id="single-kerudung"
                      checked={editDapatKerudung}
                      onCheckedChange={setEditDapatKerudung}
                    />
                  </div>

                  <div className="flex items-center justify-between rounded-lg border border-border bg-card px-2.5 py-2">
                    <Label
                      htmlFor="single-bahan"
                      className="text-xs font-medium"
                    >
                      Bahan
                    </Label>
                    <Switch
                      id="single-bahan"
                      checked={editDapatBahan}
                      onCheckedChange={setEditDapatBahan}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="single-ukuran" className="text-xs">
                      Ukuran Seragam
                    </Label>
                    <Input
                      id="single-ukuran"
                      value={editUkuranSeragam}
                      onChange={(e) => setEditUkuranSeragam(e.target.value)}
                      placeholder="S / M / L / XL"
                    />
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <Label
                      htmlFor="single-catatan-perlengkapan"
                      className="text-xs"
                    >
                      Catatan Perlengkapan
                    </Label>
                    <Input
                      id="single-catatan-perlengkapan"
                      value={editCatatanPerlengkapan}
                      onChange={(e) =>
                        setEditCatatanPerlengkapan(e.target.value)
                      }
                      placeholder="Mis. Diambil ibu / kerudung menyusul"
                    />
                  </div>
                </div>
              </div>
            )}

            {isRuangTesMode && (
              <>
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">
                    Pilih Cepat Ruang Tersedia
                  </Label>
                  <div className="flex flex-wrap gap-1.5">
                    {quickRoomSuggestions.map((roomName) => (
                      <button
                        key={roomName}
                        type="button"
                        onClick={() => setEditRuangTes(roomName)}
                        className={cn(
                          "rounded-md border px-2 py-1 text-xs font-medium transition-colors",
                          editRuangTes.trim() === roomName
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-card text-foreground hover:border-primary/40"
                        )}
                      >
                        {roomName}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="single-ruang-tes">
                      Ruang Tes Akademik (Contoh: Ruang 01)
                    </Label>
                    <Input
                      id="single-ruang-tes"
                      value={editRuangTes}
                      onChange={(e) => setEditRuangTes(e.target.value)}
                      placeholder="Contoh: Ruang 01"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="single-no-peserta-tes">
                      Nomor Peserta Tes (Opsional/Auto)
                    </Label>
                    <Input
                      id="single-no-peserta-tes"
                      value={editNoPesertaTes}
                      onChange={(e) => setEditNoPesertaTes(e.target.value)}
                      placeholder="Otomatis TA-XXX jika dikosongkan"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="single-jadwal-tes">
                    Jadwal / Sesi Tes Akademik
                  </Label>
                  <Input
                    id="single-jadwal-tes"
                    value={editJadwalTes}
                    onChange={(e) => setEditJadwalTes(e.target.value)}
                    placeholder="Contoh: Sabtu, 18 Juli 2026 • 08.00 – 09.30 WIB"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="single-catatan-tes">
                    Catatan Tes Akademik
                  </Label>
                  <Textarea
                    id="single-catatan-tes"
                    rows={2}
                    value={editCatatanTes}
                    onChange={(e) => setEditCatatanTes(e.target.value)}
                    placeholder="Mis. Perlu pendampingan membaca / bawa pensil 2B."
                  />
                </div>
              </>
            )}

            {isPenempatanMode && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="single-lembaga">
                    Lembaga Tujuan Pasca-MATSAMA / MATAMUDA
                  </Label>
                  <Select
                    value={editLembagaTujuan}
                    onValueChange={(value) =>
                      setEditLembagaTujuan(value as LembagaTujuanInputValue)
                    }
                  >
                    <SelectTrigger id="single-lembaga" className="w-full">
                      <SelectValue placeholder="Pilih lembaga tujuan" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="UNSET">
                        Belum Ditetapkan (Menunggu MATSAMA / MATAMUDA)
                      </SelectItem>
                      <SelectItem value="MI_01">
                        {unitSettings.namaMi01} (Kepala:{" "}
                        {unitSettings.kepalaMi01})
                      </SelectItem>
                      <SelectItem value="MI_02">
                        {unitSettings.namaMi02} (Kepala:{" "}
                        {unitSettings.kepalaMi02})
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="single-kelas">
                      Kelas / Rombel (Contoh: 1A)
                    </Label>
                    <Input
                      id="single-kelas"
                      value={editKelas}
                      onChange={(e) => setEditKelas(e.target.value)}
                      placeholder="Contoh: 1A"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="single-nis">NIS Lokal Madrasah</Label>
                    <Input
                      id="single-nis"
                      value={editNis}
                      onChange={(e) => setEditNis(e.target.value)}
                      placeholder="Contoh: 2627001"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="single-catatan">
                    Catatan Penempatan / Daftar Ulang
                  </Label>
                  <Textarea
                    id="single-catatan"
                    rows={2}
                    value={editCatatan}
                    onChange={(e) => setEditCatatan(e.target.value)}
                    placeholder="Contoh: Masuk MI 01 sesuai hasil MATSAMA."
                  />
                </div>
              </>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingStudent(null)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isSavingSingle}>
                {isSavingSingle && (
                  <Loader2 className="size-4 animate-spin" />
                )}
                <span>Simpan</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Aksi Massal Kelas / Rombel / NIS / Ruang Tes */}
      <Dialog
        open={Boolean(classDialogMode)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setClassDialogMode(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {classDialogMode === "ASSIGN"
                ? "Tetapkan Kelas untuk Murid Terpilih"
                : classDialogMode === "DISTRIBUTE"
                  ? "Bagi Rombel Otomatis Merata"
                  : classDialogMode === "ASSIGN_RUANG"
                    ? "Tetapkan Ruang Tes Akademik"
                    : classDialogMode === "DISTRIBUTE_RUANG"
                      ? "Bagi Ruang Tes Akademik Otomatis"
                      : "Generate NIS Lokal Madrasah"}
            </DialogTitle>
            <DialogDescription>
              {classDialogMode === "DISTRIBUTE_RUANG"
                ? batchRuangScope === "SELECTED"
                  ? `Akan diterapkan ke ${selectedCount} murid terpilih.`
                  : batchRuangScope === "UNASSIGNED_RUANG"
                    ? `Akan diterapkan ke ${tableData.summary.belumRuangTes} murid yang belum mendapat ruang.`
                    : `Akan mengatur ulang pembagian untuk seluruh ${tableData.summary.totalDiterima} murid diterima.`
                : `Akan diterapkan ke ${selectedCount} murid diterima yang Anda pilih.`}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {classDialogMode === "ASSIGN" && (
              <div className="space-y-1.5">
                <Label htmlFor="batch-kelas-name">Nama Kelas / Rombel *</Label>
                <Input
                  id="batch-kelas-name"
                  value={batchClassInput}
                  onChange={(e) => setBatchClassInput(e.target.value)}
                  placeholder="Contoh: 1A"
                />
              </div>
            )}

            {classDialogMode === "DISTRIBUTE" && (
              <div className="space-y-1.5">
                <Label htmlFor="batch-kelas-list">
                  Daftar Rombel Tujuan (Pisahkan dengan Koma) *
                </Label>
                <Input
                  id="batch-kelas-list"
                  value={batchDistributeInput}
                  onChange={(e) => setBatchDistributeInput(e.target.value)}
                  placeholder="Contoh: 1A, 1B, 1C"
                />
                <p className="text-xs text-muted-foreground">
                  Sistem akan membagi siswa laki-laki dan perempuan secara
                  seimbang ke setiap kelas.
                </p>
              </div>
            )}

            {classDialogMode === "ASSIGN_RUANG" && (
              <>
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">
                    Pilih Cepat Ruang Tersedia
                  </Label>
                  <div className="flex flex-wrap gap-1.5">
                    {quickRoomSuggestions.map((roomName) => (
                      <button
                        key={roomName}
                        type="button"
                        onClick={() => setBatchRuangInput(roomName)}
                        className={cn(
                          "rounded-md border px-2 py-1 text-xs font-medium transition-colors",
                          batchRuangInput.trim() === roomName
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-card text-foreground hover:border-primary/40"
                        )}
                      >
                        {roomName}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="batch-ruang-name">
                    Nama Ruang Tes Akademik *
                  </Label>
                  <Input
                    id="batch-ruang-name"
                    value={batchRuangInput}
                    onChange={(e) => setBatchRuangInput(e.target.value)}
                    placeholder="Contoh: Ruang 01"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="batch-jadwal-tes-single">
                    Jadwal / Sesi Tes
                  </Label>
                  <Input
                    id="batch-jadwal-tes-single"
                    value={batchJadwalTesInput}
                    onChange={(e) => setBatchJadwalTesInput(e.target.value)}
                    placeholder="Contoh: Sabtu, 18 Juli 2026 • 08.00 – 09.30 WIB"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="batch-peserta-prefix-single">
                    Prefix Nomor Peserta Tes
                  </Label>
                  <Input
                    id="batch-peserta-prefix-single"
                    value={batchNoPesertaPrefix}
                    onChange={(e) => setBatchNoPesertaPrefix(e.target.value)}
                    placeholder="Contoh: TA-"
                  />
                  <p className="text-xs text-muted-foreground">
                    Murid yang belum punya nomor peserta akan otomatis diberi
                    nomor urut (mis. TA-001, TA-002).
                  </p>
                </div>
              </>
            )}

            {classDialogMode === "DISTRIBUTE_RUANG" && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="batch-ruang-scope">Cakupan Murid *</Label>
                  <Select
                    value={batchRuangScope}
                    onValueChange={(value) =>
                      setBatchRuangScope(
                        value as "SELECTED" | "UNASSIGNED_RUANG" | "ALL_DITERIMA"
                      )
                    }
                  >
                    <SelectTrigger id="batch-ruang-scope" className="w-full">
                      <SelectValue placeholder="Pilih cakupan murid" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="UNASSIGNED_RUANG">
                        Semua Belum Dapat Ruang (
                        {tableData.summary.belumRuangTes} murid)
                      </SelectItem>
                      <SelectItem value="ALL_DITERIMA">
                        Semua Murid Diterima — Atur Ulang (
                        {tableData.summary.totalDiterima} murid)
                      </SelectItem>
                      <SelectItem
                        value="SELECTED"
                        disabled={selectedCount === 0}
                      >
                        Hanya Murid Terpilih ({selectedCount} murid)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="batch-dist-mode">Metode Pembagian *</Label>
                  <Select
                    value={batchDistributionMode}
                    onValueChange={(value) =>
                      setBatchDistributionMode(value as "BY_CAPACITY" | "BY_LIST")
                    }
                  >
                    <SelectTrigger id="batch-dist-mode" className="w-full">
                      <SelectValue placeholder="Pilih metode" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="BY_CAPACITY">
                        Otomatis Berdasarkan Kapasitas Maksimal / Ruang
                      </SelectItem>
                      <SelectItem value="BY_LIST">
                        Bagi ke Daftar Nama Ruang Manual
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {batchDistributionMode === "BY_CAPACITY" ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="batch-max-per-room">
                        Maks. Peserta / Ruang *
                      </Label>
                      <Input
                        id="batch-max-per-room"
                        type="number"
                        min={1}
                        max={200}
                        value={batchMaxPerRoom}
                        onChange={(e) =>
                          setBatchMaxPerRoom(
                            Math.max(1, Number(e.target.value) || 20)
                          )
                        }
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="batch-room-prefix">Prefix Nama Ruang</Label>
                      <Input
                        id="batch-room-prefix"
                        value={batchRoomPrefix}
                        onChange={(e) => setBatchRoomPrefix(e.target.value)}
                        placeholder="Ruang"
                      />
                    </div>
                    <p className="text-xs text-muted-foreground sm:col-span-2">
                      Sistem otomatis membuat ruang ({batchRoomPrefix || "Ruang"}{" "}
                      01, 02, dst.) sesuai kapasitas dan membagi L/P secara
                      seimbang.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <Label htmlFor="batch-ruang-list">
                      Daftar Ruang Tes (Pisahkan dengan Koma) *
                    </Label>
                    <Input
                      id="batch-ruang-list"
                      value={batchRuangListInput}
                      onChange={(e) => setBatchRuangListInput(e.target.value)}
                      placeholder="Contoh: Ruang 01, Ruang 02, Ruang 03"
                    />
                    <p className="text-xs text-muted-foreground">
                      Membagi peserta laki-laki &amp; perempuan secara merata ke
                      daftar ruang di atas.
                    </p>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="batch-jadwal-tes-dist">
                    Jadwal / Sesi Tes
                  </Label>
                  <Input
                    id="batch-jadwal-tes-dist"
                    value={batchJadwalTesInput}
                    onChange={(e) => setBatchJadwalTesInput(e.target.value)}
                    placeholder="Contoh: Sabtu, 18 Juli 2026 • 08.00 – 09.30 WIB"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="batch-peserta-prefix-dist">
                    Prefix Nomor Peserta Tes
                  </Label>
                  <Input
                    id="batch-peserta-prefix-dist"
                    value={batchNoPesertaPrefix}
                    onChange={(e) => setBatchNoPesertaPrefix(e.target.value)}
                    placeholder="Contoh: TA-"
                  />
                </div>
              </>
            )}

            {classDialogMode === "NIS" && (
              <div className="space-y-1.5">
                <Label htmlFor="batch-nis-prefix">
                  Prefix Tahun Ajaran NIS *
                </Label>
                <Input
                  id="batch-nis-prefix"
                  value={batchNisPrefix}
                  onChange={(e) => setBatchNisPrefix(e.target.value)}
                  placeholder="Contoh: 2627"
                />
                <p className="text-xs text-muted-foreground">
                  Menghasilkan NIS berurutan (contoh: 2627001, 2627002, ...)
                  bagi murid yang belum punya NIS.
                </p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setClassDialogMode(null)}
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={isBatchBusy}
              onClick={() =>
                void handleRunBatch(
                  classDialogMode === "ASSIGN"
                    ? "ASSIGN_KELAS"
                    : classDialogMode === "DISTRIBUTE"
                      ? "AUTO_DISTRIBUTE_KELAS"
                      : classDialogMode === "ASSIGN_RUANG"
                        ? "ASSIGN_RUANG_TES"
                        : classDialogMode === "DISTRIBUTE_RUANG"
                          ? "AUTO_DISTRIBUTE_RUANG_TES"
                          : "GENERATE_NIS"
                )
              }
            >
              {isBatchBusy && <Loader2 className="size-4 animate-spin" />}
              <span>Proses Sekarang</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Cetak Surat Keterangan Diterima */}
      <SkDiterimaDialog
        open={Boolean(skStudent)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setSkStudent(null);
        }}
        student={skStudent}
        madrasahSettings={madrasahSettings}
      />

      {/* Dialog Cetak SK Kolektif */}
      <BatchSkPrintDialog
        open={batchSkOpen}
        onOpenChange={setBatchSkOpen}
        students={selectedStudents}
        madrasahSettings={madrasahSettings}
      />

      {/* Dialog Cetak Daftar Hadir MATSAMA */}
      <DaftarHadirPrintDialog
        key={`daftar-hadir-${lembagaFilter}`}
        open={daftarHadirOpen}
        onOpenChange={(nextOpen) => {
          setDaftarHadirOpen(nextOpen);
          if (!nextOpen) setFullPrintStudents(null);
        }}
        students={printableStudents}
        kelasLabel={activePrintFilterLabel}
        madrasahSettings={printableSettings}
        defaultSignatoryMode={
          lembagaFilter === "MI_01"
            ? "MI_01"
            : lembagaFilter === "MI_02"
              ? "MI_02"
              : "GABUNGAN"
        }
      />

      {/* Dialog Cetak Ceklis Pembagian Perlengkapan */}
      <PerlengkapanPrintDialog
        open={perlengkapanPrintOpen}
        onOpenChange={(nextOpen) => {
          setPerlengkapanPrintOpen(nextOpen);
          if (!nextOpen) setFullPrintStudents(null);
        }}
        students={printableStudents}
        filterLabel={activePrintFilterLabel}
        madrasahSettings={printableSettings}
      />

      {/* Dialog Cetak Daftar Hadir & Kartu Meja Ruang Tes Akademik */}
      <RuangTesPrintDialog
        open={ruangTesPrintOpen}
        onOpenChange={(nextOpen) => {
          setRuangTesPrintOpen(nextOpen);
          if (!nextOpen) setFullPrintStudents(null);
        }}
        students={printableStudents}
        ruangLabel={activeRuangTesLabel}
        ruangBreakdown={tableData.summary.ruangBreakdown}
        madrasahSettings={unitSettings}
      />

      {/* Dialog Pembagian Guru Penanggung Jawab Ruang */}
      <RuangTesPengawasDialog
        open={pengawasDialogOpen}
        onOpenChange={setPengawasDialogOpen}
        initialRoomName={pengawasInitialRoom}
        ruangBreakdown={tableData.summary.ruangBreakdown}
        guruOptions={tableData.guruOptions}
        defaultJadwal={batchJadwalTesInput}
        onSaved={() => fetchTableData({ preserveSelection: true })}
      />
    </div>
  );
}
