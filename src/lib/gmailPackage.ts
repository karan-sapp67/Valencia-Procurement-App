import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import comparisonLetterheadFooterUrl from "../assets/comparison-letterhead-footer.jpg?url";
import comparisonLetterheadHeaderUrl from "../assets/comparison-letterhead-header.jpg?url";
import type { DocumentAsset, PurchaseComparison, UserProfile } from "../types";
import { MANDATORY_CC_RECIPIENTS } from "./projectHeads";
import { calculateFinalAmount, currency, flattenDocuments, shortDate } from "./utils";

const LETTERHEAD_HEADER = { width: 1414, height: 248 };
const LETTERHEAD_FOOTER = { width: 1414, height: 176 };

type PdfBrandImages = {
  footer: string;
  header: string;
};

let pdfBrandImagesPromise: Promise<PdfBrandImages> | undefined;

function sanitizeFileName(value: string) {
  return value.replace(/[<>:"/\\|?*\x00-\x1f]/g, "-").replace(/\s+/g, " ").trim() || "document";
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = sanitizeFileName(filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function documentAttachmentName(document: DocumentAsset) {
  const label = [document.vendorName, document.category].filter(Boolean).join(" - ");
  return sanitizeFileName(label ? `${label} - ${document.name}` : document.name);
}

function pdfCurrency(value: number) {
  return `INR ${new Intl.NumberFormat("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(Number.isFinite(value) ? value : 0)}`;
}

async function imageUrlToDataUrl(url: string) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("Could not load comparison letterhead image.");
  }

  const blob = await response.blob();
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read comparison letterhead image."));
    reader.readAsDataURL(blob);
  });
}

function getPdfBrandImages() {
  pdfBrandImagesPromise ??= Promise.all([
    imageUrlToDataUrl(comparisonLetterheadHeaderUrl),
    imageUrlToDataUrl(comparisonLetterheadFooterUrl),
  ]).then(([header, footer]) => ({ footer, header }));

  return pdfBrandImagesPromise;
}

function getPdfPageMetrics(pdf: jsPDF) {
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const headerHeight = pageWidth * (LETTERHEAD_HEADER.height / LETTERHEAD_HEADER.width);
  const footerHeight = pageWidth * (LETTERHEAD_FOOTER.height / LETTERHEAD_FOOTER.width);
  const sideMargin = 40;

  return {
    contentBottom: pageHeight - footerHeight - 22,
    contentTop: headerHeight + 24,
    footerHeight,
    headerHeight,
    pageHeight,
    pageWidth,
    sideMargin,
  };
}

function drawLetterhead(pdf: jsPDF, images: PdfBrandImages) {
  const { footerHeight, headerHeight, pageHeight, pageWidth } = getPdfPageMetrics(pdf);
  pdf.addImage(images.header, "JPEG", 0, 0, pageWidth, headerHeight);
  pdf.addImage(images.footer, "JPEG", 0, pageHeight - footerHeight, pageWidth, footerHeight);
}

function drawLetterheadOnEveryPage(pdf: jsPDF, images: PdfBrandImages) {
  const pageCount = pdf.getNumberOfPages();
  for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
    pdf.setPage(pageNumber);
    drawLetterhead(pdf, images);
  }
}

async function getComparisonLetterheadImages() {
  try {
    return await getPdfBrandImages();
  } catch (error) {
    console.error(error);
    return undefined;
  }
}

function buildVendorComparisonCards(comparison: PurchaseComparison) {
  const safeQuantity = Math.max(1, Number(comparison.quantity || 1));
  const pricedVendors = comparison.vendors.map((vendor) => ({
    ...vendor,
    finalAmount: calculateFinalAmount(vendor, safeQuantity),
  }));
  const bestValue = pricedVendors.length ? Math.min(...pricedVendors.map((vendor) => vendor.finalAmount)) : 0;

  return pricedVendors.flatMap((vendor, index) => {
    const isBestValue = vendor.finalAmount === bestValue;
    const documentNames = vendor.documents.map((document) => document.name).join(", ") || "No quotation uploaded";
    return [
      `VENDOR ${index + 1}: ${vendor.vendorName}${isBestValue ? " | BEST VALUE" : ""}`,
      "----------------------------------------",
      `GST / PAN Number: ${vendor.gstNumber || "Not provided"}`,
      `Contact: ${vendor.contactPerson || "Not provided"}`,
      `Email: ${vendor.email || "Not provided"}`,
      `Phone: ${vendor.phone || "Not provided"}`,
      `Unit Base Price: ${currency(vendor.basePrice)}`,
      `GST / TDS: ${vendor.gstRate}%`,
      `Delivery Charges: ${currency(vendor.deliveryCharges)}`,
      `Final Amount: ${currency(vendor.finalAmount)}`,
      `Delivery Time: ${vendor.deliveryTimelineDays} days`,
      `Warranty: ${vendor.warrantyMonths} months`,
      `Quotation Files: ${documentNames}`,
      `Notes: ${vendor.notes || "No notes"}`,
      "",
    ];
  });
}

export function comparisonPdfFileName(comparison: PurchaseComparison) {
  return sanitizeFileName(`${comparison.requestId} - ${comparison.title} - Vendor Comparison.pdf`);
}

async function buildComparisonContentPdfBlob(comparison: PurchaseComparison) {
  const pdf = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const letterheadImages = await getComparisonLetterheadImages();
  const metrics = getPdfPageMetrics(pdf);
  const safeQuantity = Math.max(1, Number(comparison.quantity || 1));
  const pricedVendors = comparison.vendors.map((vendor) => ({
    ...vendor,
    finalAmount: calculateFinalAmount(vendor, safeQuantity),
  }));
  const projectLeads = comparison.projectHeads?.map((projectHead) => `${projectHead.name} (${projectHead.email})`).join(", ") || "Not selected";
  const titleY = metrics.contentTop;
  const metaStartY = titleY + 20;
  const tableStartY = titleY + 82;

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(18);
  pdf.text(comparison.title, metrics.sideMargin, titleY);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(10);
  pdf.text(`${comparison.requestId} | ${comparison.productName}`, metrics.sideMargin, metaStartY);
  pdf.text(`Department: ${comparison.department}`, metrics.sideMargin, metaStartY + 18);
  pdf.text(`Quantity: ${safeQuantity}`, 260, metaStartY + 18);
  pdf.text(`Required Date: ${shortDate(comparison.requiredDate)}`, 390, metaStartY + 18);
  pdf.text(`Submitted By: ${comparison.createdByName}`, metrics.sideMargin, metaStartY + 36);
  pdf.text(`Project Lead(s): ${projectLeads}`, 260, metaStartY + 36, { maxWidth: 520 });

  const rows = [
    ["Quantity", ...pricedVendors.map(() => String(safeQuantity))],
    ["Unit Base Price", ...pricedVendors.map((vendor) => pdfCurrency(vendor.basePrice))],
    ["GST / TDS", ...pricedVendors.map((vendor) => `${vendor.gstRate}%`)],
    ["Delivery Charges", ...pricedVendors.map((vendor) => pdfCurrency(vendor.deliveryCharges))],
    ["Final Amount", ...pricedVendors.map((vendor) => pdfCurrency(vendor.finalAmount))],
    ["Delivery Time", ...pricedVendors.map((vendor) => `${vendor.deliveryTimelineDays} days`)],
    ["Warranty", ...pricedVendors.map((vendor) => `${vendor.warrantyMonths} months`)],
    ["Quotation Documents", ...pricedVendors.map((vendor) => vendor.documents.map((document) => document.name).join(", ") || "No files")],
    ["Notes", ...pricedVendors.map((vendor) => vendor.notes || "No notes")],
  ];

  autoTable(pdf, {
    startY: tableStartY,
    head: [["Criteria", ...pricedVendors.map((vendor) => `${vendor.vendorName}\n${vendor.gstNumber || "GST / PAN pending"}`)]],
    body: rows,
    theme: "grid",
    margin: {
      top: metrics.contentTop,
      right: metrics.sideMargin,
      bottom: metrics.footerHeight + 22,
      left: metrics.sideMargin,
    },
    styles: {
      font: "helvetica",
      fontSize: 8,
      cellPadding: 6,
      lineColor: [195, 198, 215],
      lineWidth: 0.5,
      valign: "top",
    },
    headStyles: {
      fillColor: [242, 244, 246],
      textColor: [25, 28, 30],
      fontStyle: "bold",
    },
    columnStyles: {
      0: { fontStyle: "bold", textColor: [52, 69, 99], cellWidth: 120 },
    },
  });

  const finalY = (pdf as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 320;
  if (comparison.description || comparison.notes) {
    const noteText = [comparison.description, comparison.notes].filter(Boolean).join("\n\n");
    const noteLines = pdf.splitTextToSize(noteText, metrics.pageWidth - metrics.sideMargin * 2) as string[];
    let noteTitleY = finalY + 28;
    if (noteTitleY + 16 + noteLines.length * 12 > metrics.contentBottom) {
      pdf.addPage();
      noteTitleY = metrics.contentTop;
    }

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(10);
    pdf.text("Purchase Notes", metrics.sideMargin, noteTitleY);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.text(noteLines, metrics.sideMargin, noteTitleY + 16);
  }

  if (letterheadImages) {
    drawLetterheadOnEveryPage(pdf, letterheadImages);
  }

  return pdf.output("blob");
}

export async function buildComparisonPdfBlob(comparison: PurchaseComparison) {
  return buildComparisonContentPdfBlob(comparison);
}

export async function downloadComparisonPdf(comparison: PurchaseComparison) {
  downloadBlob(await buildComparisonPdfBlob(comparison), comparisonPdfFileName(comparison));
}

async function downloadDocument(document: DocumentAsset) {
  const response = await fetch(document.url);
  if (!response.ok) {
    throw new Error(`Could not download ${document.name}`);
  }
  const blob = await response.blob();
  downloadBlob(blob, documentAttachmentName(document));
}

export async function prepareGmailAttachmentFiles(comparison: PurchaseComparison) {
  const pdfFileName = comparisonPdfFileName(comparison);
  downloadBlob(await buildComparisonPdfBlob(comparison), pdfFileName);

  const documents = flattenDocuments([comparison]);
  const results = await Promise.allSettled(documents.map((document) => downloadDocument(document)));

  return {
    pdfFileName,
    downloadedDocuments: documents.filter((_, index) => results[index]?.status === "fulfilled"),
    failedDocuments: documents.filter((_, index) => results[index]?.status === "rejected"),
  };
}

function buildCompactVendorSummary(comparison: PurchaseComparison) {
  const safeQuantity = Math.max(1, Number(comparison.quantity || 1));
  const pricedVendors = comparison.vendors.map((vendor) => ({
    ...vendor,
    finalAmount: calculateFinalAmount(vendor, safeQuantity),
  }));
  const bestValue = pricedVendors.length ? Math.min(...pricedVendors.map((vendor) => vendor.finalAmount)) : 0;

  return pricedVendors.map((vendor, index) => {
    const bestValueLabel = vendor.finalAmount === bestValue ? " | BEST VALUE" : "";
    return `${index + 1}. ${vendor.vendorName}${bestValueLabel} - ${currency(vendor.finalAmount)}`;
  });
}

function uniqueEmails(emails: Array<string | undefined>) {
  return Array.from(new Set(emails.map((email) => email?.trim().toLowerCase()).filter((email): email is string => Boolean(email))));
}

function buildGmailComposePayload(comparison: PurchaseComparison, employee: UserProfile, compact = false) {
  const recipients = uniqueEmails(comparison.projectHeads?.map((projectHead) => projectHead.email) ?? []).join(",");
  const ccRecipients = uniqueEmails(MANDATORY_CC_RECIPIENTS.map((recipient) => recipient.email)).join(",");
  const projectLeads = comparison.projectHeads?.map((projectHead) => `${projectHead.name} (${projectHead.email})`).join(", ") || "Not selected";
  const mandatoryCc = MANDATORY_CC_RECIPIENTS.map((recipient) => `${recipient.name} (${recipient.email})`).join(", ");
  const documents = flattenDocuments([comparison]);
  const subject = comparison.title;
  const sharedIntro = [
    "Hello,",
    "",
    "Please review the attached purchase comparison PDF and vendor quotation documents.",
    "",
    `Purchase Title: ${comparison.title}`,
    `Request ID: ${comparison.requestId}`,
    `Department: ${comparison.department}`,
    `Product / Service: ${comparison.productName}`,
    `Quantity: ${comparison.quantity}`,
    `Required Date: ${shortDate(comparison.requiredDate)}`,
    `Submitted By: ${employee.displayName} (${employee.email})`,
    `Project Lead(s): ${projectLeads}`,
    `CC: ${mandatoryCc}`,
  ];
  const attachmentList = [
    "Attachments to include:",
    `- ${comparisonPdfFileName(comparison)}`,
    ...(documents.length ? documents.map((document) => `- ${documentAttachmentName(document)}`) : ["- No quotation documents were uploaded"]),
  ];
  const body = [
    ...sharedIntro,
    "",
    compact ? "Vendor Summary:" : "Vendor Comparison Cards:",
    "",
    ...(compact ? buildCompactVendorSummary(comparison) : buildVendorComparisonCards(comparison)),
    "",
    ...attachmentList,
    "",
    "Please review and reply with approval or remarks.",
    "",
    "Regards,",
    employee.displayName,
  ].join("\n");

  return { body, ccRecipients, recipients, subject };
}

function encodeMailtoRecipients(recipients: string) {
  return recipients
    .split(",")
    .map((recipient) => encodeURIComponent(recipient.trim()))
    .filter(Boolean)
    .join(",");
}

export function buildGmailComposeTargets(comparison: PurchaseComparison, employee: UserProfile) {
  const { body, ccRecipients, recipients, subject } = buildGmailComposePayload(comparison, employee);
  const gmailAppQuery = new URLSearchParams({ to: recipients, cc: ccRecipients, subject, body }).toString();
  const webUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(recipients)}&cc=${encodeURIComponent(ccRecipients)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const mailtoUrl = `mailto:${encodeMailtoRecipients(recipients)}?cc=${encodeURIComponent(ccRecipients)}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  return {
    webUrl,
    iosAppUrl: `googlegmail:///co?${gmailAppQuery}`,
    androidIntentUrl: mailtoUrl,
    mailtoUrl,
  };
}

export function buildMobileGmailComposeTargets(comparison: PurchaseComparison, employee: UserProfile) {
  const { body, ccRecipients, recipients, subject } = buildGmailComposePayload(comparison, employee, true);
  const gmailAppQuery = new URLSearchParams({ to: recipients, cc: ccRecipients, subject, body }).toString();
  const mailtoUrl = `mailto:${encodeMailtoRecipients(recipients)}?cc=${encodeURIComponent(ccRecipients)}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  return {
    iosAppUrl: `googlegmail:///co?${gmailAppQuery}`,
    mailtoUrl,
  };
}

export function buildGmailComposeUrl(comparison: PurchaseComparison, employee: UserProfile) {
  return buildGmailComposeTargets(comparison, employee).webUrl;
}
