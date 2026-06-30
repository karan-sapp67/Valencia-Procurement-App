import { useEffect, useMemo, useState } from "react";
import { BarChart3, Pencil, Plus, Search, Store, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../features/auth/AuthProvider";
import { deleteSavedVendor, saveComparison, saveSavedVendor, savedVendorIdentityMatches, useComparisons, useSavedVendors } from "../lib/dataService";
import { buildVendorInsights, currency, isValidGstNumber, isValidPhoneNumber, makeId, shortDate } from "../lib/utils";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { SavedVendorDialog } from "../components/SavedVendorDialog";
import type { PurchaseComparison, SavedVendor, VendorInsight, VendorQuote } from "../types";

const PAGE_SIZE_OPTIONS = [10, 15, 20, 50, 100];
type VendorSourceFilter = "all" | "saved" | "quoted";

interface VendorRow {
  key: string;
  vendorName: string;
  gstNumber: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  basePrice: number;
  gstRate: number;
  deliveryCharges: number;
  deliveryTimelineDays: number;
  warrantyMonths: number;
  notes: string;
  totalQuotes: number;
  averageAmount: number;
  bestAmount: number;
  lastQuotedAt?: string;
  categories: string[];
  saved?: SavedVendor;
}

function mergeRows(savedVendors: SavedVendor[], insights: VendorInsight[]): VendorRow[] {
  const rows: VendorRow[] = [];
  const consumedInsightIds = new Set<string>();

  savedVendors.forEach((vendor) => {
    const insight = insights.find((item) => !consumedInsightIds.has(item.id) && savedVendorIdentityMatches(vendor, item));
    if (insight) consumedInsightIds.add(insight.id);
    rows.push({
      key: vendor.id,
      vendorName: vendor.vendorName,
      gstNumber: vendor.gstNumber || insight?.gstNumber || "",
      contactPerson: vendor.contactPerson || insight?.contactPerson || "",
      phone: vendor.phone || insight?.phone || "",
      email: vendor.email || insight?.email || "",
      address: vendor.address || insight?.address || "",
      basePrice: vendor.basePrice || insight?.basePrice || 0,
      gstRate: vendor.gstRate || insight?.gstRate || 0,
      deliveryCharges: vendor.deliveryCharges || insight?.deliveryCharges || 0,
      deliveryTimelineDays: vendor.deliveryTimelineDays || insight?.deliveryTimelineDays || 0,
      warrantyMonths: vendor.warrantyMonths || insight?.warrantyMonths || 0,
      notes: vendor.notes || insight?.notes || "",
      totalQuotes: insight?.totalQuotes ?? 0,
      averageAmount: insight?.averageAmount ?? 0,
      bestAmount: insight?.bestAmount ?? 0,
      lastQuotedAt: insight?.lastQuotedAt,
      categories: insight?.categories ?? [],
      saved: vendor,
    });
  });

  insights
    .filter((insight) => !consumedInsightIds.has(insight.id))
    .forEach((insight) => {
      rows.push({
        key: insight.id,
        vendorName: insight.vendorName,
        gstNumber: insight.gstNumber,
        contactPerson: insight.contactPerson,
        phone: insight.phone,
        email: insight.email,
        address: insight.address,
        basePrice: insight.basePrice,
        gstRate: insight.gstRate,
        deliveryCharges: insight.deliveryCharges,
        deliveryTimelineDays: insight.deliveryTimelineDays,
        warrantyMonths: insight.warrantyMonths,
        notes: insight.notes,
        totalQuotes: insight.totalQuotes,
        averageAmount: insight.averageAmount,
        bestAmount: insight.bestAmount,
        lastQuotedAt: insight.lastQuotedAt,
        categories: insight.categories,
      });
    });

  return rows.sort((a, b) => a.vendorName.localeCompare(b.vendorName));
}

function rowMatchesQuote(row: VendorRow, vendor: VendorQuote) {
  return savedVendorIdentityMatches(row, vendor);
}

function rowHasCompleteSavedVendorDetails(row: VendorRow) {
  return (
    row.vendorName.trim() !== "" &&
    isValidGstNumber(row.gstNumber) &&
    row.contactPerson.trim() !== "" &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email.trim()) &&
    isValidPhoneNumber(row.phone) &&
    row.address.trim() !== ""
  );
}

function rowToSavedVendor(row: VendorRow, profileName: string, profileId: string, now: string): SavedVendor {
  return {
    id: "",
    vendorName: row.vendorName.trim(),
    gstNumber: row.gstNumber.trim(),
    contactPerson: row.contactPerson.trim(),
    email: row.email.trim(),
    phone: row.phone.trim(),
    address: row.address.trim(),
    basePrice: row.basePrice,
    gstRate: row.gstRate,
    deliveryCharges: row.deliveryCharges,
    deliveryTimelineDays: row.deliveryTimelineDays,
    warrantyMonths: row.warrantyMonths,
    notes: row.notes.trim(),
    createdBy: profileId,
    createdByName: profileName,
    createdAt: now,
    updatedAt: now,
  };
}

function removeVendorRowsFromComparison(
  comparison: PurchaseComparison,
  selectedRows: VendorRow[],
  actorName: string,
  timestamp: string,
): PurchaseComparison | undefined {
  const removedVendors = comparison.vendors.filter((vendor) =>
    selectedRows.some((row) => rowMatchesQuote(row, vendor)),
  );
  if (!removedVendors.length) return undefined;

  const removedVendorIds = new Set(removedVendors.map((vendor) => vendor.id));
  const nextComparison: PurchaseComparison = {
    ...comparison,
    vendors: comparison.vendors.filter((vendor) => !removedVendorIds.has(vendor.id)),
    selectedVendorId: comparison.selectedVendorId && removedVendorIds.has(comparison.selectedVendorId)
      ? undefined
      : comparison.selectedVendorId,
    updatedAt: timestamp,
    activity: [
      {
        id: makeId("act"),
        action: "Vendor deleted",
        actorName,
        role: "admin" as const,
        timestamp,
        detail: `${removedVendors.length} vendor quote${removedVendors.length === 1 ? "" : "s"} removed from history.`,
      },
      ...comparison.activity,
    ],
  };

  return nextComparison;
}

export default function VendorsPage() {
  const { profile, isDemo } = useAuth();
  const { comparisons } = useComparisons(profile, isDemo);
  const { vendors: savedVendors } = useSavedVendors(profile, isDemo);
  const insights = useMemo(() => buildVendorInsights(comparisons), [comparisons]);
  const rows = useMemo(() => mergeRows(savedVendors, insights), [insights, savedVendors]);
  const [query, setQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState<VendorSourceFilter>("all");
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingVendor, setEditingVendor] = useState<SavedVendor | undefined>();
  const [selectedVendorKeys, setSelectedVendorKeys] = useState<Set<string>>(() => new Set());
  const [autoSavingVendorKeys, setAutoSavingVendorKeys] = useState<Set<string>>(() => new Set());
  const [bulkCompareOpen, setBulkCompareOpen] = useState(false);
  const isAdmin = profile?.role === "admin";

  const filtered = rows.filter((row) =>
    [row.vendorName, row.gstNumber, row.contactPerson, row.email, row.phone, ...row.categories]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase()) &&
    (sourceFilter === "all" || (sourceFilter === "saved" ? Boolean(row.saved) : !row.saved)),
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const paginatedRows = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const selectedRows = useMemo(
    () => rows.filter((row) => selectedVendorKeys.has(row.key)),
    [rows, selectedVendorKeys],
  );
  const selectedSavedRows = selectedRows.filter((row) => row.saved);
  const allPageSelected = isAdmin && paginatedRows.length > 0 && paginatedRows.every((row) => selectedVendorKeys.has(row.key));
  const quotedRowsReadyToSave = useMemo(
    () => rows.filter((row) => !row.saved && rowHasCompleteSavedVendorDetails(row)),
    [rows],
  );

  useEffect(() => {
    setPage(1);
  }, [pageSize, query, sourceFilter]);

  useEffect(() => {
    const rowKeys = new Set(rows.map((row) => row.key));
    setSelectedVendorKeys((current) => {
      const next = new Set([...current].filter((key) => rowKeys.has(key)));
      return next.size === current.size ? current : next;
    });
  }, [rows]);

  useEffect(() => {
    if (!selectedRows.length) {
      setBulkCompareOpen(false);
    }
  }, [selectedRows.length]);

  useEffect(() => {
    if (!profile || !quotedRowsReadyToSave.length) return;

    const rowsToSave = quotedRowsReadyToSave.filter((row) => !autoSavingVendorKeys.has(row.key));
    if (!rowsToSave.length) return;

    setAutoSavingVendorKeys((current) => new Set([...current, ...rowsToSave.map((row) => row.key)]));

    const now = new Date().toISOString();
    void Promise.all(
      rowsToSave.map((row) =>
        saveSavedVendor(rowToSavedVendor(row, profile.displayName, profile.uid, now), isDemo),
      ),
    ).catch((error) => {
      console.error(error);
      toast.error("Could not automatically save quoted vendors.");
    });
  }, [autoSavingVendorKeys, isDemo, profile, quotedRowsReadyToSave]);

  function openCreateDialog() {
    setEditingVendor(undefined);
    setDialogOpen(true);
  }

  function openEditDialog(vendor: SavedVendor) {
    setEditingVendor(vendor);
    setDialogOpen(true);
  }

  function toggleVendorSelection(key: string, checked: boolean) {
    setSelectedVendorKeys((current) => {
      const next = new Set(current);
      if (checked) {
        next.add(key);
      } else {
        next.delete(key);
      }
      return next;
    });
  }

  function toggleCurrentPageSelection(checked: boolean) {
    setSelectedVendorKeys((current) => {
      const next = new Set(current);
      paginatedRows.forEach((row) => {
        if (checked) {
          next.add(row.key);
        } else {
          next.delete(row.key);
        }
      });
      return next;
    });
  }

  async function handleBulkDelete() {
    if (!isAdmin || !profile) return;
    if (!selectedRows.length) {
      toast.error("Select at least one vendor to delete.");
      return;
    }

    const confirmed = window.confirm(
      `Delete ${selectedRows.length} selected vendor${selectedRows.length === 1 ? "" : "s"} from Vendor History? ` +
      "This removes saved vendor records and removes matching vendor quotes from comparisons.",
    );
    if (!confirmed) return;

    try {
      const timestamp = new Date().toISOString();
      const updatedComparisons = comparisons
        .map((comparison) => removeVendorRowsFromComparison(comparison, selectedRows, profile.displayName, timestamp))
        .filter((comparison): comparison is PurchaseComparison => Boolean(comparison));

      await Promise.all([
        ...selectedSavedRows.map((row) => deleteSavedVendor(row.saved!.id, isDemo)),
        ...updatedComparisons.map((comparison) => saveComparison(comparison, isDemo)),
      ]);
      setSelectedVendorKeys(new Set());
      toast.success(`${selectedRows.length} vendor${selectedRows.length === 1 ? "" : "s"} deleted from history.`);
    } catch (error) {
      console.error(error);
      toast.error("Could not delete selected vendors.");
    }
  }

  function handleBulkCompare() {
    if (!isAdmin) return;
    if (selectedRows.length < 2) {
      toast.error("Select at least two vendors to compare.");
      return;
    }
    setBulkCompareOpen(true);
  }

  return (
    <div className="min-w-0 max-w-full space-y-6 overflow-x-hidden pb-24 md:pb-0">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="min-w-0">
          <p className="text-sm text-secondary">Vendor management</p>
          <h1 className="text-3xl font-bold leading-tight text-on-surface sm:text-4xl">Vendor History</h1>
          <p className="mt-1 break-words text-sm text-secondary">
            Search vendors, inspect past quotations, and add reusable vendors for new comparisons.
          </p>
        </div>
        {profile ? (
          <Button onClick={openCreateDialog} className="w-full sm:w-auto">
            <Plus className="size-4" />
            Add Vendor
          </Button>
        ) : null}
      </div>

      <Card className="p-4">
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_180px_160px] lg:items-center">
          <div className="relative w-full">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-secondary" />
            <input
              className="focus-ring h-10 w-full rounded-md border border-outline-variant bg-white pl-9 pr-3 text-sm"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search vendors, GST, PAN, contact, or category"
            />
          </div>
          <select
            className="focus-ring h-10 w-full rounded-md border border-outline-variant bg-white px-3 text-sm text-secondary"
            value={sourceFilter}
            onChange={(event) => setSourceFilter(event.target.value as VendorSourceFilter)}
            aria-label="Filter vendor source"
          >
            <option value="all">All vendors</option>
            <option value="saved">Saved only</option>
            <option value="quoted">Quoted only</option>
          </select>
          <select
            className="focus-ring h-10 w-full rounded-md border border-outline-variant bg-white px-3 text-sm text-secondary"
            value={pageSize}
            onChange={(event) => setPageSize(Number(event.target.value))}
            aria-label="Vendors per page"
          >
            {PAGE_SIZE_OPTIONS.map((size) => (
              <option key={size} value={size}>{size} per page</option>
            ))}
          </select>
        </div>
      </Card>

      {isAdmin && selectedRows.length ? (
        <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-bold text-on-surface">
              {selectedRows.length} vendor{selectedRows.length === 1 ? "" : "s"} selected
            </p>
            <p className="text-xs text-secondary">
              {selectedSavedRows.length} saved record{selectedSavedRows.length === 1 ? "" : "s"} · {selectedRows.length - selectedSavedRows.length} quoted history
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Button type="button" variant="secondary" size="sm" onClick={handleBulkCompare}>
              <BarChart3 className="size-4" />
              Compare
            </Button>
            <Button type="button" variant="danger" size="sm" onClick={() => void handleBulkDelete()}>
              <Trash2 className="size-4" />
              Delete
            </Button>
          </div>
        </Card>
      ) : null}

      {isAdmin && bulkCompareOpen && selectedRows.length ? (
        <Card className="overflow-hidden">
          <div className="flex flex-col gap-2 border-b border-outline-variant px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-headline-sm font-semibold">Bulk Vendor Comparison</h2>
              <p className="text-xs text-secondary">{selectedRows.length} selected vendors</p>
            </div>
            <Button type="button" variant="secondary" size="sm" onClick={() => setBulkCompareOpen(false)}>
              Close
            </Button>
          </div>
          <div className="hidden max-w-full overflow-hidden xl:block">
            <table className="w-full table-fixed border-collapse text-left text-sm">
              <colgroup>
                <col className="w-[23%]" />
                <col className="w-[14%]" />
                <col className="w-[18%]" />
                <col className="w-[8%]" />
                <col className="w-[13%]" />
                <col className="w-[12%]" />
                <col className="w-[12%]" />
              </colgroup>
              <thead className="bg-surface-container-low">
                <tr className="border-b border-outline-variant">
                  <th className="px-4 py-3 text-xs font-bold uppercase text-secondary">Vendor</th>
                  <th className="px-4 py-3 text-xs font-bold uppercase text-secondary">GST / PAN</th>
                  <th className="px-4 py-3 text-xs font-bold uppercase text-secondary">Contact</th>
                  <th className="px-4 py-3 text-xs font-bold uppercase text-secondary">Quotes</th>
                  <th className="px-4 py-3 text-xs font-bold uppercase text-secondary">Best Amount</th>
                  <th className="px-4 py-3 text-xs font-bold uppercase text-secondary">Last quoted</th>
                  <th className="px-4 py-3 text-xs font-bold uppercase text-secondary">Source</th>
                </tr>
              </thead>
              <tbody>
                {selectedRows.map((row) => (
                  <tr key={`compare-${row.key}`} className="border-b border-outline-variant last:border-0">
                    <td className="break-words px-4 py-3 font-semibold">{row.vendorName}</td>
                    <td className="break-all px-4 py-3 text-xs text-secondary">{row.gstNumber || "-"}</td>
                    <td className="break-words px-4 py-3 text-xs text-secondary">{row.contactPerson || row.email || row.phone || "-"}</td>
                    <td className="px-4 py-3 font-semibold">{row.totalQuotes}</td>
                    <td className="px-4 py-3 text-tertiary">{row.bestAmount ? currency(row.bestAmount) : "-"}</td>
                    <td className="px-4 py-3 text-xs text-secondary">{row.lastQuotedAt ? shortDate(row.lastQuotedAt) : "-"}</td>
                    <td className="px-4 py-3 text-xs text-secondary">{row.saved ? "Saved" : "Quoted only"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="divide-y divide-outline-variant xl:hidden">
            {selectedRows.map((row) => (
              <div key={`compare-mobile-${row.key}`} className="space-y-3 p-4">
                <div>
                  <p className="font-semibold">{row.vendorName}</p>
                  <p className="break-all text-xs text-secondary">{row.gstNumber || "GST / PAN not set"}</p>
                </div>
                <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 text-sm">
                  <span className="text-secondary">Contact</span>
                  <span className="min-w-0 break-words text-right">{row.contactPerson || row.email || row.phone || "-"}</span>
                  <span className="text-secondary">Quotes</span>
                  <span className="text-right font-semibold">{row.totalQuotes}</span>
                  <span className="text-secondary">Best</span>
                  <span className="min-w-0 break-words text-right text-tertiary">{row.bestAmount ? currency(row.bestAmount) : "-"}</span>
                  <span className="text-secondary">Source</span>
                  <span className="text-right">{row.saved ? "Saved" : "Quoted only"}</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      <Card className="overflow-hidden">
        <div className="hidden max-w-full overflow-hidden xl:block">
          <table className="w-full table-fixed border-collapse text-left text-sm">
            <colgroup>
              {isAdmin ? <col className="w-[3%]" /> : null}
              <col className={isAdmin ? "w-[29%]" : "w-[31%]"} />
              <col className="w-[12%]" />
              <col className="w-[17%]" />
              <col className="w-[7%]" />
              <col className="w-[13%]" />
              <col className="w-[10%]" />
              <col className={isAdmin ? "w-[9%]" : "w-[10%]"} />
            </colgroup>
            <thead className="bg-surface-container-low">
              <tr className="border-b border-outline-variant">
                {isAdmin ? (
                  <th className="w-10 px-2 py-3">
                    <input
                      type="checkbox"
                      className="size-4 rounded border-outline-variant text-primary focus:ring-primary"
                      checked={allPageSelected}
                      onChange={(event) => toggleCurrentPageSelection(event.target.checked)}
                      aria-label="Select all vendors on this page"
                    />
                  </th>
                ) : null}
                <th className="px-2 py-3 text-xs font-bold uppercase text-secondary 2xl:px-4">Vendor</th>
                <th className="px-2 py-3 text-xs font-bold uppercase text-secondary 2xl:px-4">GST / PAN</th>
                <th className="px-2 py-3 text-xs font-bold uppercase text-secondary 2xl:px-4">Contact</th>
                <th className="px-2 py-3 text-xs font-bold uppercase text-secondary 2xl:px-4">Quotes</th>
                <th className="px-2 py-3 text-xs font-bold uppercase text-secondary 2xl:px-4">Best Amount</th>
                <th className="px-2 py-3 text-xs font-bold uppercase text-secondary 2xl:px-4">Last quoted</th>
                <th className="px-2 py-3 text-right text-xs font-bold uppercase text-secondary 2xl:px-4">Actions</th>
              </tr>
            </thead>
            <tbody>
              {paginatedRows.map((row) => (
                <tr key={row.key} className="border-b border-outline-variant last:border-0 hover:bg-surface-bright">
                  {isAdmin ? (
                    <td className="px-2 py-3 align-middle">
                      <input
                        type="checkbox"
                        className="size-4 rounded border-outline-variant text-primary focus:ring-primary"
                        checked={selectedVendorKeys.has(row.key)}
                        onChange={(event) => toggleVendorSelection(row.key, event.target.checked)}
                        aria-label={`Select ${row.vendorName}`}
                      />
                    </td>
                  ) : null}
                  <td className="px-2 py-3 align-middle 2xl:px-4">
                    <div className="flex min-w-0 items-center gap-2 2xl:gap-3">
                      <div className="grid size-9 shrink-0 place-items-center rounded-md bg-secondary-container text-primary">
                        <Store className="size-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="break-words font-semibold text-on-surface">{row.vendorName}</p>
                        {row.categories.length ? (
                          <p className="line-clamp-2 break-words text-xs text-secondary">{row.categories.slice(0, 3).join(", ")}</p>
                        ) : (
                          <p className="text-xs text-secondary">{row.saved ? "Saved vendor" : "Quoted in comparisons"}</p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="break-all px-2 py-3 align-middle text-xs text-secondary 2xl:px-4">{row.gstNumber || "—"}</td>
                  <td className="px-2 py-3 align-middle text-xs text-secondary 2xl:px-4">
                    {row.contactPerson || row.email || row.phone ? (
                      <div className="min-w-0 space-y-0.5">
                        {row.contactPerson ? <p className="break-words font-semibold text-on-surface">{row.contactPerson}</p> : null}
                        {row.email ? <p className="break-all">{row.email}</p> : null}
                        {row.phone ? <p>{row.phone}</p> : null}
                      </div>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-2 py-3 align-middle font-semibold 2xl:px-4">{row.totalQuotes}</td>
                  <td className="break-words px-2 py-3 align-middle text-tertiary 2xl:px-4">
                    {row.bestAmount ? currency(row.bestAmount) : "—"}
                  </td>
                  <td className="px-2 py-3 align-middle text-xs text-secondary 2xl:px-4">
                    {row.lastQuotedAt ? shortDate(row.lastQuotedAt) : "—"}
                  </td>
                  <td className="px-2 py-3 align-middle 2xl:px-4">
                    <div className="flex justify-end gap-2">
                      {row.saved ? (
                        <Button variant="secondary" size="sm" className="px-2 2xl:px-3" aria-label={`Edit ${row.vendorName}`} onClick={() => openEditDialog(row.saved!)}>
                          <Pencil className="size-3" />
                          <span className="hidden 2xl:inline">Edit</span>
                        </Button>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          className="px-2 2xl:px-3"
                          aria-label={`Save ${row.vendorName}`}
                          onClick={() =>
                            openEditDialog({
                              id: "",
                              vendorName: row.vendorName,
                              gstNumber: row.gstNumber,
                              contactPerson: row.contactPerson,
                              email: row.email,
                              phone: row.phone,
                              address: row.address,
                              basePrice: row.basePrice,
                              gstRate: row.gstRate,
                              deliveryCharges: row.deliveryCharges,
                              deliveryTimelineDays: row.deliveryTimelineDays,
                              warrantyMonths: row.warrantyMonths,
                              notes: row.notes,
                              createdBy: profile?.uid ?? "",
                              createdByName: profile?.displayName ?? "",
                              createdAt: new Date().toISOString(),
                              updatedAt: new Date().toISOString(),
                            } as SavedVendor)
                          }
                        >
                          <Plus className="size-3" />
                          <span className="hidden 2xl:inline">Save</span>
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!filtered.length ? (
                <tr>
                  <td colSpan={isAdmin ? 8 : 7} className="px-4 py-10 text-center text-sm text-secondary">
                    No vendors yet. Use “Add Vendor” to save one for reuse.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <div className="divide-y divide-outline-variant xl:hidden">
          {paginatedRows.map((row) => (
            <div key={row.key} className="space-y-3 p-4">
              <div className="flex items-start justify-between gap-3">
                {isAdmin ? (
                  <input
                    type="checkbox"
                    className="mt-1 size-4 shrink-0 rounded border-outline-variant text-primary focus:ring-primary"
                    checked={selectedVendorKeys.has(row.key)}
                    onChange={(event) => toggleVendorSelection(row.key, event.target.checked)}
                    aria-label={`Select ${row.vendorName}`}
                  />
                ) : null}
                <div className="min-w-0">
                  <p className="break-words font-semibold">{row.vendorName}</p>
                  <p className="break-all text-xs text-secondary">{row.gstNumber || "GST / PAN not set"}</p>
                </div>
                {row.saved ? (
                  <Button variant="secondary" size="sm" className="shrink-0" onClick={() => openEditDialog(row.saved!)}>
                    <Pencil className="size-3" />
                    Edit
                  </Button>
                ) : null}
              </div>
              <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 text-sm">
                <span className="text-secondary">Contact</span>
                <span className="min-w-0 break-words text-right">{row.contactPerson || "—"}</span>
                <span className="text-secondary">Quotes</span>
                <span className="text-right font-semibold">{row.totalQuotes}</span>
                <span className="text-secondary">Best</span>
                <span className="min-w-0 break-words text-right text-tertiary">
                  {row.bestAmount ? currency(row.bestAmount) : "—"}
                </span>
              </div>
            </div>
          ))}
          {!filtered.length ? (
            <div className="p-8 text-center text-sm text-secondary">
              No vendors yet. Use “Add Vendor” to save one for reuse.
            </div>
          ) : null}
        </div>
        <div className="flex flex-col gap-3 border-t border-outline-variant bg-surface-container-lowest px-4 py-3 text-sm text-secondary sm:flex-row sm:items-center sm:justify-between">
          <span>
            Showing {filtered.length ? (currentPage - 1) * pageSize + 1 : 0}-{Math.min(currentPage * pageSize, filtered.length)} of {filtered.length} vendors
          </span>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={currentPage <= 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={currentPage >= pageCount}
              onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      </Card>

      {profile ? (
        <SavedVendorDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          profile={profile}
          isDemo={isDemo}
          vendor={editingVendor}
          showQuoteFields={false}
        />
      ) : null}
    </div>
  );
}
