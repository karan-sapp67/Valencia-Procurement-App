import { useEffect, useMemo, useRef, useState } from "react";
import { useForm, type FieldErrors } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowLeft, ArrowRight, Bookmark, Copy, Plus, Save, Search, Send, Trash2, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../features/auth/AuthProvider";
import { calculateFinalAmount, cn, isValidGstNumber, isValidPhoneNumber, makeId } from "../lib/utils";
import { saveComparison, saveSavedVendor, savedVendorIdentityMatches, useSavedVendors } from "../lib/dataService";
import {
  DEPARTMENT_OPTIONS,
  PROJECT_HEAD_OPTIONS,
  canManuallySelectProjectHeads,
  getProjectHeadsForDepartment,
  isAllowedDepartment,
  safeDepartment,
} from "../lib/projectHeads";
import type { DocumentAsset, PurchaseComparison, SavedVendor, SignatureRecord, VendorQuote } from "../types";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Field, Input, Label, Select, Textarea } from "../components/ui/field";
import { Badge } from "../components/ui/badge";
import { FileDropzone } from "../components/FileDropzone";
import { SignaturePad } from "../components/SignaturePad";
import { ComparisonMatrix } from "../components/ComparisonMatrix";
import { DocumentPreviewDialog } from "../components/DocumentPreviewDialog";
import { VendorFormFields } from "../components/VendorFormFields";
import { SavedVendorPicker } from "../components/SavedVendorPicker";
import { SavedVendorDialog } from "../components/SavedVendorDialog";
import { noSpinnerNumberProps } from "../lib/inputHelpers";

const purchaseSchema = z.object({
  title: z.string().min(3, "Purchase title is required"),
  department: z.string().refine((department) => Boolean(isAllowedDepartment(department)), "Select a valid department"),
  productName: z.string().min(2, "Product or service is required"),
  quantity: z.number().min(1),
  description: z.string().min(10, "Description should explain the requirement"),
  requiredDate: z.string().min(1, "Required date is required"),
  notes: z.string().optional(),
});

type PurchaseForm = z.infer<typeof purchaseSchema>;
type VendorIssueKey = "gstNumber" | "phone" | "basePrice" | "deliveryCharges" | "deliveryTimelineDays";
type ComparisonAutosaveDraft = {
  formValues?: Partial<PurchaseForm>;
  vendors?: VendorQuote[];
  documents?: DocumentAsset[];
  signature?: SignatureRecord;
  step?: number;
  draftId?: string;
  requestId?: string;
  selectedProjectHeadIds?: string[];
  updatedAt?: string;
};

const AUTOSAVE_KEY = "procuretrack-autosave";
const AUTOSAVE_DELAY_MS = 900;

const purchaseFieldLabels: Record<keyof PurchaseForm, string> = {
  title: "Purchase Title",
  department: "Department",
  productName: "Product / Service Name",
  quantity: "Quantity",
  description: "Description",
  requiredDate: "Required Date",
  notes: "Notes",
};

function isVendorComplete(vendor: VendorQuote) {
  return (
    vendor.vendorName.trim() !== "" &&
    isValidGstNumber(vendor.gstNumber) &&
    vendor.contactPerson.trim() !== "" &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(vendor.email.trim()) &&
    isValidPhoneNumber(vendor.phone) &&
    vendor.address.trim() !== "" &&
    Number(vendor.basePrice) > 0 &&
    Number((vendor.basePrice).toFixed(2)) === vendor.basePrice &&
    Number(vendor.gstRate) >= 0 &&
    Number(vendor.deliveryCharges) >= 0 &&
    Number(vendor.deliveryTimelineDays) > 0 &&
    Number(vendor.deliveryTimelineDays) <= 365 &&
    Number(vendor.warrantyMonths) >= 0
  );
}

const blankVendor = (index = 1): VendorQuote => ({
  id: makeId("vendor"),
  vendorName: "",
  gstNumber: "",
  contactPerson: "",
  email: "",
  phone: "",
  address: "",
  basePrice: 0,
  gstRate: 0,
  deliveryCharges: 0,
  finalAmount: 0,
  deliveryTimelineDays: 0,
  warrantyMonths: 0,
  notes: "",
  documents: [],
});

function readAutosavedDraft(): ComparisonAutosaveDraft | null {
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY);
    if (!raw) return null;
    const draft = JSON.parse(raw) as ComparisonAutosaveDraft;
    return draft && typeof draft === "object" ? draft : null;
  } catch (error) {
    console.warn("Could not read autosaved comparison draft.", error);
    return null;
  }
}

function restoredStep(step: unknown) {
  const parsed = Number(step);
  return Number.isFinite(parsed) ? Math.min(3, Math.max(1, parsed)) : 1;
}

function restoredVendors(vendors: unknown) {
  return Array.isArray(vendors) && vendors.length ? (vendors as VendorQuote[]) : [blankVendor(1), blankVendor(2)];
}

export default function CreateComparisonPage() {
  const { profile, isDemo } = useAuth();
  const { vendors: savedVendors } = useSavedVendors(profile, isDemo);
  const navigate = useNavigate();
  const [initialAutosave] = useState(() => readAutosavedDraft());
  const initialFormValues = initialAutosave?.formValues;
  const [step, setStep] = useState(() => restoredStep(initialAutosave?.step));
  const [vendors, setVendors] = useState<VendorQuote[]>(() => restoredVendors(initialAutosave?.vendors));
  const [documents, setDocuments] = useState<DocumentAsset[]>(() =>
    Array.isArray(initialAutosave?.documents) ? initialAutosave.documents : [],
  );
  const [previewDocument, setPreviewDocument] = useState<DocumentAsset | null>(null);
  const [signature, setSignature] = useState<SignatureRecord | undefined>(initialAutosave?.signature ?? profile?.signature);
  const [showVendorErrors, setShowVendorErrors] = useState(false);
  const [showFormErrors, setShowFormErrors] = useState(false);
  const [showSignatureError, setShowSignatureError] = useState(false);
  const [projectHeadMenuOpen, setProjectHeadMenuOpen] = useState(false);
  const [projectHeadSearch, setProjectHeadSearch] = useState("");
  const [selectedProjectHeadIds, setSelectedProjectHeadIds] = useState<string[]>(() =>
    Array.isArray(initialAutosave?.selectedProjectHeadIds) ? initialAutosave.selectedProjectHeadIds : [],
  );
  const [submitting, setSubmitting] = useState(false);
  const [savedVendorDialogOpen, setSavedVendorDialogOpen] = useState(false);
  const projectHeadFieldRef = useRef<HTMLDivElement | null>(null);
  const lastAutosaveSnapshotRef = useRef("");
  const [draftId] = useState(() => initialAutosave?.draftId || makeId("cmp"));
  const [requestId] = useState(() =>
    initialAutosave?.requestId || `CMP-${new Date().getFullYear()}-${String(Math.floor(100 + Math.random() * 899))}`,
  );

  const {
    register,
    handleSubmit,
    getValues,
    watch,
    trigger,
    formState: { errors },
  } = useForm<PurchaseForm>({
    resolver: zodResolver(purchaseSchema),
    defaultValues: {
      title: initialFormValues?.title ?? "",
      department: safeDepartment(initialFormValues?.department ?? profile?.department),
      productName: initialFormValues?.productName ?? "",
      quantity: Math.max(1, Number(initialFormValues?.quantity || 1)),
      description: initialFormValues?.description ?? "",
      requiredDate: initialFormValues?.requiredDate ?? "",
      notes: initialFormValues?.notes ?? "",
    },
  });

  const formValues = watch();
  const selectedDepartment = formValues.department;
  const previousDepartmentRef = useRef(selectedDepartment);
  const quantity = Math.max(1, Number(formValues.quantity || 1));
  const manualProjectHeadSelection = canManuallySelectProjectHeads(selectedDepartment);
  const automaticProjectHeads = useMemo(() => getProjectHeadsForDepartment(selectedDepartment), [selectedDepartment]);
  const automaticProjectHeadIds = useMemo(() => automaticProjectHeads.map((projectHead) => projectHead.id), [automaticProjectHeads]);
  const selectedProjectHeads = useMemo(
    () => PROJECT_HEAD_OPTIONS.filter((projectHead) => selectedProjectHeadIds.includes(projectHead.id)),
    [selectedProjectHeadIds],
  );
  const activeProjectHeads = manualProjectHeadSelection ? selectedProjectHeads : automaticProjectHeads;
  const filteredProjectHeads = useMemo(() => {
    const search = projectHeadSearch.trim().toLowerCase();
    if (!search) return PROJECT_HEAD_OPTIONS;
    return PROJECT_HEAD_OPTIONS.filter((projectHead) =>
      [projectHead.name, projectHead.email, projectHead.department]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(search)),
    );
  }, [projectHeadSearch]);
  const vendorIssues = useMemo(() => {
    const issues = new Map<string, Partial<Record<VendorIssueKey, string>>>();
    vendors.forEach((vendor, index) => {
      const next: Partial<Record<VendorIssueKey, string>> = {};
      if (!isValidGstNumber(vendor.gstNumber)) {
        next.gstNumber = `Vendor ${index + 1}: enter a valid GSTIN or PAN.`;
      }
      if (!isValidPhoneNumber(vendor.phone)) {
        next.phone = `Vendor ${index + 1}: enter a valid 10-digit mobile number or +91 number.`;
      }
      if (Number(vendor.basePrice) <= 0) {
        next.basePrice = `Vendor ${index + 1}: unit base price must be greater than 0.`;
      } else if (Number((vendor.basePrice).toFixed(2)) !== vendor.basePrice) {
        next.basePrice = `Vendor ${index + 1}: unit base price can have at most 2 decimal places.`;
      }
      if (Number(vendor.deliveryCharges) < 0) {
        next.deliveryCharges = `Vendor ${index + 1}: delivery charges cannot be negative.`;
      }
      if (Number(vendor.deliveryTimelineDays) <= 0 || Number(vendor.deliveryTimelineDays) > 365) {
        next.deliveryTimelineDays = `Vendor ${index + 1}: delivery timeline must be between 1 and 365 days.`;
      }
      if (Object.keys(next).length) issues.set(vendor.id, next);
    });
    return issues;
  }, [vendors]);
  const hasVendorIssues = vendorIssues.size > 0;
  const allVendorsComplete = useMemo(() => vendors.every(isVendorComplete), [vendors]);
  const purchaseErrorMessages = Object.entries(errors)
    .map(([field, error]) => `${purchaseFieldLabels[field as keyof PurchaseForm] ?? field}: ${error?.message ?? "Please check this field."}`)
    .filter(Boolean);
  const projectHeadErrorMessage = showFormErrors && !activeProjectHeads.length ? "Project Heads: select at least one project head for Gmail notification." : "";
  const signatureErrorMessage = showSignatureError && !signature?.dataUrl ? "Employee Signature: add your signature before submitting." : "";
  const vendorErrorMessages = showVendorErrors ? Array.from(vendorIssues.values()).flatMap((issue) => Object.values(issue).filter(Boolean)) : [];
  const alertMessages = [...purchaseErrorMessages, projectHeadErrorMessage, signatureErrorMessage, ...vendorErrorMessages].filter(Boolean).slice(0, 6);

  useEffect(() => {
    if (profile?.role !== "admin") return;
    toast.error("Admins can only review employee comparisons.");
    navigate("/comparisons", { replace: true });
  }, [navigate, profile?.role]);

  useEffect(() => {
    if (!signature?.dataUrl && profile?.signature?.dataUrl) {
      setSignature(profile.signature);
      setShowSignatureError(false);
    }
  }, [profile?.signature, signature?.dataUrl]);

  useEffect(() => {
    let idleHandle: number | undefined;
    const timer = window.setTimeout(() => {
      const writeAutosave = () => {
        const draft = {
          formValues,
          vendors,
          documents,
          signature,
          step,
          draftId,
          requestId,
          selectedProjectHeadIds,
        };
        const snapshot = JSON.stringify(draft);
        if (snapshot === lastAutosaveSnapshotRef.current) return;
        lastAutosaveSnapshotRef.current = snapshot;
        localStorage.setItem(AUTOSAVE_KEY, JSON.stringify({ ...draft, updatedAt: new Date().toISOString() }));
      };

      if (typeof window.requestIdleCallback === "function") {
        idleHandle = window.requestIdleCallback(writeAutosave, { timeout: 2000 });
      } else {
        idleHandle = window.setTimeout(writeAutosave, 0);
      }
    }, AUTOSAVE_DELAY_MS);
    return () => {
      window.clearTimeout(timer);
      if (idleHandle === undefined) return;
      if (typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleHandle);
      } else {
        window.clearTimeout(idleHandle);
      }
    };
  }, [documents, draftId, formValues, requestId, selectedProjectHeadIds, signature, step, vendors]);

  useEffect(() => {
    const departmentChanged = previousDepartmentRef.current !== selectedDepartment;
    previousDepartmentRef.current = selectedDepartment;

    if (manualProjectHeadSelection) {
      if (departmentChanged) {
        setSelectedProjectHeadIds([]);
      }
      setProjectHeadSearch("");
      return;
    }

    setSelectedProjectHeadIds(automaticProjectHeadIds);
    setProjectHeadMenuOpen(false);
    setProjectHeadSearch("");
  }, [automaticProjectHeadIds, manualProjectHeadSelection, selectedDepartment]);

  useEffect(() => {
    function closeProjectHeadMenu(event: MouseEvent) {
      if (!projectHeadFieldRef.current?.contains(event.target as Node)) {
        setProjectHeadMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", closeProjectHeadMenu);
    return () => document.removeEventListener("mousedown", closeProjectHeadMenu);
  }, []);

  useEffect(() => {
    setVendors((current) => {
      let changed = false;
      const next = current.map((vendor) => {
        const finalAmount = calculateFinalAmount(vendor, quantity);
        if (finalAmount === vendor.finalAmount) return vendor;
        changed = true;
        return { ...vendor, finalAmount };
      });
      return changed ? next : current;
    });
  }, [quantity]);

  function updateVendor(id: string, patch: Partial<VendorQuote>) {
    setVendors((current) =>
      current.map((vendor) => {
        if (vendor.id !== id) return vendor;
        const next = { ...vendor, ...patch };
        next.finalAmount = calculateFinalAmount(next, quantity);
        return next;
      }),
    );
  }

  function duplicateVendor(vendor: VendorQuote) {
    setVendors((current) => [
      ...current,
      {
        ...vendor,
        id: makeId("vendor"),
        vendorName: vendor.vendorName ? `${vendor.vendorName} Copy` : "",
        finalAmount: calculateFinalAmount(vendor, quantity),
      },
    ]);
  }

  function toggleProjectHead(projectHeadId: string) {
    if (!manualProjectHeadSelection) return;

    setSelectedProjectHeadIds((current) =>
      current.includes(projectHeadId)
        ? current.filter((id) => id !== projectHeadId)
        : [...current, projectHeadId],
    );
  }

  function firstPurchaseErrorMessage(validationErrors: FieldErrors<PurchaseForm>) {
    const orderedFields: Array<keyof PurchaseForm> = ["title", "department", "productName", "quantity", "requiredDate", "description"];
    const firstField = orderedFields.find((field) => validationErrors[field]);
    if (!firstField) return "Please fix the highlighted purchase details.";
    return `${purchaseFieldLabels[firstField]}: ${validationErrors[firstField]?.message ?? "Please check this field."}`;
  }

  function handleInvalidSubmit(validationErrors: FieldErrors<PurchaseForm>) {
    setShowFormErrors(true);
    setStep(1);
    toast.error(firstPurchaseErrorMessage(validationErrors));
  }

  function draftSafeValues(values: PurchaseForm): PurchaseForm {
    const parsedQuantity = Number(values.quantity);
    return {
      title: values.title?.trim() || "Untitled comparison",
      department: safeDepartment(values.department || profile?.department),
      productName: values.productName?.trim() || "Draft item",
      quantity: Number.isFinite(parsedQuantity) && parsedQuantity > 0 ? parsedQuantity : 1,
      description: values.description?.trim() || "Draft saved before final requirement details were completed.",
      requiredDate: values.requiredDate || "",
      notes: values.notes ?? "",
    };
  }

  function saveDraft() {
    void persist(draftSafeValues(getValues()), "draft");
  }

  async function validateStep1(): Promise<boolean> {
    const isValid = await trigger(["title", "department", "productName", "quantity", "requiredDate", "description"]);
    const hasProjectHead = activeProjectHeads.length > 0;
    
    if (!isValid || !hasProjectHead) {
      setShowFormErrors(true);
      if (!isValid) {
        toast.error("Please fill all required purchase details completely.");
      } else if (!hasProjectHead) {
        toast.error("Please select at least one project head.");
      }
      return false;
    }
    
    setShowFormErrors(false);
    return true;
  }

  async function validateStep2(): Promise<boolean> {
    const allComplete = vendors.every(isVendorComplete);
    if (!allComplete) {
      setShowVendorErrors(true);
      const firstIncompleteIndex = vendors.findIndex((v) => !isVendorComplete(v));
      if (firstIncompleteIndex !== -1) {
        toast.error(`Please completely fill details for Vendor ${firstIncompleteIndex + 1}.`);
      } else {
        toast.error("Please fill all vendor details completely.");
      }
      return false;
    }

    const saved = await saveVendorsForReuse(vendors);
    if (!saved) return false;

    setShowVendorErrors(false);
    return true;
  }

  async function goToNextStep() {
    setProjectHeadMenuOpen(false);
    if (step === 1) {
      const ok = await validateStep1();
      if (!ok) return;
    } else if (step === 2) {
      const ok = await validateStep2();
      if (!ok) return;
    }
    setStep((current) => Math.min(current + 1, 3));
  }

  async function handleTabClick(targetStep: number) {
    if (targetStep === step) return;
    
    if (targetStep > step) {
      if (step === 1) {
        const ok = await validateStep1();
        if (!ok) return;
        if (targetStep === 3) {
          const ok2 = await validateStep2();
          if (!ok2) return;
        }
      } else if (step === 2) {
        const ok = await validateStep2();
        if (!ok) return;
      }
    }
    
    setStep(targetStep);
  }

  function applySavedVendor(targetVendorId: string, source: SavedVendor) {
    setVendors((current) =>
      current.map((vendor) => {
        if (vendor.id !== targetVendorId) return vendor;
        const next: VendorQuote = {
          ...vendor,
          vendorName: source.vendorName,
          gstNumber: source.gstNumber,
          contactPerson: source.contactPerson,
          email: source.email,
          phone: source.phone,
          address: source.address,
          basePrice: source.basePrice,
          gstRate: source.gstRate,
          deliveryCharges: source.deliveryCharges,
          deliveryTimelineDays: source.deliveryTimelineDays,
          warrantyMonths: source.warrantyMonths,
          notes: source.notes,
        };
        next.finalAmount = calculateFinalAmount(next, quantity);
        return next;
      }),
    );
    toast.success(`Loaded ${source.vendorName}.`);
  }

  function findExistingSavedVendor(vendor: VendorQuote) {
    return savedVendors.find((savedVendor) => savedVendorIdentityMatches(vendor, savedVendor));
  }

  function toSavedVendor(vendor: VendorQuote, now: string): SavedVendor | undefined {
    if (!profile) return undefined;
    const existingVendor = findExistingSavedVendor(vendor);
    const saved: SavedVendor = {
      id: existingVendor?.id ?? "",
      vendorName: vendor.vendorName.trim(),
      gstNumber: vendor.gstNumber.trim(),
      contactPerson: vendor.contactPerson.trim(),
      email: vendor.email.trim(),
      phone: vendor.phone.trim(),
      address: vendor.address.trim(),
      basePrice: vendor.basePrice,
      gstRate: vendor.gstRate,
      deliveryCharges: vendor.deliveryCharges,
      deliveryTimelineDays: vendor.deliveryTimelineDays,
      warrantyMonths: vendor.warrantyMonths,
      notes: vendor.notes.trim(),
      createdBy: existingVendor?.createdBy ?? profile.uid,
      createdByName: existingVendor?.createdByName ?? profile.displayName,
      createdAt: existingVendor?.createdAt ?? now,
      updatedAt: now,
    };
    return saved;
  }

  async function saveVendorsForReuse(vendorsToSave: VendorQuote[], successMessage?: string, options?: { silent?: boolean }) {
    if (!profile) return false;
    const now = new Date().toISOString();
    const savedVendorsToUpsert = vendorsToSave
      .map((vendor) => toSavedVendor(vendor, now))
      .filter((vendor): vendor is SavedVendor => Boolean(vendor));

    if (!savedVendorsToUpsert.length) return true;

    try {
      await Promise.all(savedVendorsToUpsert.map((savedVendor) => saveSavedVendor(savedVendor, isDemo)));
      if (!options?.silent) {
        toast.success(
          successMessage ??
            `${savedVendorsToUpsert.length} vendor${savedVendorsToUpsert.length === 1 ? "" : "s"} saved to Vendor History.`,
        );
      }
      return true;
    } catch (error) {
      console.error(error);
      toast.error("Could not save vendor details to Vendor History.");
      return false;
    }
  }

  async function persistVendorAsSaved(vendor: VendorQuote) {
    if (!profile) return;
    const hasCompleteSavedVendorDetails =
      vendor.vendorName.trim() !== "" &&
      isValidGstNumber(vendor.gstNumber) &&
      vendor.contactPerson.trim() !== "" &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(vendor.email.trim()) &&
      isValidPhoneNumber(vendor.phone) &&
      vendor.address.trim() !== "";

    if (!hasCompleteSavedVendorDetails) {
      toast.error("Complete vendor name, GST/PAN, contact, email, phone, and address before saving.");
      return;
    }
    await saveVendorsForReuse([vendor], `${vendor.vendorName.trim()} saved for future comparisons.`);
  }

  function formatVendorCurrency(value: number) {
    const num = Number(value);
    if (isNaN(num) || num <= 0) {
      return "₹0";
    }
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(num);
  }

  async function persist(values: PurchaseForm, status: PurchaseComparison["status"]) {
    if (!profile) return;
    if (profile.role === "admin") {
      toast.error("Admins can only review employee comparisons.");
      navigate("/comparisons", { replace: true });
      return;
    }
    if (status === "submitted" && !activeProjectHeads.length) {
      setShowFormErrors(true);
      setStep(1);
      toast.error("Select at least one project head before submitting.");
      return;
    }
    if (status === "submitted" && !signature?.dataUrl) {
      setShowSignatureError(true);
      setStep(3);
      toast.error("Add your signature before submitting.");
      return;
    }
    if (status === "submitted" && !allVendorsComplete) {
      setShowVendorErrors(true);
      setStep(2);
      const firstIncompleteIndex = vendors.findIndex((vendor) => !isVendorComplete(vendor));
      toast.error(
        firstIncompleteIndex === -1
          ? "Please fill all vendor details completely."
          : `Please completely fill details for Vendor ${firstIncompleteIndex + 1}.`,
      );
      return;
    }
    if (status === "submitted" && hasVendorIssues) {
      setShowVendorErrors(true);
      setStep(2);
      const firstIssue = Array.from(vendorIssues.values()).flatMap((issue) => Object.values(issue).filter(Boolean))[0];
      toast.error(firstIssue ?? "Please fix vendor details before submitting.");
      return;
    }
    setSubmitting(true);
    const now = new Date().toISOString();
    try {
      const pricedVendors = vendors.map((vendor) => ({
        ...vendor,
        finalAmount: calculateFinalAmount(vendor, values.quantity),
      }));
      const completePricedVendors = pricedVendors.filter(isVendorComplete);
      if (completePricedVendors.length) {
        const saved = await saveVendorsForReuse(completePricedVendors, undefined, { silent: true });
        if (!saved && status === "submitted") return;
      }
      const comparison: PurchaseComparison = {
        id: draftId,
        requestId,
        title: values.title,
        department: safeDepartment(values.department),
        projectHeads: activeProjectHeads,
        productName: values.productName,
        quantity: values.quantity,
        description: values.description,
        requiredDate: values.requiredDate,
        notes: values.notes ?? "",
        status,
        createdBy: profile.uid,
        createdByName: profile.displayName,
        createdAt: now,
        updatedAt: now,
        vendors: pricedVendors,
        documents,
        signature,
        activity: [
          {
            id: makeId("act"),
            action: status === "draft" ? "Draft saved" : "Comparison submitted",
            actorName: profile.displayName,
            role: profile.role,
            timestamp: now,
            detail: `${pricedVendors.length} vendor quotation${pricedVendors.length === 1 ? "" : "s"} included.`,
          },
        ],
      };
      await saveComparison(comparison, isDemo);
      toast.success(status === "submitted" ? "Submitted. Use Send via Gmail from the review page." : "Draft saved. You can keep editing.");
      if (status === "submitted") {
        localStorage.removeItem(AUTOSAVE_KEY);
        navigate(`/comparisons/${comparison.id}`);
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (profile?.role === "admin") {
    return (
      <div className="rounded-lg border border-outline-variant bg-white p-8 text-center text-sm text-secondary">
        Admins can only review, accept, or deny comparisons submitted by employees.
      </div>
    );
  }

  return (
    <form
      className="max-w-full space-y-6 overflow-x-hidden pb-24 md:pb-0"
      onSubmit={(event) => {
        if (step < 3) {
          event.preventDefault();
          void goToNextStep();
          return;
        }
        void handleSubmit((values) => persist(values, "submitted"), handleInvalidSubmit)(event);
      }}
    >
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="min-w-0">
          <p className="text-sm font-medium text-secondary">New comparison - {requestId}</p>
          <h1 className="text-3xl font-bold leading-tight text-on-surface sm:text-4xl">Create Purchase Comparison</h1>
          <p className="mt-1 text-sm text-secondary">Step {step} of 3. Autosave is active while you work.</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          {step > 1 ? (
            <Button
              type="button"
              variant="secondary"
              className="w-full sm:w-auto"
              disabled={submitting}
              onClick={() => setStep((current) => Math.max(1, current - 1))}
            >
              <ArrowLeft className="size-4" />
              Back
            </Button>
          ) : null}
          <Button type="button" variant="secondary" className="w-full sm:w-auto" disabled={submitting} onClick={saveDraft}>
            <Save className="size-4" />
            {submitting ? "Saving" : "Save Draft"}
          </Button>
          {step < 3 ? (
            <Button type="button" className="w-full sm:w-auto" disabled={submitting} onClick={() => void goToNextStep()}>
              <ArrowRight className="size-4" />
              Next
            </Button>
          ) : (
            <Button type="submit" className="w-full sm:w-auto" disabled={submitting}>
              <Send className="size-4" />
              {submitting ? "Submitting" : "Submit"}
            </Button>
          )}
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {[
          [1, "Purchase"],
          [2, "Vendors"],
          [3, "Documents & Signature"],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => void handleTabClick(Number(value))}
            className={`shrink-0 rounded-md border px-4 py-2 text-sm font-semibold ${step === value ? "border-primary bg-secondary-container text-primary" : "border-outline-variant bg-white text-secondary"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {alertMessages.length ? (
        <div role="alert" className="flex gap-3 rounded-lg border border-error bg-error-container/50 p-4 text-sm text-on-surface">
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-error" />
          <div>
            <p className="font-semibold">Please fix these fields before submitting</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-on-surface-variant">
              {alertMessages.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      {step === 1 ? (
        <Card>
          <CardHeader>
            <CardTitle>Purchase Details</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <Field className="md:col-span-2">
              <Label>Purchase Title</Label>
              <Input className={cn(errors.title && "border-error")} placeholder="Enter purchase title" {...register("title")} />
              {errors.title ? <p className="text-xs text-error">{errors.title.message}</p> : null}
            </Field>
            <Field>
              <Label>Department</Label>
              <Select className={cn(errors.department && "border-error")} {...register("department")}>
                {DEPARTMENT_OPTIONS.map((department) => (
                  <option key={department} value={department}>{department}</option>
                ))}
              </Select>
              {errors.department ? <p className="text-xs text-error">{errors.department.message}</p> : null}
            </Field>
            <div className="relative space-y-1.5" ref={projectHeadFieldRef}>
              <Label>Project Heads</Label>
              <button
                type="button"
                disabled={!manualProjectHeadSelection}
                className={cn(
                  "focus-ring flex h-10 w-full items-center justify-between gap-3 rounded-md border border-outline-variant bg-white px-3 text-left text-sm text-on-surface",
                  !manualProjectHeadSelection && "cursor-default bg-surface-bright",
                  showFormErrors && !activeProjectHeads.length && "border-error",
                )}
                onClick={() => setProjectHeadMenuOpen((open) => !open)}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <UsersRound className="size-4 shrink-0 text-secondary" />
                  <span className="truncate">
                    {activeProjectHeads.length
                      ? `${activeProjectHeads.length} ${manualProjectHeadSelection ? "selected" : "auto-selected"}`
                      : "Select project heads"}
                  </span>
                </span>
                <span className="text-xs text-secondary">Gmail</span>
              </button>
              {projectHeadMenuOpen && manualProjectHeadSelection ? (
                <div className="absolute z-30 mt-2 w-full overflow-hidden rounded-lg border border-outline-variant bg-white shadow-modal">
                  <div className="border-b border-outline-variant p-2">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-secondary" />
                      <Input
                        value={projectHeadSearch}
                        className="pl-9"
                        placeholder="Search email or name"
                        onChange={(event) => setProjectHeadSearch(event.target.value)}
                        autoFocus
                      />
                    </div>
                  </div>
                  <div className="max-h-64 overflow-y-auto p-2">
                  {filteredProjectHeads.map((projectHead) => (
                    <label key={projectHead.id} className="flex cursor-pointer items-start gap-3 rounded-md px-3 py-2 hover:bg-surface-bright">
                      <input
                        type="checkbox"
                        className="mt-1 size-4 rounded border-outline-variant text-primary"
                        checked={selectedProjectHeadIds.includes(projectHead.id)}
                        disabled={!manualProjectHeadSelection}
                        onChange={() => toggleProjectHead(projectHead.id)}
                      />
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-on-surface">{projectHead.name}</span>
                        <span className="block truncate text-xs text-secondary">{projectHead.email}</span>
                      </span>
                    </label>
                  ))}
                  {!filteredProjectHeads.length ? (
                    <p className="px-3 py-4 text-sm text-secondary">No matching email found.</p>
                  ) : null}
                  </div>
                </div>
              ) : null}
              {showFormErrors && !activeProjectHeads.length ? (
                <p className="text-xs text-error">Select at least one project head to notify.</p>
              ) : null}
              {activeProjectHeads.length ? (
                <div className="flex flex-wrap gap-2">
                  {activeProjectHeads.map((projectHead) => (
                    <Badge key={projectHead.id} variant="blue">{projectHead.name}</Badge>
                  ))}
                </div>
              ) : null}
            </div>
            <Field>
              <Label>Product / Service Name</Label>
              <Input className={cn(errors.productName && "border-error")} placeholder="Specific equipment, service, or subscription" {...register("productName")} />
              {errors.productName ? <p className="text-xs text-error">{errors.productName.message}</p> : null}
            </Field>
            <Field>
              <Label>Quantity</Label>
              <Input
                className={cn(errors.quantity && "border-error")}
                type="number"
                min={1}
                {...noSpinnerNumberProps}
                {...register("quantity", { valueAsNumber: true })}
              />
              {errors.quantity ? <p className="text-xs text-error">{errors.quantity.message}</p> : null}
            </Field>
            <Field>
              <Label>Required Date</Label>
              <Input className={cn(errors.requiredDate && "border-error")} type="date" {...register("requiredDate")} />
              {errors.requiredDate ? <p className="text-xs text-error">{errors.requiredDate.message}</p> : null}
            </Field>
            <Field className="md:col-span-2">
              <Label>Description</Label>
              <Textarea className={cn(errors.description && "border-error")} placeholder="Describe the business need, scope, quantities, dependencies, and quality requirements." {...register("description")} />
              {errors.description ? <p className="text-xs text-error">{errors.description.message}</p> : null}
            </Field>
            <Field className="md:col-span-2">
              <Label>Notes</Label>
              <Textarea placeholder="Internal notes for admins and reviewers" {...register("notes")} />
            </Field>
          </CardContent>
        </Card>
      ) : null}

      {step === 2 && profile ? (
        <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
          <div className="grid gap-4 lg:grid-cols-2">
            {vendors.map((vendor, index) => {
              const issues = vendorIssues.get(vendor.id);
              const errorsForCard = showVendorErrors && issues ? issues : undefined;
              return (
                    <Card key={vendor.id} className="overflow-hidden">
                  <CardHeader className="flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <CardTitle>Vendor {index + 1}</CardTitle>
                        <p className="break-words text-xs text-secondary">Unit price is multiplied by quantity: {quantity}.</p>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => void persistVendorAsSaved(vendor)}
                          aria-label="Save this vendor for reuse"
                          title="Save this vendor for reuse"
                        >
                          <Bookmark className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => duplicateVendor(vendor)}
                          aria-label="Duplicate vendor"
                          title="Duplicate vendor"
                        >
                          <Copy className="size-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => setVendors((current) => current.filter((item) => item.id !== vendor.id))}
                          aria-label="Remove vendor"
                        >
                          <Trash2 className="size-4 text-error" />
                        </Button>
                      </div>
                    </div>
                    <SavedVendorPicker
                      vendors={savedVendors}
                      onSelect={(saved) => applySavedVendor(vendor.id, saved)}
                      hideWhenEmpty
                    />
                  </CardHeader>
                  <CardContent className="grid gap-4">
                    <VendorFormFields
                      vendor={vendor}
                      errors={errorsForCard}
                      onChange={(patch) => updateVendor(vendor.id, patch)}
                      finalAmountSlot={
                        <div className="flex min-h-[78px] flex-col justify-center rounded-md bg-tertiary-container/10 p-3">
                          <p className="text-xs font-semibold text-tertiary">Final Amount</p>
                          <p className="break-words text-xl font-bold leading-tight text-on-surface">{formatVendorCurrency(vendor.finalAmount)}</p>
                          <p className="mt-1 text-[11px] text-secondary">For {quantity} unit{quantity === 1 ? "" : "s"}</p>
                        </div>
                      }
                    />
                    <div>
                      <Label>Quotation Documents</Label>
                      <FileDropzone
                        category="Quotation"
                        profile={profile}
                        isDemo={isDemo}
                        comparisonId={draftId}
                        vendorId={vendor.id}
                        files={vendor.documents}
                        onUploaded={(files) => updateVendor(vendor.id, { documents: files })}
                        compact
                      />
                    </div>
                  </CardContent>
                </Card>
              );
            })}
            <button
              type="button"
              disabled={!allVendorsComplete}
              className={cn(
                "min-h-72 rounded-lg border-2 border-dashed border-outline-variant bg-surface-bright p-8 text-center transition-colors flex flex-col items-center justify-center",
                allVendorsComplete
                  ? "hover:border-primary hover:bg-surface-container-low cursor-pointer"
                  : "opacity-60 cursor-not-allowed"
              )}
              onClick={() => setVendors((current) => [...current, blankVendor(current.length + 1)])}
            >
              <span className={cn(
                "mx-auto mb-3 grid size-12 place-items-center rounded-full text-primary",
                allVendorsComplete ? "bg-secondary-container" : "bg-neutral-variant/20"
              )}>
                <Plus className="size-6" />
              </span>
              <span className="font-semibold text-on-surface">Add another vendor</span>
              {!allVendorsComplete && (
                <span className="mt-2 text-xs text-error max-w-[200px] mx-auto font-medium">
                  Complete all current vendor forms to add more
                </span>
              )}
            </button>
          </div>
          <div className="space-y-4">
            <Card className="xl:sticky xl:top-24">
              <CardHeader>
                <CardTitle>Comparison Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-secondary">Vendors added</span>
                  <Badge variant="blue">{vendors.length}</Badge>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-secondary">Documents</span>
                  <Badge variant="neutral">{vendors.reduce((sum, item) => sum + item.documents.length, 0)}</Badge>
                </div>
                <div className="rounded-md border border-outline-variant bg-surface-bright p-3 text-xs text-secondary">
                  Add all quotation files before submitting so admins can review the matrix and documents together.
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}

      {step === 3 && profile ? (
        <div className="grid min-w-0 max-w-full gap-4 2xl:grid-cols-[minmax(0,1fr)_minmax(320px,360px)]">
          <div className="min-w-0 space-y-4">
            <Card className="min-w-0 overflow-hidden">
              <CardHeader>
                <CardTitle>Generated Comparison</CardTitle>
              </CardHeader>
              <CardContent className="min-w-0 p-3 md:p-4">
                <ComparisonMatrix vendors={vendors} quantity={quantity} emptyLabel="0" onPreviewDocument={setPreviewDocument} />
              </CardContent>
            </Card>
            <Card className="min-w-0">
              <CardHeader>
                <CardTitle>PI and Attachments</CardTitle>
              </CardHeader>
              <CardContent>
                <FileDropzone
                  category="PI"
                  profile={profile}
                  isDemo={isDemo}
                  comparisonId={draftId}
                  files={documents}
                  onUploaded={setDocuments}
                />
              </CardContent>
            </Card>
          </div>
          <Card className="min-w-0 overflow-hidden 2xl:sticky 2xl:top-24 2xl:self-start">
            <CardHeader>
              <CardTitle>Employee Signature</CardTitle>
            </CardHeader>
            <CardContent className="min-w-0">
              <SignaturePad
                employeeName={profile.displayName}
                onChange={(nextSignature) => {
                  setSignature(nextSignature);
                  if (nextSignature?.dataUrl) setShowSignatureError(false);
                }}
              />
              {signature?.dataUrl ? (
                <div className="mt-3 rounded-lg border border-outline-variant bg-white p-3">
                  <p className="mb-2 text-xs font-semibold text-secondary">Saved signature</p>
                  <img src={signature.dataUrl} alt="Saved employee signature" className="h-20 w-full object-contain" />
                </div>
              ) : null}
              {showSignatureError && !signature?.dataUrl ? (
                <p className="mt-3 text-xs font-semibold text-error">Signature is required before submitting.</p>
              ) : null}
            </CardContent>
          </Card>
        </div>
      ) : null}
      <div className="flex flex-col-reverse items-stretch justify-end gap-2 border-t border-outline-variant pt-4 sm:flex-row sm:items-center">
        {step > 1 ? (
          <Button
            type="button"
            variant="secondary"
            disabled={submitting}
            onClick={() => setStep((current) => Math.max(1, current - 1))}
          >
            Back
          </Button>
        ) : null}
        {step < 3 ? (
          <Button type="button" disabled={submitting} onClick={() => void goToNextStep()}>
            <ArrowRight className="size-4" />
            Next
          </Button>
        ) : (
          <Button type="submit" disabled={submitting}>
            <Send className="size-4" />
            {submitting ? "Submitting" : "Submit Comparison"}
          </Button>
        )}
      </div>

      <DocumentPreviewDialog document={previewDocument} onClose={() => setPreviewDocument(null)} />
      {profile ? (
        <SavedVendorDialog
          open={savedVendorDialogOpen}
          onOpenChange={setSavedVendorDialogOpen}
          profile={profile}
          isDemo={isDemo}
        />
      ) : null}
    </form>
  );
}
