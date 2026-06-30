import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, ChevronLeft, ChevronRight, Circle, Download, FileText, Mail, Send, ShieldCheck, Trash2, Truck } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../features/auth/AuthProvider";
import { deleteComparison, saveComparison, useComparisons } from "../lib/dataService";
import type { ComparisonStatus, DocumentAsset, VendorQuote } from "../types";
import { calculateFinalAmount, cn, currency, flattenDocuments, makeId } from "../lib/utils";
import { buildGmailComposeTargets, buildMobileGmailComposeTargets, downloadComparisonPdf, prepareGmailAttachmentFiles } from "../lib/gmailPackage";
import { ActivityTimeline } from "../components/ActivityTimeline";
import { CommentsPanel } from "../components/CommentsPanel";
import { ComparisonMatrix } from "../components/ComparisonMatrix";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { StatusBadge } from "../components/StatusBadge";
import { DocumentPreviewDialog } from "../components/DocumentPreviewDialog";

type GmailLaunchTarget = {
  androidIntentUrl?: string;
  iosAppUrl: string;
  mailtoUrl: string;
  webUrl?: string;
};
type GmailLaunchPlatform = "android" | "ios" | "mobile" | "desktop";
type NavigatorWithUserAgentData = Navigator & { userAgentData?: { mobile?: boolean } };

const GMAIL_APP_FALLBACK_DELAY_MS = 1400;

function getGmailLaunchPlatform(): GmailLaunchPlatform {
  const userAgent = navigator.userAgent || "";
  const isIpadWithDesktopUserAgent = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  const isIos = /iPad|iPhone|iPod/i.test(userAgent) || isIpadWithDesktopUserAgent;

  if (/Android/i.test(userAgent)) return "android";
  if (isIos) return "ios";
  if (/Mobi|Mobile|IEMobile|Opera Mini/i.test(userAgent) || Boolean((navigator as NavigatorWithUserAgentData).userAgentData?.mobile)) {
    return "mobile";
  }

  return "desktop";
}

function openGmailCompose(targets: GmailLaunchTarget, platform: GmailLaunchPlatform, gmailWindow: Window | null) {
  if (platform === "android") {
    window.location.href = targets.androidIntentUrl ?? targets.mailtoUrl;
    return;
  }

  if (platform === "ios" || platform === "mobile") {
    const openedAt = Date.now();
    window.location.assign(targets.iosAppUrl);
    window.setTimeout(() => {
      if (document.visibilityState === "visible" && Date.now() - openedAt < GMAIL_APP_FALLBACK_DELAY_MS + 900) {
        window.location.assign(targets.mailtoUrl);
      }
    }, GMAIL_APP_FALLBACK_DELAY_MS);
    return;
  }

  if (gmailWindow && targets.webUrl) {
    gmailWindow.location.href = targets.webUrl;
    return;
  }

  const openedWindow = targets.webUrl ? window.open(targets.webUrl, "_blank") : null;
  if (!openedWindow) {
    window.location.assign(targets.webUrl ?? targets.mailtoUrl);
  }
}

function formatPercent(value: number) {
  return `${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}%`;
}

function AdminVendorSelectionCards({
  vendors,
  selectedVendorId,
  quantity,
  locked,
  onSelect,
  onPreviewDocument,
}: {
  vendors: VendorQuote[];
  selectedVendorId?: string;
  quantity: number;
  locked: boolean;
  onSelect: (vendorId: string | undefined) => void;
  onPreviewDocument: (document: DocumentAsset) => void;
}) {
  const lowestAmount = vendors.length ? Math.min(...vendors.map((vendor) => vendor.finalAmount)) : 0;

  if (!vendors.length) {
    return <p className="rounded-md border border-dashed border-outline-variant p-6 text-center text-sm text-secondary">No vendors were submitted.</p>;
  }

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {vendors.map((vendor) => {
        const selected = vendor.id === selectedVendorId;
        const isLowest = vendor.finalAmount === lowestAmount;
        return (
          <div
            key={vendor.id}
            aria-selected={selected}
            onClick={() => {
              if (!locked) onSelect(selected ? undefined : vendor.id);
            }}
            className={cn(
              "rounded-lg border bg-white p-4 text-left transition",
              locked ? "cursor-default" : "cursor-pointer hover:border-primary hover:bg-surface-bright",
              selected ? "border-primary bg-secondary-container/20 ring-2 ring-primary/20" : "border-outline-variant",
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  {selected ? <CheckCircle2 className="size-5 shrink-0 text-primary" /> : <Circle className="size-5 shrink-0 text-secondary" />}
                  <h3 className="break-words text-lg font-bold text-on-surface">{vendor.vendorName || "Unnamed vendor"}</h3>
                </div>
                <p className="mt-1 break-all pl-7 text-xs text-secondary">{vendor.gstNumber || "GST / PAN pending"}</p>
              </div>
              {isLowest ? (
                <Badge variant="green">Best value</Badge>
              ) : null}
            </div>

            <div className="mt-4 rounded-md bg-tertiary-container/10 p-3">
              <p className="text-xs font-semibold uppercase text-tertiary">Final Amount</p>
              <p className="mt-1 break-words text-xl font-bold leading-tight text-on-surface sm:text-2xl">{currency(vendor.finalAmount)}</p>
              <p className="mt-1 text-xs text-secondary">For {quantity} unit{quantity === 1 ? "" : "s"}</p>
            </div>

            <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-md border border-outline-variant bg-surface-container-lowest p-3">
                <p className="text-xs font-semibold uppercase text-secondary">Unit Base Price</p>
                <p className="mt-1 font-bold">{currency(vendor.basePrice)}</p>
              </div>
              <div className="rounded-md border border-outline-variant bg-surface-container-lowest p-3">
                <p className="text-xs font-semibold uppercase text-secondary">GST / TDS</p>
                <p className="mt-1 font-bold">{formatPercent(vendor.gstRate)}</p>
              </div>
              <div className="rounded-md border border-outline-variant bg-surface-container-lowest p-3">
                <p className="text-xs font-semibold uppercase text-secondary">Delivery Charges</p>
                <p className="mt-1 font-bold">{currency(vendor.deliveryCharges)}</p>
              </div>
              <div className="rounded-md border border-outline-variant bg-surface-container-lowest p-3">
                <p className="text-xs font-semibold uppercase text-secondary">Warranty</p>
                <p className="mt-1 font-bold">{vendor.warrantyMonths || 0} months</p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2 text-xs text-secondary">
              <span className="inline-flex items-center gap-1 rounded-full bg-surface-container-low px-2.5 py-1 font-semibold">
                <Truck className="size-3" />
                {vendor.deliveryTimelineDays || 0} days
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-surface-container-low px-2.5 py-1 font-semibold">
                <ShieldCheck className="size-3" />
                {vendor.documents.length} document{vendor.documents.length === 1 ? "" : "s"}
              </span>
            </div>

            {vendor.documents.length ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {vendor.documents.map((document) => (
                  <span
                    key={document.id}
                    role="button"
                    tabIndex={0}
                    className="inline-flex items-center gap-1 rounded-md border border-outline-variant bg-white px-2.5 py-1.5 text-xs font-semibold text-primary"
                    onClick={(event) => {
                      event.stopPropagation();
                      onPreviewDocument(document);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        event.stopPropagation();
                        onPreviewDocument(document);
                      }
                    }}
                  >
                    <FileText className="size-3" />
                    {document.category}
                  </span>
                ))}
              </div>
            ) : null}

            {vendor.notes ? <p className="mt-4 rounded-md bg-surface-bright p-3 text-sm text-on-surface-variant">{vendor.notes}</p> : null}
          </div>
        );
      })}
    </div>
  );
}

export default function ReviewComparisonPage() {
  const { comparisonId } = useParams();
  const navigate = useNavigate();
  const { profile, isDemo } = useAuth();
  const { comparisons, loading } = useComparisons(profile, isDemo);
  const comparison = useMemo(
    () => comparisons.find((item) => item.id === comparisonId),
    [comparisonId, comparisons],
  );
  const [selectedDocument, setSelectedDocument] = useState<DocumentAsset | null>(null);
  const [selectedVendorId, setSelectedVendorId] = useState<string | undefined>(comparison?.selectedVendorId);
  const [editingDecision, setEditingDecision] = useState(false);
  const [preparingGmail, setPreparingGmail] = useState(false);

  const employeeComparisonQueue = useMemo(() => {
    if (!profile || profile.role !== "employee") return [];
    return comparisons
      .filter((item) => item.createdBy === profile.uid)
      .sort((a, b) => new Date(b.createdAt || b.updatedAt).getTime() - new Date(a.createdAt || a.updatedAt).getTime());
  }, [comparisons, profile]);
  const currentQueueIndex = employeeComparisonQueue.findIndex((item) => item.id === comparisonId);
  const previousComparison = currentQueueIndex >= 0 ? employeeComparisonQueue[currentQueueIndex + 1] : undefined;
  const nextComparison = currentQueueIndex > 0 ? employeeComparisonQueue[currentQueueIndex - 1] : undefined;

  useEffect(() => {
    setSelectedVendorId(comparison?.selectedVendorId);
    setEditingDecision(false);
  }, [comparison?.id, comparison?.selectedVendorId]);

  if (!comparison) {
    return (
      <div className="rounded-lg border border-outline-variant bg-white p-8 text-center text-secondary">
        {loading ? "Loading comparison..." : "Comparison not found."}
      </div>
    );
  }

  const activeComparison = comparison;
  const quantity = Math.max(1, Number(activeComparison.quantity || 1));
  const pricedVendors = activeComparison.vendors.map((vendor) => ({
    ...vendor,
    finalAmount: calculateFinalAmount(vendor, quantity),
  }));
  const documents = flattenDocuments([activeComparison]);
  const bestValue = pricedVendors.length ? Math.min(...pricedVendors.map((vendor) => vendor.finalAmount)) : 0;
  const selectedVendor = pricedVendors.find((vendor) => vendor.id === (selectedVendorId ?? activeComparison.selectedVendorId));
  const hasFinalDecision = activeComparison.status === "accepted" || activeComparison.status === "denied";
  const decisionLocked = hasFinalDecision && !editingDecision;
  
  const projectHeadNames = activeComparison.projectHeads?.map((projectHead) => projectHead.name).join(", ") || "No project lead selected";
  const gmailHelpText = getGmailLaunchPlatform() === "desktop"
    ? `Gmail opens with vendor comparison cards. The PDF and ${documents.length} uploaded document${documents.length === 1 ? "" : "s"} download for attachment.`
    : "Gmail opens in the app with a purchase summary. Use the PDF button for the attachment before sending.";

  async function handleSendViaGmail() {
    if (!profile) return;
    if (!activeComparison.projectHeads?.length) {
      toast.error("No project lead selected for this comparison.");
      return;
    }

    const launchPlatform = getGmailLaunchPlatform();
    const gmailWindow = launchPlatform === "desktop" ? window.open("", "_blank") : null;
    const toastId = toast.loading(launchPlatform === "desktop" ? "Preparing comparison PDF and quotation files..." : "Opening Gmail app...");
    setPreparingGmail(true);
    try {
      const comparisonForEmail = { ...activeComparison, vendors: pricedVendors };
      if (launchPlatform !== "desktop") {
        const mobileGmailTargets = buildMobileGmailComposeTargets(comparisonForEmail, profile);
        openGmailCompose(mobileGmailTargets, launchPlatform, null);
        toast.success("Gmail opened with the purchase summary. Use the PDF button for the attachment before sending.", { id: toastId });
        return;
      }

      const gmailTargets = buildGmailComposeTargets(comparisonForEmail, profile);
      const preparedFiles = await prepareGmailAttachmentFiles(comparisonForEmail);
      openGmailCompose(gmailTargets, launchPlatform, gmailWindow);
      const failedCount = preparedFiles.failedDocuments.length;
      toast.success(
        failedCount
          ? `Gmail ${launchPlatform === "desktop" ? "draft opened" : "app opened"}. PDF downloaded; ${failedCount} document${failedCount === 1 ? "" : "s"} could not download automatically.`
          : `Gmail ${launchPlatform === "desktop" ? "draft opened" : "app opened"} with vendor cards. Attach the downloaded PDF and quotation files before sending.`,
        { id: toastId },
      );
    } catch (error) {
      gmailWindow?.close();
      toast.error(error instanceof Error ? error.message : "Could not prepare the Gmail package.", { id: toastId });
    } finally {
      setPreparingGmail(false);
    }
  }

  async function setDecision(status: Extract<ComparisonStatus, "accepted" | "denied">) {
    if (!profile || profile.role !== "admin") return;
    if (status === "accepted" && !selectedVendorId) {
      toast.error("Select a vendor before accepting the purchase");
      return;
    }
    const timestamp = new Date().toISOString();
    await saveComparison(
      {
        ...activeComparison,
        status,
        updatedAt: timestamp,
        selectedVendorId: status === "accepted" ? selectedVendorId : undefined,
        decisionAt: timestamp,
        decisionBy: profile.uid,
        decisionByName: profile.displayName,
        activity: [
          {
            id: makeId("act"),
            action: status === "accepted" ? "Purchase accepted" : "Purchase denied",
            actorName: profile.displayName,
            role: profile.role,
            timestamp,
          },
          ...activeComparison.activity,
        ],
      },
      isDemo,
    );
    setEditingDecision(false);
    toast.success(status === "accepted" ? "Purchase accepted" : "Purchase denied");
  }

  async function handleDeleteComparison() {
    const confirmed = window.confirm(`Delete ${activeComparison.requestId} - ${activeComparison.title}?`);
    if (!confirmed) return;

    try {
      await deleteComparison(activeComparison.id, isDemo);
      toast.success("Comparison deleted.");
      navigate("/comparisons", { replace: true });
    } catch (error) {
      console.error(error);
      toast.error("Could not delete comparison.");
    }
  }

  return (
    <div className="max-w-full space-y-6 pb-24 md:pb-0">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="min-w-0">
          <p className="text-sm text-secondary">{activeComparison.requestId}</p>
          <h1 className="text-3xl font-bold leading-tight text-on-surface sm:text-4xl">Review Comparison</h1>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
          <Button variant="secondary" type="button" className="w-full sm:w-auto" onClick={() => navigate("/comparisons")}>
            <ArrowLeft className="size-4" />
            Back
          </Button>
          <Button variant="danger" type="button" className="w-full sm:w-auto" onClick={() => void handleDeleteComparison()}>
            <Trash2 className="size-4" />
            Delete
          </Button>
          {profile?.role === "employee" && employeeComparisonQueue.length > 1 ? (
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <Button
                variant="secondary"
                type="button"
                className="w-full sm:w-auto"
                disabled={!previousComparison}
                onClick={() => previousComparison && navigate(`/comparisons/${previousComparison.id}`)}
              >
                <ChevronLeft className="size-4" />
                Previous
              </Button>
              <Button
                variant="secondary"
                type="button"
                className="w-full sm:w-auto"
                disabled={!nextComparison}
                onClick={() => nextComparison && navigate(`/comparisons/${nextComparison.id}`)}
              >
                Next
                <ChevronRight className="size-4" />
              </Button>
            </div>
          ) : null}
          {profile?.role === "employee" ? (
            <Button variant="primary" className="w-full sm:w-auto" onClick={() => void handleSendViaGmail()} disabled={preparingGmail}>
              <Send className="size-4" />
              {preparingGmail ? "Preparing" : "Send via Gmail"}
            </Button>
          ) : null}
          <Button variant="secondary" className="w-full sm:w-auto" onClick={() => downloadComparisonPdf({ ...activeComparison, vendors: pricedVendors })}>
            <Download className="size-4" />
            PDF
          </Button>
          {profile?.role === "admin" ? (
            <div className="grid grid-cols-2 gap-2 sm:flex">
              {decisionLocked ? (
                <Button variant="secondary" type="button" className="col-span-2 w-full sm:w-auto" onClick={() => setEditingDecision(true)}>
                  Edit Decision
                </Button>
              ) : null}
              {!decisionLocked ? (
                <>
              <Button variant="success" className="w-full sm:w-auto" disabled={!selectedVendorId} onClick={() => void setDecision("accepted")}>
                Accept
              </Button>
              <Button variant="danger" className="w-full sm:w-auto" onClick={() => void setDecision("denied")}>
                Deny
              </Button>
                </>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {profile?.role === "employee" ? (
        <Card>
          <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <div className="mt-1 grid size-10 shrink-0 place-items-center rounded-full bg-secondary-container text-primary">
                <Mail className="size-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase text-secondary">Gmail Notification</p>
                <p className="mt-1 break-words text-sm font-medium">Ready for {projectHeadNames}</p>
                <p className="mt-1 break-words text-xs text-secondary">{gmailHelpText}</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Badge variant="blue">Gmail</Badge>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid min-w-0 gap-4 xl:grid-cols-4">
        <Card className="min-w-0 xl:col-span-2">
          <CardHeader><CardTitle>Purchase Overview</CardTitle></CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div><p className="text-xs font-semibold text-secondary">TITLE</p><p className="break-words font-semibold">{activeComparison.title}</p></div>
            <div><p className="text-xs font-semibold text-secondary">DEPT</p><p className="break-words font-semibold">{activeComparison.department}</p></div>
            <div className="md:col-span-2"><p className="text-xs font-semibold text-secondary">PROJECT HEADS</p><p className="break-words font-semibold">{activeComparison.projectHeads?.map(ph => ph.name).join(", ")}</p></div>
            <div className="md:col-span-2"><p className="text-xs font-semibold text-secondary">DESCRIPTION</p><p className="break-words text-sm text-on-surface-variant">{activeComparison.description}</p></div>
          </CardContent>
        </Card>
        
        <Card className="min-w-0">
          <CardHeader><CardTitle>Status Snapshot</CardTitle></CardHeader>
          <CardContent className="space-y-3">
             <div className="flex justify-between text-sm"><span className="text-secondary">Status</span><StatusBadge status={activeComparison.status} /></div>
             <div className="flex justify-between text-sm"><span className="text-secondary">Vendors</span><span className="font-semibold">{activeComparison.vendors.length}</span></div>
             <div className="flex justify-between text-sm"><span className="text-secondary">Best Value</span><span className="font-semibold text-tertiary">{currency(bestValue)}</span></div>
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader><CardTitle>Signature</CardTitle></CardHeader>
          <CardContent>
            {activeComparison.signature?.dataUrl ? (
              <img src={activeComparison.signature.dataUrl} alt="Employee signature" className="h-20 w-full object-contain" />
            ) : <div className="rounded border border-dashed p-4 text-center text-xs text-secondary">No signature</div>}
          </CardContent>
        </Card>
      </div>

      <div className="grid min-w-0 gap-4 2xl:grid-cols-[1fr_420px]">
        <div className="min-w-0 space-y-4">
          <Card className="min-w-0 overflow-hidden">
            <CardHeader className="flex flex-col gap-1">
              <CardTitle>{profile?.role === "admin" ? "Select Vendor" : "Comparison Matrix"}</CardTitle>
              {profile?.role === "admin" ? (
                <p className="text-sm text-secondary">
                  {selectedVendor
                    ? `${selectedVendor.vendorName || "Selected vendor"} is selected for approval.`
                    : "Choose one vendor card, then press Accept."}
                </p>
              ) : null}
            </CardHeader>
            <CardContent className={profile?.role === "admin" ? "p-4" : "p-0"}>
              {profile?.role === "admin" ? (
                <AdminVendorSelectionCards
                  vendors={pricedVendors}
                  selectedVendorId={selectedVendorId}
                  quantity={quantity}
                  locked={decisionLocked}
                  onSelect={setSelectedVendorId}
                  onPreviewDocument={setSelectedDocument}
                />
              ) : (
                <ComparisonMatrix vendors={pricedVendors} selectedVendorId={activeComparison.selectedVendorId} />
              )}
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader><CardTitle>Documents</CardTitle></CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {documents.map(doc => (
                <button key={doc.id} className="rounded border p-3 text-left hover:bg-surface-bright" onClick={() => setSelectedDocument(doc)}>
                  <div className="flex items-center gap-2 mb-2"><FileText className="size-4 text-primary" /><Badge variant="neutral">{doc.category}</Badge></div>
                  <p className="break-words text-xs font-bold">{doc.name}</p>
                </button>
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="min-w-0 space-y-4">
          <CommentsPanel comparisonId={activeComparison.id} vendors={activeComparison.vendors} />
          <Card>
            <CardHeader><CardTitle>Activity History</CardTitle></CardHeader>
            <CardContent className="max-h-80 overflow-y-auto">
              <ActivityTimeline activity={activeComparison.activity} limit={10} />
            </CardContent>
          </Card>
        </div>
      </div>

      <DocumentPreviewDialog document={selectedDocument} onClose={() => setSelectedDocument(null)} />
    </div>
  );
}
