"use client";

import * as React from "react";
import {
  columnFilteringFeature,
  columnVisibilityFeature,
  createColumnHelper,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type ColumnFiltersState,
  type OnChangeFn,
  type PaginationState,
  type RowData,
  type SortingState,
  type ColumnVisibilityState,
} from "@tanstack/react-table";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Columns3,
  Search,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const dataTableFeatures = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowPaginationFeature,
  columnVisibilityFeature,
});

export type DataTableFeatures = typeof dataTableFeatures;

export type DataTableColumnDef<TData extends RowData> = ColumnDef<
  DataTableFeatures,
  TData,
  never
>;

export type DataTableColumns<TData extends RowData> = ReturnType<
  ReturnType<typeof createDataTableColumnHelper<TData>>["columns"]
>;

export function createDataTableColumnHelper<TData extends RowData>() {
  return createColumnHelper<DataTableFeatures, TData>();
}

export interface DataTableProps<TData extends RowData> {
  columns: DataTableColumns<TData>;
  data: TData[];
  rowCount: number;
  pageCount?: number;
  pagination: PaginationState;
  onPaginationChange: OnChangeFn<PaginationState>;
  sorting?: SortingState;
  onSortingChange?: OnChangeFn<SortingState>;
  columnFilters?: ColumnFiltersState;
  onColumnFiltersChange?: OnChangeFn<ColumnFiltersState>;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  filterToolbar?: React.ReactNode;
  enableColumnVisibility?: boolean;
  showRowNumber?: boolean;
  enableRowSelection?: boolean;
  selectedRowIds?: Set<string>;
  onSelectedRowIdsChange?: (nextSelectedIds: Set<string>) => void;
  getRowId?: (row: TData, index: number) => string;
  isRowSelectable?: (row: TData) => boolean;
  hideSelectionSummary?: boolean;
  isLoading?: boolean;
  emptyMessage?: string;
  pageSizeOptions?: number[];
  onRowClick?: (row: TData) => void;
  className?: string;
}

const DEFAULT_PAGE_SIZE_OPTIONS = [10, 20, 50];

function resolveDefaultRowId<TData>(
  row: TData,
  index: number,
  pageOffset: number
): string {
  if (
    typeof row === "object" &&
    row !== null &&
    "id" in row &&
    typeof (row as { id?: unknown }).id === "string"
  ) {
    return (row as { id: string }).id;
  }
  return String(pageOffset + index);
}

/**
 * Komponen tabel standar panel admin berbasis @tanstack/react-table v9
 * dengan dukungan penuh Server-Side Pagination, Sorting, & Filtering,
 * serta kolom `No` dan `Select All` terintegrasi di seluruh tabel.
 */
export function DataTable<TData extends RowData>({
  columns,
  data,
  rowCount,
  pageCount,
  pagination,
  onPaginationChange,
  sorting = [],
  onSortingChange,
  columnFilters = [],
  onColumnFiltersChange,
  searchValue,
  onSearchChange,
  searchPlaceholder = "Cari data...",
  filterToolbar,
  enableColumnVisibility = true,
  showRowNumber = true,
  enableRowSelection = true,
  selectedRowIds,
  onSelectedRowIdsChange,
  getRowId,
  isRowSelectable,
  hideSelectionSummary = false,
  isLoading = false,
  emptyMessage = "Belum ada data yang sesuai.",
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  onRowClick,
  className,
}: DataTableProps<TData>) {
  const [columnVisibility, setColumnVisibility] =
    React.useState<ColumnVisibilityState>({});
  const [internalSelectedIds, setInternalSelectedIds] = React.useState<
    Set<string>
  >(() => new Set());

  const activeSelectedIds = selectedRowIds ?? internalSelectedIds;
  const updateSelectedIds = React.useCallback(
    (nextSet: Set<string>) => {
      if (onSelectedRowIdsChange) {
        onSelectedRowIdsChange(nextSet);
      } else {
        setInternalSelectedIds(nextSet);
      }
    },
    [onSelectedRowIdsChange]
  );

  const pageOffset = pagination.pageIndex * pagination.pageSize;

  const resolveRowKey = React.useCallback(
    (row: TData, index: number) =>
      getRowId ? getRowId(row, index) : resolveDefaultRowId(row, index, pageOffset),
    [getRowId, pageOffset]
  );

  const selectableIdsOnPage = React.useMemo(() => {
    const ids: string[] = [];
    data.forEach((row, index) => {
      if (!isRowSelectable || isRowSelectable(row)) {
        ids.push(resolveRowKey(row, index));
      }
    });
    return ids;
  }, [data, isRowSelectable, resolveRowKey]);

  const selectedOnPageCount = React.useMemo(
    () => selectableIdsOnPage.filter((id) => activeSelectedIds.has(id)).length,
    [selectableIdsOnPage, activeSelectedIds]
  );

  const headerCheckboxState: boolean | "indeterminate" =
    selectableIdsOnPage.length > 0 &&
    selectedOnPageCount === selectableIdsOnPage.length
      ? true
      : selectedOnPageCount > 0
        ? "indeterminate"
        : false;

  const handleToggleSelectAll = React.useCallback(
    (checked: boolean) => {
      const next = new Set(activeSelectedIds);
      for (const id of selectableIdsOnPage) {
        if (checked) {
          next.add(id);
        } else {
          next.delete(id);
        }
      }
      updateSelectedIds(next);
    },
    [activeSelectedIds, selectableIdsOnPage, updateSelectedIds]
  );

  const handleToggleRow = React.useCallback(
    (rowId: string, checked: boolean) => {
      const next = new Set(activeSelectedIds);
      if (checked) {
        next.add(rowId);
      } else {
        next.delete(rowId);
      }
      updateSelectedIds(next);
    },
    [activeSelectedIds, updateSelectedIds]
  );

  const enhancedColumns = React.useMemo<DataTableColumns<TData>>(() => {
    if (!enableRowSelection && !showRowNumber) {
      return columns;
    }

    const helper = createDataTableColumnHelper<TData>();
    const prefixColumns: DataTableColumns<TData> = [];

    if (enableRowSelection) {
      prefixColumns.push(
        helper.display({
          id: "__select__",
          enableHiding: false,
          header: () => (
            <div
              className="flex items-center justify-center"
              onClick={(event) => event.stopPropagation()}
            >
              <Checkbox
                aria-label="Pilih semua baris di halaman ini"
                disabled={selectableIdsOnPage.length === 0 || isLoading}
                checked={headerCheckboxState}
                onCheckedChange={(checked) =>
                  handleToggleSelectAll(checked === true)
                }
              />
            </div>
          ),
          cell: (info) => {
            const row = info.row.original;
            const rowId = resolveRowKey(row, info.row.index);
            const selectable = !isRowSelectable || isRowSelectable(row);

            return (
              <div
                className="flex items-center justify-center"
                onClick={(event) => event.stopPropagation()}
              >
                <Checkbox
                  aria-label={`Pilih baris ${pageOffset + info.row.index + 1}`}
                  disabled={!selectable}
                  checked={activeSelectedIds.has(rowId)}
                  onCheckedChange={(checked) => {
                    if (selectable) {
                      handleToggleRow(rowId, checked === true);
                    }
                  }}
                />
              </div>
            );
          },
        })
      );
    }

    if (showRowNumber) {
      prefixColumns.push(
        helper.display({
          id: "__no__",
          enableHiding: false,
          header: () => (
            <span className="block text-center">No</span>
          ),
          cell: (info) => (
            <span className="block text-center font-mono text-xs text-muted-foreground tabular-nums">
              {pageOffset + info.row.index + 1}
            </span>
          ),
        })
      );
    }

    return [...prefixColumns, ...columns];
  }, [
    activeSelectedIds,
    columns,
    enableRowSelection,
    handleToggleRow,
    handleToggleSelectAll,
    headerCheckboxState,
    isLoading,
    isRowSelectable,
    pageOffset,
    resolveRowKey,
    selectableIdsOnPage.length,
    showRowNumber,
  ]);

  const table = useTable({
    features: dataTableFeatures,
    data,
    columns: enhancedColumns,
    rowCount,
    pageCount,
    manualPagination: true,
    manualSorting: true,
    manualFiltering: true,
    enableSortingRemoval: false,
    state: {
      pagination,
      sorting,
      columnFilters,
      columnVisibility,
    },
    onPaginationChange,
    onSortingChange,
    onColumnFiltersChange,
    onColumnVisibilityChange: setColumnVisibility,
  });

  const resolvedPageCount = Math.max(1, table.getPageCount());
  const currentPageIndex = table.state.pagination.pageIndex;
  const currentPageSize = table.state.pagination.pageSize;
  const startItem = rowCount === 0 ? 0 : currentPageIndex * currentPageSize + 1;
  const endItem = Math.min(rowCount, (currentPageIndex + 1) * currentPageSize);

  const visibleColumns = table
    .getAllColumns()
    .filter((column) => column.getCanHide());

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      {(onSearchChange !== undefined ||
        filterToolbar !== undefined ||
        (enableColumnVisibility && visibleColumns.length > 0)) && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            {onSearchChange !== undefined && (
              <div className="relative w-full sm:max-w-xs">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  value={searchValue ?? ""}
                  onChange={(event) => onSearchChange(event.target.value)}
                  placeholder={searchPlaceholder}
                  className="bg-card pl-8"
                  aria-label={searchPlaceholder}
                />
              </div>
            )}
            {filterToolbar}
          </div>

          {enableColumnVisibility && visibleColumns.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="bg-card self-end sm:self-auto">
                  <Columns3 className="size-4" />
                  <span>Kolom</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuLabel>Tampilkan Kolom</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {visibleColumns.map((column) => {
                  const headerLabel =
                    typeof column.columnDef.header === "string"
                      ? column.columnDef.header
                      : column.id;

                  return (
                    <DropdownMenuCheckboxItem
                      key={column.id}
                      checked={column.getIsVisible()}
                      onCheckedChange={(checked) =>
                        column.toggleVisibility(Boolean(checked))
                      }
                    >
                      {headerLabel}
                    </DropdownMenuCheckboxItem>
                  );
                })}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      )}

      {enableRowSelection &&
        !hideSelectionSummary &&
        activeSelectedIds.size > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs">
            <span className="font-medium text-foreground">
              <span className="font-bold text-primary">
                {activeSelectedIds.size}
              </span>{" "}
              data dipilih
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => updateSelectedIds(new Set())}
            >
              Batal Pilih
            </Button>
          </div>
        )}

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
        <Table>
          <TableHeader className="bg-muted/50">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id} className="hover:bg-transparent">
                {headerGroup.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  const sortDirection = header.column.getIsSorted();

                  return (
                    <TableHead
                      key={header.id}
                      className="text-xs font-semibold tracking-wide text-muted-foreground uppercase"
                    >
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className="inline-flex items-center gap-1.5 rounded-md py-1 text-left transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <table.FlexRender header={header} />
                          {sortDirection === "asc" ? (
                            <ArrowUp className="size-3.5 text-primary" />
                          ) : sortDirection === "desc" ? (
                            <ArrowDown className="size-3.5 text-primary" />
                          ) : (
                            <ArrowUpDown className="size-3.5 opacity-50" />
                          )}
                        </button>
                      ) : (
                        <table.FlexRender header={header} />
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: Math.min(currentPageSize, 5) }).map(
                (_, skeletonRowIndex) => (
                  <TableRow key={`skeleton-${skeletonRowIndex}`}>
                    {table.getVisibleLeafColumns().map((column) => (
                      <TableCell key={`${column.id}-${skeletonRowIndex}`}>
                        <Skeleton className="h-5 w-full max-w-[180px]" />
                      </TableCell>
                    ))}
                  </TableRow>
                )
              )
            ) : table.getRowModel().rows.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell
                  colSpan={Math.max(1, table.getVisibleLeafColumns().length)}
                  className="h-28 text-center text-sm text-muted-foreground"
                >
                  {emptyMessage}
                </TableCell>
              </TableRow>
            ) : (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  onClick={
                    onRowClick ? () => onRowClick(row.original) : undefined
                  }
                  className={cn(
                    onRowClick &&
                      "cursor-pointer transition-colors hover:bg-muted/50"
                  )}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      onClick={
                        cell.column.id === "__select__"
                          ? (e) => e.stopPropagation()
                          : undefined
                      }
                    >
                      <table.FlexRender cell={cell} />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground">
          Menampilkan{" "}
          <span className="font-medium text-foreground">{startItem}</span>
          {"–"}
          <span className="font-medium text-foreground">{endItem}</span> dari{" "}
          <span className="font-medium text-foreground">{rowCount}</span> data
        </p>

        <div className="flex flex-wrap items-center justify-between gap-4 sm:justify-end">
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Baris</span>
            <Select
              value={String(currentPageSize)}
              onValueChange={(value) => {
                const nextSize = Number(value);
                if (Number.isFinite(nextSize) && nextSize > 0) {
                  table.setPagination({ pageIndex: 0, pageSize: nextSize });
                }
              }}
            >
              <SelectTrigger size="sm" className="w-[74px] bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {pageSizeOptions.map((sizeOption) => (
                  <SelectItem key={sizeOption} value={String(sizeOption)}>
                    {sizeOption}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="mr-1 text-xs text-muted-foreground">
              Hal.{" "}
              <span className="font-medium text-foreground">
                {currentPageIndex + 1}
              </span>{" "}
              / {resolvedPageCount}
            </span>

            <Button
              variant="outline"
              size="icon-sm"
              className="bg-card"
              onClick={() => table.setPageIndex(0)}
              disabled={!table.getCanPreviousPage() || isLoading}
              aria-label="Halaman pertama"
            >
              <ChevronsLeft className="size-4" />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              className="bg-card"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage() || isLoading}
              aria-label="Halaman sebelumnya"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              className="bg-card"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage() || isLoading}
              aria-label="Halaman berikutnya"
            >
              <ChevronRight className="size-4" />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              className="bg-card"
              onClick={() => table.setPageIndex(resolvedPageCount - 1)}
              disabled={!table.getCanNextPage() || isLoading}
              aria-label="Halaman terakhir"
            >
              <ChevronsRight className="size-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
