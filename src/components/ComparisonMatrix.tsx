import { Award, Bolt, Download, FileText, ShieldCheck, TrendingDown } from "lucide-react";
import type { DocumentAsset, VendorQuote } from "../types";
import { cn, currency, exportVendorMatrixPdf, getHighlights } from "../lib/utils";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";

const rows = [
  { key: "quantity", label: "Quantity" },
  { key: "basePrice", label: "Unit Base Price" },
  { key: "gstRate", label: "GST / TDS" },
  { key: "deliveryCharges", label: "Delivery Charges" },
  { key: "finalAmount", label: "Final Amount" },
  { key: "deliveryTimelineDays", label: "Delivery Time" },
  { key: "warrantyMonths", label: "Warranty" },
  { key: "documents", label: "Documents" },
  { key: "notes", label: "Notes" },
] as const;

function cellContent(
  vendor: VendorQuote,
  key: (typeof rows)[number]["key"],
  isBest: boolean,
  quantity: number,
  emptyLabel?: string,
  onPreviewDocument?: (document: DocumentAsset) => void,
) {
  if (key === "quantity") return quantity;
  if (key === "basePrice") return Number(vendor.basePrice) <= 0 ? "₹0" : currency(vendor.basePrice);
  if (key === "gstRate") return Number(vendor.gstRate) <= 0 ? "0%" : `${vendor.gstRate}%`;
  if (key === "deliveryCharges") return Number(vendor.deliveryCharges) <= 0 ? "₹0" : currency(vendor.deliveryCharges);
  if (key === "finalAmount") {
    if (Number(vendor.finalAmount) <= 0) return "₹0";
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-bold">{currency(vendor.finalAmount)}</span>
        {isBest ? (
          <Badge variant="green">
            <TrendingDown className="size-3" />
            Lowest
          </Badge>
        ) : null}
      </div>
    );
  }
  if (key === "deliveryTimelineDays") {
    if (Number(vendor.deliveryTimelineDays) <= 0) return "0 days";
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span>{vendor.deliveryTimelineDays} days</span>
        {isBest ? (
          <Badge variant="blue">
            <Bolt className="size-3" />
            Fastest
          </Badge>
        ) : null}
      </div>
    );
  }
  if (key === "warrantyMonths") {
    if (Number(vendor.warrantyMonths) <= 0) return "0 months";
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span>{vendor.warrantyMonths} months</span>
        {isBest ? (
          <Badge variant="green">
            <ShieldCheck className="size-3" />
            Best
          </Badge>
        ) : null}
      </div>
    );
  }
  if (key === "documents") {
    return (
      <div className="flex flex-wrap gap-2">
        {vendor.documents.length ? (
          vendor.documents.map((document) => (
            onPreviewDocument ? (
              <Button key={document.id} type="button" variant="secondary" size="sm" onClick={() => onPreviewDocument(document)}>
                <FileText className="size-3" />
                {document.category}
              </Button>
            ) : (
              <Button key={document.id} variant="secondary" size="sm" asChild>
                <a href={document.url} target="_blank" rel="noreferrer">
                  <FileText className="size-3" />
                  {document.category}
                </a>
              </Button>
            )
          ))
        ) : (
          <span className="text-secondary">No files</span>
        )}
      </div>
    );
  }
  return vendor.notes || "No notes";
}

export function ComparisonMatrix({
  vendors,
  selectedVendorId,
  quantity = 1,
  emptyLabel,
  onPreviewDocument,
}: {
  vendors: VendorQuote[];
  selectedVendorId?: string;
  quantity?: number;
  emptyLabel?: string;
  onPreviewDocument?: (document: DocumentAsset) => void;
}) {
  const highlights = getHighlights(vendors);
  const safeQuantity = Math.max(1, Number(quantity || 1));

  if (!vendors.length) {
    return (
      <div className="rounded-lg border border-dashed border-outline-variant bg-white p-8 text-center text-secondary">
        Add vendors to generate the comparison matrix.
      </div>
    );
  }

  return (
    <div className="w-full max-w-full overflow-hidden rounded-lg border border-outline-variant bg-white">
      <div className="space-y-3 p-3 lg:hidden">
        {vendors.map((vendor) => {
          const isSelected = vendor.id === selectedVendorId;
          return (
            <div
              key={vendor.id}
              className={cn(
                "rounded-lg border border-outline-variant bg-white p-3",
                isSelected && "border-primary bg-secondary-container/10 ring-1 ring-primary/20",
              )}
            >
              <div className="mb-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="break-words text-base font-bold text-on-surface">{vendor.vendorName || "Unnamed vendor"}</p>
                  <p className="mt-1 break-all text-xs text-secondary">{vendor.gstNumber || "GST / PAN pending"}</p>
                </div>
                {isSelected ? (
                  <Badge variant="blue">
                    <Award className="size-3" />
                    Selected
                  </Badge>
                ) : null}
              </div>

              <div className="divide-y divide-outline-variant text-sm">
                {rows.map((row) => {
                  const isBest = (!selectedVendorId || vendor.id === selectedVendorId) && (
                    (row.key === "finalAmount" && vendor.id === highlights.lowestFinalAmountVendorId) ||
                    (row.key === "deliveryTimelineDays" && vendor.id === highlights.fastestDeliveryVendorId) ||
                    (row.key === "warrantyMonths" && vendor.id === highlights.bestWarrantyVendorId)
                  );
                  return (
                    <div key={row.key} className="grid grid-cols-[96px_minmax(0,1fr)] gap-3 py-3 sm:grid-cols-[112px_minmax(0,1fr)]">
                      <span className="text-xs font-bold uppercase text-secondary">{row.label}</span>
                      <div className={cn("min-w-0 break-words text-on-surface", isBest && "font-semibold")}>
                        {cellContent(vendor, row.key, isBest, safeQuantity, emptyLabel, onPreviewDocument)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <div className="data-grid hidden max-w-full overflow-x-auto lg:block">
        <table className="w-full min-w-[860px] border-collapse text-left text-sm">
          <thead className="sticky top-0 z-20 bg-surface">
            <tr className="border-b border-outline-variant">
              <th className="sticky left-0 z-30 w-52 bg-surface px-4 py-4 text-xs font-bold uppercase text-secondary">
                Criteria
              </th>
              {vendors.map((vendor) => (
                <th
                  key={vendor.id}
                  className={cn(
                    "min-w-64 border-l border-outline-variant px-4 py-4 align-top transition-colors",
                    vendor.id === selectedVendorId && "bg-primary-container/5",
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="break-words text-lg font-bold text-on-surface">{vendor.vendorName || "Unnamed vendor"}</div>
                      <div className="mt-1 break-all text-xs font-medium text-secondary">{vendor.gstNumber || "GST / PAN pending"}</div>
                    </div>
                    {vendor.id === selectedVendorId ? (
                      <Badge variant="blue">
                        <Award className="size-3" />
                        Selected
                      </Badge>
                    ) : null}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key} className="border-b border-outline-variant last:border-b-0 hover:bg-surface-bright">
                <td className="sticky left-0 z-10 bg-white px-4 py-4 text-xs font-bold uppercase text-secondary">
                  {row.label}
                </td>
                {vendors.map((vendor) => {
                  const isBest = (!selectedVendorId || vendor.id === selectedVendorId) && (
                    (row.key === "finalAmount" && vendor.id === highlights.lowestFinalAmountVendorId) ||
                    (row.key === "deliveryTimelineDays" && vendor.id === highlights.fastestDeliveryVendorId) ||
                    (row.key === "warrantyMonths" && vendor.id === highlights.bestWarrantyVendorId)
                  );
                  return (
                    <td
                      key={`${vendor.id}-${row.key}`}
                      className={cn(
                        "border-l border-outline-variant px-4 py-4 text-on-surface transition-colors",
                        vendor.id === selectedVendorId && "bg-primary-container/5",
                      )}
                    >
                      {cellContent(vendor, row.key, isBest, safeQuantity, emptyLabel, onPreviewDocument)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-col gap-3 border-t border-outline-variant bg-surface-container-lowest px-4 py-3 text-xs text-secondary sm:flex-row sm:items-center sm:justify-between">
        <span>Smart highlights compare landed amount, delivery speed, and warranty term.</span>
        <Button type="button" variant="secondary" size="sm" className="w-full sm:w-auto" onClick={() => exportVendorMatrixPdf(vendors, safeQuantity, selectedVendorId)}>
          <Download className="size-3" />
          Export As PDF
        </Button>
      </div>
    </div>
  );
}
