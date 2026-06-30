import { Link, useSearchParams } from "react-router-dom";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
} from "@tanstack/react-table";
import { Download, Eye, FileText, FolderOpen, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../features/auth/AuthProvider";
import { deleteComparison, useComparisons } from "../lib/dataService";
import type { ComparisonStatus, PurchaseComparison } from "../types";
import { exportComparisonsCsv, shortDate } from "../lib/utils";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { StatusBadge } from "../components/StatusBadge";

const columnHelper = createColumnHelper<PurchaseComparison>();
const statusOptions = ["draft", "in-review", "accepted", "denied"] as const satisfies readonly ComparisonStatus[];
const statusLabels: Record<ComparisonStatus, string> = {
  draft: "Draft",
  submitted: "In Review",
  "in-review": "In Review",
  active: "Active",
  accepted: "Accepted",
  denied: "Denied",
};
type StatusOption = (typeof statusOptions)[number];
type StatusFilter = StatusOption | "all";
const filterLabels: Record<StatusFilter, string> = {
  all: "All Statuses",
  draft: statusLabels.draft,
  "in-review": statusLabels["in-review"],
  accepted: statusLabels.accepted,
  denied: statusLabels.denied,
};

function comparisonMatchesSearch(comparison: PurchaseComparison, query: string) {
  if (!query.trim()) return true;
  const searchText = [
    comparison.requestId,
    comparison.title,
    comparison.productName,
    comparison.department,
    comparison.createdByName,
    comparison.status,
    comparison.description,
    ...comparison.vendors.flatMap((vendor) => [
      vendor.vendorName,
      vendor.gstNumber,
      vendor.contactPerson,
      vendor.email,
      vendor.phone,
      vendor.notes,
    ]),
    ...comparison.documents.map((document) => document.name),
    ...comparison.vendors.flatMap((vendor) => vendor.documents.map((document) => document.name)),
  ].join(" ").toLowerCase();

  return query.toLowerCase().split(/\s+/).every((term) => searchText.includes(term));
}

function parseStatusFilter(value: string | null): StatusFilter {
  if (!value || value === "all") return "all";
  if (value === "submitted") return "in-review";
  if (value === "active" || value === "open") return "all";
  return statusOptions.includes(value as StatusOption) ? (value as StatusOption) : "all";
}

export default function ComparisonsPage() {
  const { profile, isDemo } = useAuth();
  const { comparisons } = useComparisons(profile, isDemo);
  const [searchParams, setSearchParams] = useSearchParams();
  const [globalFilter, setGlobalFilter] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(() => parseStatusFilter(searchParams.get("status")));
  const [sorting, setSorting] = useState<SortingState>([{ id: "updatedAt", desc: true }]);
  const [selectedComparisonIds, setSelectedComparisonIds] = useState<Set<string>>(() => new Set());
  const isAdmin = profile?.role === "admin";

  const handleDeleteComparison = useCallback(async (comparison: PurchaseComparison) => {
    const confirmed = window.confirm(`Delete ${comparison.requestId} - ${comparison.title}?`);
    if (!confirmed) return;

    try {
      await deleteComparison(comparison.id, isDemo);
      toast.success("Comparison deleted.");
    } catch (error) {
      console.error(error);
      toast.error("Could not delete comparison.");
    }
  }, [isDemo]);

  useEffect(() => {
    setStatusFilter(parseStatusFilter(searchParams.get("status")));
  }, [searchParams]);

  function updateStatusFilter(value: StatusFilter) {
    setStatusFilter(value);
    const nextParams = new URLSearchParams(searchParams);
    if (value === "all") {
      nextParams.set("status", "all");
    } else {
      nextParams.set("status", value);
    }
    setSearchParams(nextParams, { replace: true });
  }

  const departmentOptions = useMemo(
    () => Array.from(new Set(comparisons.map((comparison) => comparison.department).filter(Boolean))).sort(),
    [comparisons],
  );
  const filteredComparisons = useMemo(
    () =>
      comparisons.filter(
        (comparison) =>
          comparisonMatchesSearch(comparison, globalFilter) &&
          (departmentFilter === "all" || comparison.department === departmentFilter) &&
          (
            statusFilter === "all" ||
            (statusFilter === "in-review"
              ? ["submitted", "in-review"].includes(comparison.status)
              : comparison.status === statusFilter)
          ),
      ),
    [comparisons, departmentFilter, globalFilter, statusFilter],
  );
  const selectedComparisons = useMemo(
    () => comparisons.filter((comparison) => selectedComparisonIds.has(comparison.id)),
    [comparisons, selectedComparisonIds],
  );
  const allFilteredSelected = isAdmin && filteredComparisons.length > 0 && filteredComparisons.every((comparison) => selectedComparisonIds.has(comparison.id));

  useEffect(() => {
    const comparisonIds = new Set(comparisons.map((comparison) => comparison.id));
    setSelectedComparisonIds((current) => {
      const next = new Set([...current].filter((id) => comparisonIds.has(id)));
      return next.size === current.size ? current : next;
    });
  }, [comparisons]);

  function toggleComparisonSelection(comparisonId: string, checked: boolean) {
    setSelectedComparisonIds((current) => {
      const next = new Set(current);
      if (checked) {
        next.add(comparisonId);
      } else {
        next.delete(comparisonId);
      }
      return next;
    });
  }

  function toggleFilteredComparisons(checked: boolean) {
    setSelectedComparisonIds((current) => {
      const next = new Set(current);
      filteredComparisons.forEach((comparison) => {
        if (checked) {
          next.add(comparison.id);
        } else {
          next.delete(comparison.id);
        }
      });
      return next;
    });
  }

  async function handleBulkDeleteComparisons() {
    if (!isAdmin) return;
    if (!selectedComparisons.length) {
      toast.error("Select at least one comparison to delete.");
      return;
    }

    const confirmed = window.confirm(`Delete ${selectedComparisons.length} comparison${selectedComparisons.length === 1 ? "" : "s"}?`);
    if (!confirmed) return;

    try {
      await Promise.all(selectedComparisons.map((comparison) => deleteComparison(comparison.id, isDemo)));
      setSelectedComparisonIds(new Set());
      toast.success(`${selectedComparisons.length} comparison${selectedComparisons.length === 1 ? "" : "s"} deleted.`);
    } catch (error) {
      console.error(error);
      toast.error("Could not delete selected comparisons.");
    }
  }

  const columns = useMemo(
    () => {
      const comparisonColumns = [
      ...(isAdmin ? [
        columnHelper.display({
          id: "select",
          header: () => (
            <input
              type="checkbox"
              className="size-4 rounded border-outline-variant text-primary focus:ring-primary"
              checked={allFilteredSelected}
              onChange={(event) => toggleFilteredComparisons(event.target.checked)}
              aria-label="Select all filtered comparisons"
            />
          ),
          cell: (info) => (
            <input
              type="checkbox"
              className="size-4 rounded border-outline-variant text-primary focus:ring-primary"
              checked={selectedComparisonIds.has(info.row.original.id)}
              onChange={(event) => toggleComparisonSelection(info.row.original.id, event.target.checked)}
              aria-label={`Select ${info.row.original.requestId}`}
            />
          ),
        }),
      ] : []),
      columnHelper.accessor("requestId", {
        header: "ID",
        cell: (info) => <span className="font-semibold">{info.getValue()}</span>,
      }),
      columnHelper.accessor("title", {
        header: "Purchase Title",
        cell: (info) => (
          <div>
            <p className="font-semibold text-on-surface">{info.getValue()}</p>
            <p className="text-xs text-secondary">{info.row.original.productName}</p>
          </div>
        ),
      }),
      columnHelper.accessor("department", {
        header: "Department",
      }),
      columnHelper.accessor("createdByName", {
        header: "Created By",
      }),
      columnHelper.accessor((row) => row.vendors.length, {
        id: "vendors",
        header: "Vendors",
        cell: (info) => <span className="font-semibold">{info.getValue()}</span>,
      }),
      columnHelper.accessor("status", {
        header: "Status",
        cell: (info) => <StatusBadge status={info.getValue()} />,
      }),
      columnHelper.accessor("updatedAt", {
        header: "Updated",
        cell: (info) => shortDate(info.getValue()),
      }),
      columnHelper.display({
        id: "actions",
        header: "Actions",
        cell: (info) => (
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="icon" aria-label="Open documents" asChild>
              <Link to="/documents">
                <FolderOpen className="size-4" />
              </Link>
            </Button>
            <Button variant="secondary" size="sm" asChild>
              <Link to={`/comparisons/${info.row.original.id}`}>
                <Eye className="size-3" />
                View
              </Link>
            </Button>
            <Button
              variant="danger"
              size="sm"
              type="button"
              aria-label="Delete comparison"
              onClick={() => void handleDeleteComparison(info.row.original)}
            >
              <Trash2 className="size-3" />
              Delete
            </Button>
          </div>
        ),
      }),
    ];
      return comparisonColumns;
    },
    [allFilteredSelected, filteredComparisons, handleDeleteComparison, isAdmin, selectedComparisonIds],
  );

  const table = useReactTable({
    data: filteredComparisons,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });
  const visibleComparisons = table.getRowModel().rows.map((row) => row.original);

  return (
    <div className="space-y-6 pb-24 md:pb-0">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="min-w-0">
          <p className="text-sm text-secondary">Home / All Comparisons</p>
          <h1 className="text-3xl font-bold leading-tight text-on-surface sm:text-4xl">All Comparisons</h1>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button variant="secondary" type="button" className="w-full sm:w-auto" disabled={!visibleComparisons.length} onClick={() => exportComparisonsCsv(visibleComparisons)}>
            <Download className="size-4" />
            Export
          </Button>
          {profile?.role === "employee" ? (
            <Button className="w-full sm:w-auto" asChild>
              <Link to="/comparisons/new">
                <Plus className="size-4" />
                New Comparison
              </Link>
            </Button>
          ) : null}
        </div>
      </div>

      <Card className="p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative w-full lg:max-w-md">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-secondary" />
            <input
              className="focus-ring h-10 w-full rounded-md border border-outline-variant bg-white pl-9 pr-3 text-sm"
              value={globalFilter}
              onChange={(event) => setGlobalFilter(event.target.value)}
              placeholder="Search by ID, title, vendor, GST or PAN"
            />
          </div>
          <select
            className="h-10 w-full rounded-md border border-outline-variant bg-white px-3 text-sm text-secondary lg:w-auto"
            value={departmentFilter}
            onChange={(event) => setDepartmentFilter(event.target.value)}
            aria-label="Filter by department"
          >
            <option value="all">All Departments</option>
            {departmentOptions.map((department) => (
              <option key={department} value={department}>{department}</option>
            ))}
          </select>
          <select
            className="h-10 w-full rounded-md border border-outline-variant bg-white px-3 text-sm text-secondary lg:w-auto"
            value={statusFilter}
            onChange={(event) => updateStatusFilter(event.target.value as StatusFilter)}
            aria-label="Filter by status"
          >
            <option value="all">{filterLabels.all}</option>
            {statusOptions.map((status) => (
              <option key={status} value={status}>{statusLabels[status]}</option>
            ))}
          </select>
        </div>
      </Card>

      {isAdmin && selectedComparisons.length ? (
        <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-bold text-on-surface">
              {selectedComparisons.length} comparison{selectedComparisons.length === 1 ? "" : "s"} selected
            </p>
            <p className="text-xs text-secondary">Bulk delete is available for admin only.</p>
          </div>
          <Button type="button" variant="danger" size="sm" className="w-full sm:w-auto" onClick={() => void handleBulkDeleteComparisons()}>
            <Trash2 className="size-4" />
            Delete selected
          </Button>
        </Card>
      ) : null}

      <Card className="overflow-hidden">
        <div className="hidden overflow-x-auto lg:block">
          <table className="w-full min-w-[980px] border-collapse text-left text-sm">
            <thead className="bg-surface-container-low">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id} className="border-b border-outline-variant">
                  {headerGroup.headers.map((header) => (
                    <th
                      key={header.id}
                      className="px-4 py-3 text-xs font-bold uppercase text-secondary"
                      onClick={header.column.getToggleSortingHandler()}
                    >
                      {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row) => (
                <tr key={row.id} className="border-b border-outline-variant last:border-0 hover:bg-surface-bright">
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-4 py-3 align-middle">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))}
              {!table.getRowModel().rows.length ? (
                <tr>
                  <td colSpan={columns.length} className="px-4 py-10 text-center text-sm text-secondary">
                    No comparisons match the selected filters.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <div className="divide-y divide-outline-variant lg:hidden">
          {table.getRowModel().rows.map((row) => {
            const comparison = row.original;
            return (
              <div key={comparison.id} className="p-4 hover:bg-surface-bright">
                {isAdmin ? (
                  <label className="mb-3 flex items-center gap-2 text-xs font-semibold text-secondary">
                    <input
                      type="checkbox"
                      className="size-4 rounded border-outline-variant text-primary focus:ring-primary"
                      checked={selectedComparisonIds.has(comparison.id)}
                      onChange={(event) => toggleComparisonSelection(comparison.id, event.target.checked)}
                    />
                    Select comparison
                  </label>
                ) : null}
                <Link to={`/comparisons/${comparison.id}`} className="block">
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="break-words font-semibold">{comparison.title}</p>
                      <p className="break-all text-xs text-secondary">{comparison.requestId}</p>
                    </div>
                    <StatusBadge className="shrink-0" status={comparison.status} />
                  </div>
                  <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 text-sm">
                    <span className="text-secondary">Department</span>
                    <span className="min-w-0 break-words text-right">{comparison.department}</span>
                    <span className="text-secondary">Owner</span>
                    <span className="min-w-0 break-words text-right">{comparison.createdByName}</span>
                    <span className="text-secondary">Vendors</span>
                    <span className="text-right">{comparison.vendors.length}</span>
                  </div>
                </Link>
                <Button
                  variant="danger"
                  size="sm"
                  type="button"
                  className="mt-4 w-full"
                  onClick={() => void handleDeleteComparison(comparison)}
                >
                  <Trash2 className="size-3" />
                  Delete
                </Button>
              </div>
            );
          })}
          {!table.getRowModel().rows.length ? (
            <div className="p-8 text-center text-sm text-secondary">No comparisons match the selected filters.</div>
          ) : null}
        </div>

        <div className="flex flex-col gap-2 border-t border-outline-variant bg-surface-container-lowest px-4 py-3 text-sm text-secondary sm:flex-row sm:items-center sm:justify-between">
          <span>Showing {table.getRowModel().rows.length} of {comparisons.length} comparisons</span>
          <div className="flex items-center gap-2">
            <FileText className="size-4" />
            Role-based queue
          </div>
        </div>
      </Card>
    </div>
  );
}
