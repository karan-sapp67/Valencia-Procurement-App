import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { ComparisonHighlights, PurchaseComparison, VendorInsight, VendorQuote } from "../types";

const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PAN_PATTERN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const INDIAN_PHONE_PATTERN = /^[6-9]\d{9}$/;

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function currency(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);
}

export function shortDate(value: string) {
  if (!value) return "Not set";
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(value));
}

export function timeAgo(value: string) {
  const date = new Date(value).getTime();
  const diff = Date.now() - date;
  const minutes = Math.round(diff / 60000);
  if (minutes < 2) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days > 1 ? "s" : ""} ago`;
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function makeId(prefix = "id") {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}-${Date.now().toString(36)}`;
}

export function normalizeGstNumber(value: string) {
  return value.replace(/[^a-z0-9]/gi, "").toUpperCase().slice(0, 15);
}

export function isValidGstNumber(value: string) {
  const normalized = normalizeGstNumber(value);
  return GSTIN_PATTERN.test(normalized) || PAN_PATTERN.test(normalized);
}

export function normalizePhoneNumber(value: string) {
  const digits = value.replace(/\D/g, "");
  const withoutCountryCode = digits.length > 10 && digits.startsWith("91") ? digits.slice(2) : digits;
  return withoutCountryCode.slice(0, 10);
}

export function isValidPhoneNumber(value: string) {
  return INDIAN_PHONE_PATTERN.test(normalizePhoneNumber(value));
}

export function calculateFinalAmount(vendor: Pick<VendorQuote, "basePrice" | "gstRate" | "deliveryCharges">, quantity = 1) {
  const safeQuantity = Math.max(1, Number(quantity || 1));
  const subtotal = Number(vendor.basePrice || 0) * safeQuantity;
  const gst = subtotal * (Number(vendor.gstRate || 0) / 100);
  // User requested actual amount with decimals, no rounding
  return subtotal + gst + Number(vendor.deliveryCharges || 0);
}

export function getHighlights(vendors: VendorQuote[]): ComparisonHighlights {
  if (!vendors.length) return {};
  const withAmount = vendors.filter((vendor) => Number.isFinite(vendor.finalAmount) && vendor.finalAmount > 0);
  const withDelivery = vendors.filter((vendor) => Number.isFinite(vendor.deliveryTimelineDays) && vendor.deliveryTimelineDays > 0);
  const withWarranty = vendors.filter((vendor) => Number.isFinite(vendor.warrantyMonths) && vendor.warrantyMonths > 0);
  return {
    lowestFinalAmountVendorId: withAmount.sort((a, b) => a.finalAmount - b.finalAmount)[0]?.id,
    fastestDeliveryVendorId: withDelivery.sort((a, b) => a.deliveryTimelineDays - b.deliveryTimelineDays)[0]?.id,
    bestWarrantyVendorId: withWarranty.sort((a, b) => b.warrantyMonths - a.warrantyMonths)[0]?.id,
  };
}

export function flattenDocuments(comparisons: PurchaseComparison[]) {
  return comparisons.flatMap((comparison) => [
    ...comparison.documents.map((document) => ({
      ...document,
      comparisonTitle: comparison.title,
      uploadedByName: document.uploadedByName ?? comparison.createdByName,
    })),
    ...comparison.vendors.flatMap((vendor) =>
      vendor.documents.map((document) => ({
        ...document,
        vendorName: vendor.vendorName,
        comparisonTitle: comparison.title,
        uploadedByName: document.uploadedByName ?? comparison.createdByName,
      })),
    ),
    ...(comparison.signature?.uploadedDocument
      ? [{
          ...comparison.signature.uploadedDocument,
          comparisonTitle: comparison.title,
          uploadedByName: comparison.signature.uploadedDocument.uploadedByName ?? comparison.signature.employeeName ?? comparison.createdByName,
        }]
      : []),
  ]);
}

export function buildComparisonTrend(comparisons: PurchaseComparison[]) {
  const monthFormatter = new Intl.DateTimeFormat("en-IN", { month: "short" });
  const today = new Date();
  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth() - (5 - index), 1);
    return {
      key: `${date.getFullYear()}-${date.getMonth()}`,
      month: monthFormatter.format(date),
      comparisons: 0,
      documents: 0,
    };
  });

  comparisons.forEach((comparison) => {
    const date = new Date(comparison.createdAt || comparison.updatedAt);
    const key = `${date.getFullYear()}-${date.getMonth()}`;
    const bucket = months.find((month) => month.key === key);
    if (!bucket) return;
    bucket.comparisons += 1;
    bucket.documents +=
      comparison.documents.length +
      comparison.vendors.reduce((sum, vendor) => sum + vendor.documents.length, 0) +
      (comparison.signature?.uploadedDocument ? 1 : 0);
  });

  return months.map(({ key: _key, ...month }) => month);
}

function vendorInsightKey(vendor: Pick<VendorQuote, "vendorName" | "gstNumber">) {
  const nameKey = vendor.vendorName.trim().toLowerCase();
  const gstKey = vendor.gstNumber.trim().toLowerCase();
  if (nameKey && gstKey) return `${nameKey}::${gstKey}`;
  return gstKey || nameKey;
}

export function buildVendorInsights(comparisons: PurchaseComparison[]): VendorInsight[] {
  const byVendor = new Map<string, VendorQuote[]>();
  comparisons.forEach((comparison) => {
    comparison.vendors.forEach((vendor) => {
      const key = vendorInsightKey(vendor);
      if (!key) return;
      byVendor.set(key, [...(byVendor.get(key) ?? []), vendor]);
    });
  });

  return Array.from(byVendor.entries()).map(([id, quotes]) => {
    const sorted = [...quotes].sort((a, b) => a.finalAmount - b.finalAmount);
    const first = quotes[0];
    const total = quotes.reduce((sum, quote) => sum + quote.finalAmount, 0);
    return {
      id,
      vendorName: first.vendorName ?? "",
      gstNumber: first.gstNumber ?? "",
      contactPerson: first.contactPerson ?? "",
      email: first.email ?? "",
      phone: first.phone ?? "",
      address: first.address ?? "",
      basePrice: first.basePrice ?? 0,
      gstRate: first.gstRate ?? 0,
      deliveryCharges: first.deliveryCharges ?? 0,
      deliveryTimelineDays: first.deliveryTimelineDays ?? 0,
      warrantyMonths: first.warrantyMonths ?? 0,
      notes: first.notes ?? "",
      totalQuotes: quotes.length,
      averageAmount: total / Math.max(quotes.length, 1),
      bestAmount: sorted[0]?.finalAmount ?? 0,
      lastQuotedAt: new Date().toISOString(),
      categories: Array.from(new Set(comparisons.filter((comparison) =>
        comparison.vendors.some((vendor) => vendor.id === first.id || vendorInsightKey(vendor) === id),
      ).map((comparison) => comparison.productName))),
      trend: quotes.slice(0, 6).map((quote, index) => ({
        month: ["Jan", "Feb", "Mar", "Apr", "May", "Jun"][index] ?? `Q${index + 1}`,
        amount: quote.finalAmount,
      })),
    };
  });
}

function csvCell(value: string | number | undefined) {
  const text = String(value ?? "");
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function downloadTextFile(filename: string, content: string, contentType: string) {
  const blob = new Blob([content], { type: contentType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function exportComparisonsCsv(comparisons: PurchaseComparison[], filename = "procuretrack-comparisons.csv") {
  const headers = ["Request ID", "Title", "Product", "Quantity", "Department", "Created By", "Status", "Vendors", "Documents", "Updated"];
  const lines = comparisons.map((comparison) =>
    [
      comparison.requestId,
      comparison.title,
      comparison.productName,
      comparison.quantity,
      comparison.department,
      comparison.createdByName,
      comparison.status,
      comparison.vendors.length,
      comparison.documents.length + comparison.vendors.reduce((sum, vendor) => sum + vendor.documents.length, 0),
      shortDate(comparison.updatedAt),
    ].map(csvCell).join(","),
  );
  downloadTextFile(filename, [headers.map(csvCell).join(","), ...lines].join("\n"), "text/csv;charset=utf-8");
}

export function exportVendorMatrixCsv(vendors: VendorQuote[], quantity = 1, filename = "vendor-comparison.csv") {
  const headers = ["Criteria", ...vendors.map((vendor) => vendor.vendorName)];
  const safeQuantity = Math.max(1, Number(quantity || 1));
  const rows = [
    ["GST / PAN", ...vendors.map((vendor) => vendor.gstNumber || "GST / PAN pending")],
    ["Quantity", ...vendors.map(() => safeQuantity)],
    ["Unit Base Price", ...vendors.map((vendor) => vendor.basePrice)],
    ["GST / TDS Rate", ...vendors.map((vendor) => `${vendor.gstRate}%`)],
    ["Delivery Charges", ...vendors.map((vendor) => vendor.deliveryCharges)],
    ["Final Amount", ...vendors.map((vendor) => calculateFinalAmount(vendor, safeQuantity))],
    ["Delivery Time", ...vendors.map((vendor) => `${vendor.deliveryTimelineDays} days`)],
    ["Warranty", ...vendors.map((vendor) => `${vendor.warrantyMonths} months`)],
    ["Documents", ...vendors.map((vendor) => vendor.documents.map((document) => document.name).join("; ") || "No files")],
    ["Notes", ...vendors.map((vendor) => vendor.notes || "No notes")],
  ];
  downloadTextFile(filename, [headers.map(csvCell).join(","), ...rows.map((row) => row.map(csvCell).join(","))].join("\n"), "text/csv;charset=utf-8");
}

function escapeHtml(value: string | number | undefined) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function exportVendorMatrixPdf(vendors: VendorQuote[], quantity = 1, selectedVendorId?: string) {
  const reportWindow = window.open("", "_blank");
  if (!reportWindow) return;
  const safeQuantity = Math.max(1, Number(quantity || 1));
  const pricedVendors = vendors.map((vendor) => ({
    ...vendor,
    finalAmount: calculateFinalAmount(vendor, safeQuantity),
  }));

  const tableRows = [
    ["Quantity", ...pricedVendors.map(() => safeQuantity)],
    ["Unit Base Price", ...pricedVendors.map((vendor) => currency(vendor.basePrice))],
    ["GST / TDS", ...pricedVendors.map((vendor) => `${vendor.gstRate}%`)],
    ["Delivery Charges", ...pricedVendors.map((vendor) => currency(vendor.deliveryCharges))],
    ["Final Amount", ...pricedVendors.map((vendor) => currency(vendor.finalAmount))],
    ["Delivery Time", ...pricedVendors.map((vendor) => `${vendor.deliveryTimelineDays} days`)],
    ["Warranty", ...pricedVendors.map((vendor) => `${vendor.warrantyMonths} months`)],
    ["Documents", ...pricedVendors.map((vendor) => vendor.documents.map((document) => document.name).join(", ") || "No files")],
    ["Notes", ...pricedVendors.map((vendor) => vendor.notes || "No notes")],
  ];

  reportWindow.document.write(`
    <!doctype html>
    <html>
      <head>
        <title>Vendor comparison table</title>
        <style>
          @page { size: landscape; margin: 12mm; }
          * { box-sizing: border-box; }
          body { font-family: Inter, Arial, sans-serif; color: #191c1e; margin: 24px; }
          header { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; margin-bottom: 18px; }
          h1 { margin: 0 0 4px; font-size: 24px; }
          p { margin: 0; color: #515f74; font-size: 12px; }
          button { border: 1px solid #c3c6d7; border-radius: 6px; background: #fff; color: #344563; cursor: pointer; font-weight: 700; padding: 9px 12px; }
          table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 12px; }
          th, td { border: 1px solid #c3c6d7; padding: 9px; text-align: left; vertical-align: top; word-break: break-word; }
          th { background: #f2f4f6; font-size: 12px; }
          th:first-child, td:first-child { width: 150px; color: #344563; font-weight: 700; text-transform: uppercase; }
          .selected { background: #fff0ea; }
          small { color: #515f74; font-weight: 400; }
          @media print {
            body { margin: 0; }
            button { display: none; }
          }
        </style>
      </head>
      <body>
        <header>
          <div>
            <h1>Vendor Comparison Table</h1>
            <p>Quantity: ${escapeHtml(safeQuantity)} - Generated ${escapeHtml(shortDate(new Date().toISOString()))}</p>
          </div>
          <button onclick="window.print()">Export as PDF</button>
        </header>
        <table>
          <thead>
            <tr>
              <th>Criteria</th>
              ${pricedVendors.map((vendor) => `
                <th class="${vendor.id === selectedVendorId ? "selected" : ""}">
                  ${escapeHtml(vendor.vendorName)}
                  <br />
                  <small>${escapeHtml(vendor.gstNumber || "GST / PAN pending")}</small>
                </th>
              `).join("")}
            </tr>
          </thead>
          <tbody>
            ${tableRows.map((row) => `
              <tr>
                ${row.map((cell, index) => `
                  <td class="${index > 0 && pricedVendors[index - 1]?.id === selectedVendorId ? "selected" : ""}">${escapeHtml(cell)}</td>
                `).join("")}
              </tr>
            `).join("")}
          </tbody>
        </table>
        <script>
          window.addEventListener("load", () => window.setTimeout(() => window.print(), 250));
        </script>
      </body>
    </html>
  `);
  reportWindow.document.close();
}

export function printComparisonReport(comparison: PurchaseComparison) {
  const reportWindow = window.open("", "_blank");
  if (!reportWindow) return;
  const safeQuantity = Math.max(1, Number(comparison.quantity || 1));
  const pricedVendors = comparison.vendors.map((vendor) => ({
    ...vendor,
    finalAmount: calculateFinalAmount(vendor, safeQuantity),
  }));

  const tableRows = [
    ["Quantity", ...pricedVendors.map(() => safeQuantity)],
    ["Unit Base Price", ...pricedVendors.map((vendor) => currency(vendor.basePrice))],
    ["GST / TDS", ...pricedVendors.map((vendor) => `${vendor.gstRate}%`)],
    ["Delivery Charges", ...pricedVendors.map((vendor) => currency(vendor.deliveryCharges))],
    ["Final Amount", ...pricedVendors.map((vendor) => currency(vendor.finalAmount))],
    ["Delivery Time", ...pricedVendors.map((vendor) => `${vendor.deliveryTimelineDays} days`)],
    ["Warranty", ...pricedVendors.map((vendor) => `${vendor.warrantyMonths} months`)],
    ["Documents", ...pricedVendors.map((vendor) => vendor.documents.map((document) => document.name).join(", ") || "No files")],
    ["Notes", ...pricedVendors.map((vendor) => vendor.notes || "No notes")],
  ];

  reportWindow.document.write(`
    <!doctype html>
    <html>
      <head>
        <title>${escapeHtml(comparison.requestId)} export</title>
        <style>
          body { font-family: Inter, Arial, sans-serif; color: #191c1e; margin: 32px; }
          h1 { margin: 0 0 4px; font-size: 26px; }
          p { margin: 4px 0; color: #515f74; }
          table { width: 100%; border-collapse: collapse; margin-top: 24px; font-size: 13px; }
          th, td { border: 1px solid #c3c6d7; padding: 10px; text-align: left; vertical-align: top; }
          th { background: #f2f4f6; }
          .meta { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 24px; margin-top: 18px; }
          .meta strong { color: #191c1e; }
          @media print { body { margin: 18mm; } button { display: none; } }
        </style>
      </head>
      <body>
        <h1>${escapeHtml(comparison.title)}</h1>
        <p>${escapeHtml(comparison.requestId)} - ${escapeHtml(comparison.productName)}</p>
        <div class="meta">
          <p><strong>Department:</strong> ${escapeHtml(comparison.department)}</p>
          <p><strong>Quantity:</strong> ${escapeHtml(safeQuantity)}</p>
          <p><strong>Status:</strong> ${escapeHtml(comparison.status)}</p>
          <p><strong>Created by:</strong> ${escapeHtml(comparison.createdByName)}</p>
          <p><strong>Required:</strong> ${escapeHtml(shortDate(comparison.requiredDate))}</p>
        </div>
        <table>
          <thead>
            <tr>
              <th>Criteria</th>
              ${pricedVendors.map((vendor) => `<th>${escapeHtml(vendor.vendorName)}<br><small>${escapeHtml(vendor.gstNumber || "GST / PAN pending")}</small></th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${tableRows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`).join("")}
          </tbody>
        </table>
        <script>
          window.addEventListener("load", () => {
            window.print();
          });
        </script>
      </body>
    </html>
  `);
  reportWindow.document.close();
}
