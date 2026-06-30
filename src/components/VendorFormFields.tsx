import { useEffect, useState, type ReactNode } from "react";
import { cn, isValidGstNumber, normalizeGstNumber } from "../lib/utils";
import { noSpinnerNumberProps } from "../lib/inputHelpers";
import { Field, Input, Label, Textarea } from "./ui/field";

export interface VendorFormValues {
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
}

export type VendorFormErrors = Partial<Record<keyof VendorFormValues, string>>;

interface VendorFormFieldsProps {
  vendor: VendorFormValues;
  errors?: VendorFormErrors;
  onChange: (patch: Partial<VendorFormValues>) => void;
  /** Hide the contact-detail section header so this can sit inside another card */
  hideHeader?: boolean;
  /** When true, all inputs are read-only (e.g. summary view) */
  readOnly?: boolean;
  showQuoteFields?: boolean;
  finalAmountSlot?: ReactNode;
}

function intDisplay(value: number, allowZero = false) {
  if (!Number.isFinite(value)) return "";
  if (value > 0) return String(value);
  if (allowZero && value === 0) return "0";
  return "";
}

/**
 * Restricts a string to a non-negative decimal with at most `decimals` decimal places.
 * Returns the cleaned string the user is allowed to see in the input.
 */
function clampDecimal(raw: string, decimals = 2) {
  const cleaned = raw.replace(/[^\d.]/g, "");
  const firstDot = cleaned.indexOf(".");
  if (firstDot === -1) return cleaned;
  const whole = cleaned.slice(0, firstDot);
  const dec = cleaned.slice(firstDot + 1).replace(/\./g, "");
  return `${whole}.${dec.slice(0, decimals)}`;
}

function clampInteger(raw: string, max?: number) {
  const cleaned = raw.replace(/\D/g, "");
  if (max !== undefined && cleaned.length > max) return cleaned.slice(0, max);
  return cleaned;
}

function decimalDisplay(value: number, showZero = false) {
  if (!Number.isFinite(value)) return "";
  if (value > 0 || showZero) return value.toFixed(2);
  return "";
}

function editingDecimalDisplay(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "";
  return String(value);
}

function DecimalTextInput({
  value,
  placeholder,
  readOnly,
  className,
  showZero,
  onValueChange,
}: {
  value: number;
  placeholder: string;
  readOnly?: boolean;
  className?: string;
  showZero?: boolean;
  onValueChange: (value: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(decimalDisplay(value, showZero));

  useEffect(() => {
    if (!editing) {
      setDraft(decimalDisplay(value, showZero));
    }
  }, [editing, showZero, value]);

  return (
    <Input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      value={editing ? draft : decimalDisplay(value, showZero)}
      placeholder={placeholder}
      readOnly={readOnly}
      className={className}
      onFocus={() => {
        setEditing(true);
        setDraft(editingDecimalDisplay(value));
      }}
      onBlur={() => {
        setEditing(false);
        setDraft(decimalDisplay(value, showZero));
      }}
      onChange={(event) => {
        const allowed = clampDecimal(event.target.value, 2);
        setDraft(allowed);
        onValueChange(allowed === "" || allowed === "." ? 0 : Number(allowed));
      }}
    />
  );
}

export function VendorFormFields({ vendor, errors, onChange, readOnly, showQuoteFields = true, finalAmountSlot }: VendorFormFieldsProps) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Field className="md:col-span-2">
        <Label>Vendor Name</Label>
        <Input
          value={vendor.vendorName}
          placeholder="e.g. Acme Solutions Pvt Ltd"
          readOnly={readOnly}
          className={cn(errors?.vendorName && "border-error")}
          onChange={(event) => onChange({ vendorName: event.target.value })}
        />
        {errors?.vendorName ? <p className="text-xs text-error">{errors.vendorName}</p> : null}
      </Field>

      <Field>
        <Label>GST / PAN Number</Label>
        <Input
          value={vendor.gstNumber}
          placeholder="27ABCDE1234F1Z5 or ABCDE1234F"
          maxLength={15}
          readOnly={readOnly}
          className={cn(errors?.gstNumber && "border-error")}
          onChange={(event) => onChange({ gstNumber: normalizeGstNumber(event.target.value) })}
        />
        {errors?.gstNumber ? <p className="text-xs text-error">{errors.gstNumber}</p> : null}
      </Field>

      <Field>
        <Label>Contact Person</Label>
        <Input
          value={vendor.contactPerson}
          placeholder="Full name"
          readOnly={readOnly}
          className={cn(errors?.contactPerson && "border-error")}
          onChange={(event) => onChange({ contactPerson: event.target.value })}
        />
        {errors?.contactPerson ? <p className="text-xs text-error">{errors.contactPerson}</p> : null}
      </Field>

      <Field>
        <Label>Email</Label>
        <Input
          type="email"
          value={vendor.email}
          placeholder="vendor@example.com"
          readOnly={readOnly}
          className={cn(errors?.email && "border-error")}
          onChange={(event) => onChange({ email: event.target.value })}
        />
        {errors?.email ? <p className="text-xs text-error">{errors.email}</p> : null}
      </Field>

      <Field>
        <Label>Phone</Label>
        <Input
          type="tel"
          inputMode="numeric"
          value={vendor.phone}
          placeholder="9876543210"
          maxLength={10}
          readOnly={readOnly}
          className={cn(errors?.phone && "border-error")}
          onChange={(event) => onChange({ phone: clampInteger(event.target.value, 10) })}
        />
        <p className="text-[11px] text-secondary">10-digit Indian mobile number, no spaces or country code.</p>
        {errors?.phone ? <p className="text-xs text-error">{errors.phone}</p> : null}
      </Field>

      <Field className="md:col-span-2">
        <Label>Address</Label>
        <Textarea
          value={vendor.address}
          placeholder="Full registered address"
          readOnly={readOnly}
          className={cn(errors?.address && "border-error")}
          onChange={(event) => onChange({ address: event.target.value })}
        />
        {errors?.address ? <p className="text-xs text-error">{errors.address}</p> : null}
      </Field>

      {showQuoteFields ? (
        <>
      <Field>
        <Label>Unit Base Price (₹)</Label>
        <DecimalTextInput
          value={vendor.basePrice}
          placeholder="e.g. 4.95"
          readOnly={readOnly}
          className={cn(errors?.basePrice && "border-error")}
          showZero
          onValueChange={(value) => onChange({ basePrice: value })}
        />
        {errors?.basePrice ? <p className="text-xs text-error">{errors.basePrice}</p> : null}
      </Field>

      <Field>
        <Label>GST / TDS %</Label>
        <DecimalTextInput
          value={vendor.gstRate}
          placeholder="e.g. 18.00"
          readOnly={readOnly}
          className={cn(errors?.gstRate && "border-error")}
          showZero
          onValueChange={(value) => onChange({ gstRate: value })}
        />
        {errors?.gstRate ? <p className="text-xs text-error">{errors.gstRate}</p> : null}
      </Field>

      <Field>
        <Label>Delivery Charges (₹)</Label>
        <DecimalTextInput
          value={vendor.deliveryCharges}
          placeholder="0.00"
          readOnly={readOnly}
          className={cn(errors?.deliveryCharges && "border-error")}
          showZero
          onValueChange={(value) => onChange({ deliveryCharges: value })}
        />
        <p className="text-[11px] text-secondary">Defaults to 0 if not specified.</p>
        {errors?.deliveryCharges ? <p className="text-xs text-error">{errors.deliveryCharges}</p> : null}
      </Field>

      <Field>
        <Label>Delivery Timeline (days)</Label>
        <Input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          {...noSpinnerNumberProps}
          value={intDisplay(vendor.deliveryTimelineDays)}
          placeholder="e.g. 7"
          readOnly={readOnly}
          className={cn(errors?.deliveryTimelineDays && "border-error")}
          onChange={(event) => {
            const allowed = clampInteger(event.target.value);
            onChange({ deliveryTimelineDays: allowed === "" ? 0 : Math.min(Number(allowed), 365) });
          }}
        />
        <p className="text-[11px] text-secondary">Maximum 365 days.</p>
        {errors?.deliveryTimelineDays ? <p className="text-xs text-error">{errors.deliveryTimelineDays}</p> : null}
      </Field>

      <Field>
        <Label>Warranty (months)</Label>
        <Input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          {...noSpinnerNumberProps}
          value={intDisplay(vendor.warrantyMonths, true)}
          placeholder="0"
          readOnly={readOnly}
          className={cn(errors?.warrantyMonths && "border-error")}
          onChange={(event) => {
            const allowed = clampInteger(event.target.value);
            onChange({ warrantyMonths: allowed === "" ? 0 : Number(allowed) });
          }}
        />
        {errors?.warrantyMonths ? <p className="text-xs text-error">{errors.warrantyMonths}</p> : null}
      </Field>

      {finalAmountSlot ? <div>{finalAmountSlot}</div> : null}
        </>
      ) : null}

      <Field className="md:col-span-2">
        <Label>Notes</Label>
        <Textarea
          value={vendor.notes}
          placeholder="Internal notes about this vendor"
          readOnly={readOnly}
          onChange={(event) => onChange({ notes: event.target.value })}
        />
      </Field>
    </div>
  );
}

export function validateVendorFields(vendor: VendorFormValues, options: { requireQuoteFields?: boolean } = {}): VendorFormErrors {
  const requireQuoteFields = options.requireQuoteFields ?? true;
  const errors: VendorFormErrors = {};
  if (!vendor.vendorName.trim()) errors.vendorName = "Vendor name is required";
  if (!isValidGstNumber(vendor.gstNumber)) {
    errors.gstNumber = "Enter a valid GSTIN or PAN";
  }
  if (!vendor.contactPerson.trim()) errors.contactPerson = "Contact person is required";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(vendor.email.trim())) errors.email = "Enter a valid email";
  if (!/^[6-9]\d{9}$/.test(vendor.phone)) errors.phone = "Enter a valid 10-digit mobile number";
  if (!vendor.address.trim()) errors.address = "Address is required";
  if (requireQuoteFields && !(vendor.basePrice > 0)) errors.basePrice = "Unit base price must be greater than 0";
  if (vendor.gstRate < 0) errors.gstRate = "GST / TDS cannot be negative";
  if (vendor.deliveryCharges < 0) errors.deliveryCharges = "Delivery charges cannot be negative";
  if (requireQuoteFields && !(vendor.deliveryTimelineDays > 0)) errors.deliveryTimelineDays = "Delivery timeline is required";
  if (vendor.deliveryTimelineDays > 365) errors.deliveryTimelineDays = "Delivery timeline cannot exceed 365 days";
  if (vendor.warrantyMonths < 0) errors.warrantyMonths = "Warranty cannot be negative";
  return errors;
}

export const blankVendorForm: VendorFormValues = {
  vendorName: "",
  gstNumber: "",
  contactPerson: "",
  email: "",
  phone: "",
  address: "",
  basePrice: 0,
  gstRate: 0,
  deliveryCharges: 0,
  deliveryTimelineDays: 0,
  warrantyMonths: 0,
  notes: "",
};
