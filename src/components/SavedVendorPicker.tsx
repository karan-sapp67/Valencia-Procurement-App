import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Search, Store } from "lucide-react";
import type { SavedVendor } from "../types";
import { Input } from "./ui/field";
import { cn } from "../lib/utils";

interface SavedVendorPickerProps {
  vendors: SavedVendor[];
  onSelect: (vendor: SavedVendor) => void;
  /** Optional id of the currently linked saved vendor */
  selectedVendorId?: string;
  /** Disable the trigger entirely */
  disabled?: boolean;
  /** Hide the field completely when there are no saved vendors */
  hideWhenEmpty?: boolean;
  className?: string;
}

export function SavedVendorPicker({
  vendors,
  onSelect,
  selectedVendorId,
  disabled,
  hideWhenEmpty,
  className,
}: SavedVendorPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return vendors;
    return vendors.filter((vendor) =>
      [vendor.vendorName, vendor.gstNumber, vendor.contactPerson, vendor.email, vendor.phone]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q)),
    );
  }, [query, vendors]);

  useEffect(() => {
    function handleClick(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  if (hideWhenEmpty && !vendors.length) return null;

  const selected = selectedVendorId ? vendors.find((vendor) => vendor.id === selectedVendorId) : undefined;

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        className="focus-ring flex h-10 w-full items-center justify-between gap-2 rounded-md border border-outline-variant bg-white px-3 text-left text-sm text-on-surface disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span className="flex min-w-0 items-center gap-2">
          <Store className="size-4 shrink-0 text-secondary" />
          <span className="truncate">
            {selected ? selected.vendorName : vendors.length ? "Use a saved vendor" : "No saved vendors yet"}
          </span>
        </span>
        <ChevronDown className="size-4 shrink-0 text-secondary" />
      </button>

      {open ? (
        <div className="absolute z-30 mt-2 w-full overflow-hidden rounded-lg border border-outline-variant bg-white shadow-modal">
          <div className="border-b border-outline-variant p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-secondary" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search saved vendors"
                className="pl-9"
                autoFocus
              />
            </div>
          </div>
          <div className="max-h-64 overflow-y-auto p-1">
            {filtered.length ? (
              filtered.map((vendor) => (
                <button
                  key={vendor.id}
                  type="button"
                  onClick={() => {
                    onSelect(vendor);
                    setOpen(false);
                    setQuery("");
                  }}
                  className="flex w-full min-w-0 flex-col gap-0.5 rounded-md px-3 py-2 text-left hover:bg-surface-bright"
                >
                  <span className="break-words text-sm font-semibold text-on-surface">{vendor.vendorName}</span>
                  <span className="break-words text-xs text-secondary">
                    {vendor.gstNumber || "GST / PAN not set"}
                    {vendor.contactPerson ? ` · ${vendor.contactPerson}` : ""}
                  </span>
                </button>
              ))
            ) : (
              <p className="px-3 py-4 text-sm text-secondary">No saved vendors match.</p>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
