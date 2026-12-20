"use client";

import * as React from "react";
import type {
  PaginationState,
  SortingState,
  Updater,
} from "@tanstack/react-table";
import { AlertCircle, Eye } from "lucide-react";
import { getAuditLogTableAction } from "@/features/verifikasi/actions";
import type {
  AuditLogListItem,
  AuditLogTableResult,
} from "@/features/verifikasi/service";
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
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface AuditLogViewProps {
  initialData: AuditLogTableResult;
}

const columnHelper = createDataTableColumnHelper<AuditLogListItem>();

function formatDateTimeId(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return "-";
  }
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

function formatDetailsSummary(details: AuditLogListItem["details"]): string {
  if (!details || typeof details !== "object" || Array.isArray(details)) {
    return "-";
  }

  const entries = Object.entries(details).slice(0, 4);
  if (entries.length === 0) {
    return "-";
  }

  return entries
    .map(([key, value]) => {
      const displayValue =
        typeof value === "object" && value !== null
          ? JSON.stringify(value)
          : String(value ?? "-");
      return `${key}: ${displayValue}`;
    })
    .join(" • ");
}

export function AuditLogView({ initialData }: AuditLogViewProps) {
  const [tableData, setTableData] =
    React.useState<AuditLogTableResult>(initialData);
  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: 15,
  });
  const [sorting, setSorting] = React.useState<SortingState>([
    { id: "createdAt", desc: true },
  ]);
  const [searchInput, setSearchInput] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [actionFilter, setActionFilter] = React.useState("ALL");
  const [isLoading, setIsLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [detailItem, setDetailItem] = React.useState<AuditLogListItem | null>(
    null
  );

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

  const fetchLogs = React.useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);

    const activeSort = sorting[0];
    const response = await getAuditLogTableAction({
      page: pagination.pageIndex + 1,
      pageSize: pagination.pageSize,
      search: debouncedSearch,
      action: actionFilter,
      sortOrder: activeSort?.desc === false ? "asc" : "desc",
    });

    setIsLoading(false);

    if (!response.success || !response.data) {
      setErrorMessage(response.error ?? "Gagal memuat riwayat Audit Log.");
      return;
    }

    setTableData(response.data);
  }, [pagination, sorting, debouncedSearch, actionFilter]);

  React.useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    void fetchLogs();
  }, [fetchLogs]);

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

  const columns = React.useMemo<DataTableColumns<AuditLogListItem>>(
    () =>
      columnHelper.columns([
        columnHelper.accessor("createdAt", {
          header: "Waktu",
          cell: (info) => (
            <span className="whitespace-nowrap text-xs text-muted-foreground">
              {formatDateTimeId(info.getValue())}
            </span>
          ),
        }),
        columnHelper.display({
          id: "aktor",
          header: "Panitia / Admin",
          cell: (info) => {
            const { user } = info.row.original;
            return (
              <div className="min-w-[150px] space-y-0.5">
                <p className="text-xs font-semibold text-foreground">
                  {user.name}
                </p>
                <div className="flex items-center gap-1.5">
                  <Badge variant="outline" className="text-[10px]">
                    {user.role}
                  </Badge>
                  <span className="truncate text-[11px] text-muted-foreground">
                    {user.email}
                  </span>
                </div>
              </div>
            );
          },
        }),
        columnHelper.accessor("action", {
          header: "Aksi",
          enableSorting: false,
          cell: (info) => {
            const action = info.getValue();
            const isDestructive = action.startsWith("DELETE_");
            return (
              <Badge variant={isDestructive ? "destructive" : "secondary"}>
                {action}
              </Badge>
            );
          },
        }),
        columnHelper.display({
          id: "target",
          header: "Target",
          cell: (info) => {
            const item = info.row.original;
            return item.pendaftar ? (
              <div className="text-xs">
                <p className="font-mono font-semibold text-primary">
                  {item.pendaftar.nomorPendaftaran}
                </p>
                <p className="text-muted-foreground">
                  {item.pendaftar.namaLengkap}
                </p>
              </div>
            ) : (
              <div className="text-xs text-muted-foreground">
                <p className="font-medium text-foreground">{item.targetType}</p>
                <p className="font-mono text-[11px]">{item.targetId}</p>
              </div>
            );
          },
        }),
        columnHelper.display({
          id: "details",
          header: "Rincian Perubahan",
          cell: (info) => {
            const item = info.row.original;
            return (
              <div className="flex items-center justify-between gap-2">
                <p className="line-clamp-2 max-w-md text-xs text-muted-foreground">
                  {formatDetailsSummary(item.details)}
                </p>
                {item.details && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setDetailItem(item)}
                    aria-label="Lihat detail rincian"
                  >
                    <Eye className="size-3.5 text-primary" />
                  </Button>
                )}
              </div>
            );
          },
        }),
      ]),
    []
  );

  return (
    <div className="space-y-4">
      {errorMessage && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          <AlertCircle className="size-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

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
        searchPlaceholder="Cari aksi, nama panitia, atau no. pendaftaran..."
        isLoading={isLoading}
        pageSizeOptions={[15, 30, 50]}
        emptyMessage="Belum ada catatan aktivitas panitia."
        filterToolbar={
          <Select
            value={actionFilter}
            onValueChange={(value) => {
              setActionFilter(value);
              setPagination((prev) => ({ ...prev, pageIndex: 0 }));
            }}
          >
            <SelectTrigger className="w-full bg-card sm:w-[220px]">
              <SelectValue placeholder="Filter jenis aksi" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Jenis Aksi</SelectItem>
              {tableData.availableActions.map((action) => (
                <SelectItem key={action} value={action}>
                  {action}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />

      <Dialog
        open={Boolean(detailItem)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setDetailItem(null);
          }
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Detail Audit Log</DialogTitle>
            <DialogDescription>
              {detailItem
                ? `${detailItem.action} • ${formatDateTimeId(detailItem.createdAt)}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          {detailItem && (
            <div className="space-y-3 text-xs">
              <div className="rounded-lg border border-border bg-muted/30 p-3">
                <p>
                  <span className="text-muted-foreground">Pelaku:</span>{" "}
                  <span className="font-semibold text-foreground">
                    {detailItem.user.name} ({detailItem.user.email})
                  </span>
                </p>
                <p>
                  <span className="text-muted-foreground">Target:</span>{" "}
                  <span className="font-mono text-foreground">
                    {detailItem.targetType} / {detailItem.targetId}
                  </span>
                </p>
              </div>
              <pre className="max-h-72 overflow-auto rounded-lg border border-border bg-muted/40 p-3 font-mono text-[11px] leading-relaxed text-foreground">
                {JSON.stringify(detailItem.details, null, 2)}
              </pre>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
