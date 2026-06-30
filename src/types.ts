export type Role = "employee" | "admin";

export type ComparisonStatus = "draft" | "submitted" | "in-review" | "active" | "accepted" | "denied";

export type DocumentCategory = "PI" | "Quotation" | "Signature" | "Attachment";

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  signature?: SignatureRecord;
  role: Role;
  department: string;
  createdAt: string;
}

export interface ProjectHead {
  id: string;
  name: string;
  email: string;
  department?: string;
}

export interface DocumentAsset {
  id: string;
  comparisonId?: string;
  vendorId?: string;
  name: string;
  category: DocumentCategory;
  contentType: string;
  size: number;
  url: string;
  storagePath?: string;
  uploadedBy: string;
  uploadedByName?: string;
  uploadedByRole?: Role;
  uploadedAt: string;
  comparisonTitle?: string;
  vendorName?: string;
}

export interface VendorQuote {
  id: string;
  vendorName: string;
  gstNumber: string;
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  basePrice: number;
  gstRate: number;
  deliveryCharges: number;
  finalAmount: number;
  deliveryTimelineDays: number;
  warrantyMonths: number;
  notes: string;
  documents: DocumentAsset[];
}

export interface SavedVendor {
  id: string;
  vendorName: string;
  gstNumber: string;
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  basePrice: number;
  gstRate: number;
  deliveryCharges: number;
  deliveryTimelineDays: number;
  warrantyMonths: number;
  notes: string;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface SignatureRecord {
  id: string;
  employeeName: string;
  timestamp: string;
  dataUrl: string;
  uploadedDocument?: DocumentAsset;
}

export interface ActivityLog {
  id: string;
  action: string;
  actorName: string;
  role: Role;
  timestamp: string;
  detail?: string;
}

export interface PurchaseComparison {
  id: string;
  requestId: string;
  title: string;
  department: string;
  projectHeads?: ProjectHead[];
  productName: string;
  quantity: number;
  description: string;
  requiredDate: string;
  notes: string;
  status: ComparisonStatus;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
  selectedVendorId?: string;
  decisionAt?: string;
  decisionBy?: string;
  decisionByName?: string;
  vendors: VendorQuote[];
  documents: DocumentAsset[];
  signature?: SignatureRecord;
  emailNotification?: {
    id: string;
    mailDocumentId?: string;
    subject: string;
    fromEmail: string;
    recipientEmails: string[];
    sentAt: string;
    status: "sent" | "queued" | "simulated" | "failed";
    error?: string;
  };
  activity: ActivityLog[];
}

export interface CommentThread {
  id: string;
  comparisonId: string;
  vendorId?: string;
  parentId?: string;
  body: string;
  createdBy: string;
  createdByName: string;
  role: Role;
  createdAt: string;
}

export interface ComparisonHighlights {
  lowestFinalAmountVendorId?: string;
  fastestDeliveryVendorId?: string;
  bestWarrantyVendorId?: string;
}

export interface VendorInsight {
  id: string;
  vendorName: string;
  gstNumber: string;
  contactPerson: string;
  email: string;
  phone: string;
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
  lastQuotedAt: string;
  categories: string[];
  trend: Array<{ month: string; amount: number }>;
}
