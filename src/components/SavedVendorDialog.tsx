import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Save, X } from "lucide-react";
import { toast } from "sonner";
import type { SavedVendor, UserProfile } from "../types";
import { Button } from "./ui/button";
import {
  VendorFormFields,
  blankVendorForm,
  validateVendorFields,
  type VendorFormErrors,
  type VendorFormValues,
} from "./VendorFormFields";
import { saveSavedVendor, savedVendorDocumentId } from "../lib/dataService";

interface SavedVendorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profile: UserProfile;
  isDemo: boolean;
  /** Pass an existing vendor to edit; omit to create a new one. */
  vendor?: SavedVendor;
  onSaved?: (vendor: SavedVendor) => void;
  showQuoteFields?: boolean;
}

function vendorToForm(vendor: SavedVendor): VendorFormValues {
  return {
    vendorName: vendor.vendorName,
    gstNumber: vendor.gstNumber,
    contactPerson: vendor.contactPerson,
    email: vendor.email,
    phone: vendor.phone,
    address: vendor.address,
    basePrice: vendor.basePrice,
    gstRate: vendor.gstRate,
    deliveryCharges: vendor.deliveryCharges,
    deliveryTimelineDays: vendor.deliveryTimelineDays,
    warrantyMonths: vendor.warrantyMonths,
    notes: vendor.notes,
  };
}

export function SavedVendorDialog({ open, onOpenChange, profile, isDemo, vendor, onSaved, showQuoteFields = true }: SavedVendorDialogProps) {
  const [form, setForm] = useState<VendorFormValues>(vendor ? vendorToForm(vendor) : blankVendorForm);
  const [errors, setErrors] = useState<VendorFormErrors>({});
  const [saving, setSaving] = useState(false);
  const editingExisting = Boolean(vendor?.id);

  useEffect(() => {
    if (open) {
      setForm(vendor ? vendorToForm(vendor) : blankVendorForm);
      setErrors({});
    }
  }, [open, vendor]);

  function update(patch: Partial<VendorFormValues>) {
    setForm((current) => ({ ...current, ...patch }));
  }

  async function handleSave() {
    const validationErrors = validateVendorFields(form, { requireQuoteFields: showQuoteFields });
    if (Object.keys(validationErrors).length) {
      setErrors(validationErrors);
      toast.error("Please fix the highlighted vendor fields.");
      return;
    }
    setSaving(true);
    const now = new Date().toISOString();
    const next: SavedVendor = {
      id: editingExisting ? vendor!.id : savedVendorDocumentId(form),
      ...form,
      ...(!showQuoteFields
        ? {
            basePrice: 0,
            gstRate: 0,
            deliveryCharges: 0,
            deliveryTimelineDays: 0,
            warrantyMonths: 0,
          }
        : {}),
      createdBy: vendor?.createdBy ?? profile.uid,
      createdByName: vendor?.createdByName ?? profile.displayName,
      createdAt: vendor?.createdAt ?? now,
      updatedAt: now,
    };
    try {
      await saveSavedVendor(next, isDemo);
      toast.success(editingExisting ? "Vendor updated." : "Vendor saved.");
      onSaved?.(next);
      onOpenChange(false);
    } catch (error) {
      console.error(error);
      toast.error("Could not save vendor. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" />
        <Dialog.Content className="fixed inset-x-2 bottom-[calc(0.5rem+env(safe-area-inset-bottom))] top-2 z-50 flex min-h-0 flex-col overflow-hidden rounded-lg bg-white shadow-modal sm:bottom-auto sm:left-1/2 sm:right-auto sm:top-1/2 sm:max-h-[90dvh] sm:w-[94vw] sm:max-w-3xl sm:-translate-x-1/2 sm:-translate-y-1/2">
          <div className="flex shrink-0 items-start justify-between gap-3 border-b border-outline-variant px-4 py-4 sm:items-center sm:px-5">
            <div className="min-w-0">
              <Dialog.Title className="text-lg font-semibold text-on-surface">
                {editingExisting ? "Edit saved vendor" : "Add new vendor"}
              </Dialog.Title>
              <Dialog.Description className="break-words text-xs text-secondary">
                Saved vendors can be reused across comparisons.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Close">
                <X className="size-4" />
              </Button>
            </Dialog.Close>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
            <VendorFormFields vendor={form} errors={errors} onChange={update} showQuoteFields={showQuoteFields} />
          </div>

          <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-outline-variant bg-surface-container-lowest px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 sm:flex-row sm:items-center sm:justify-end sm:px-5 sm:pb-3">
            <Button type="button" variant="secondary" className="w-full sm:w-auto" onClick={() => onOpenChange(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="button" className="w-full sm:w-auto" onClick={() => void handleSave()} disabled={saving}>
              <Save className="size-4" />
              {saving ? "Saving" : editingExisting ? "Update vendor" : "Save vendor"}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
