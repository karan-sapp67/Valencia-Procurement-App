import { useMemo, useState } from "react";
import { FileText, Grid2X2, List, Search, UserRound } from "lucide-react";
import { useAuth } from "../features/auth/AuthProvider";
import { useComparisons } from "../lib/dataService";
import type { DocumentAsset } from "../types";
import { flattenDocuments, shortDate } from "../lib/utils";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Select } from "../components/ui/field";
import { DocumentPreviewDialog } from "../components/DocumentPreviewDialog";

export default function DocumentsPage() {
  const { profile, isDemo } = useAuth();
  const { comparisons } = useComparisons(profile, isDemo);
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"grid" | "list">("list");
  const [selected, setSelected] = useState<DocumentAsset | null>(null);
  const [employeeFilter, setEmployeeFilter] = useState("all");
  const documents = useMemo(() => flattenDocuments(comparisons), [comparisons]);
  const isAdmin = profile?.role === "admin";
  const employeeOptions = useMemo(() => {
    const options = new Map<string, string>();
    documents.forEach((document) => {
      options.set(document.uploadedBy, document.uploadedByName ?? "Unknown employee");
    });
    return Array.from(options.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [documents]);
  const filtered = documents.filter((document) => {
    const haystack = [
      document.name,
      document.category,
      document.contentType,
      document.comparisonTitle,
      document.vendorName,
      document.uploadedByName,
    ].join(" ").toLowerCase();
    const matchesQuery = haystack.includes(query.toLowerCase());
    const matchesEmployee = !isAdmin || employeeFilter === "all" || document.uploadedBy === employeeFilter;
    return matchesQuery && matchesEmployee;
  });

  return (
    <div className="space-y-6 pb-24 md:pb-0">
      <div className="min-w-0">
        <p className="text-sm text-secondary">Document library</p>
        <h1 className="text-3xl font-bold leading-tight text-on-surface sm:text-4xl">Uploaded Documents</h1>
        <p className="mt-1 break-words text-sm text-secondary">Centralized PI files, vendor quotations, signatures, and attachments.</p>
      </div>

      <Card className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
        <div className="relative w-full max-w-lg">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-secondary" />
          <input
            className="focus-ring h-10 w-full rounded-md border border-outline-variant bg-white pl-9 pr-3 text-sm"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search PDFs, images, PI files, quotations"
          />
        </div>
        <div className="flex w-full flex-wrap justify-start gap-2 md:w-auto md:justify-end md:self-auto">
          {isAdmin ? (
            <div className="relative w-full sm:w-56">
              <UserRound className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-secondary" />
              <Select
                aria-label="Filter by employee"
                value={employeeFilter}
                onChange={(event) => setEmployeeFilter(event.target.value)}
                className="pl-9"
              >
                <option value="all">All employees</option>
                {employeeOptions.map((employee) => (
                  <option key={employee.id} value={employee.id}>{employee.name}</option>
                ))}
              </Select>
            </div>
          ) : null}
          <Button variant={view === "grid" ? "primary" : "secondary"} size="icon" onClick={() => setView("grid")} aria-label="Grid view">
            <Grid2X2 className="size-4" />
          </Button>
          <Button variant={view === "list" ? "primary" : "secondary"} size="icon" onClick={() => setView("list")} aria-label="List view">
            <List className="size-4" />
          </Button>
        </div>
      </Card>

      {view === "grid" ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {filtered.map((document) => (
            <button
              key={document.id}
              type="button"
              className="rounded-lg border border-outline-variant bg-white p-4 text-left shadow-sm transition-shadow hover:shadow-soft"
              onClick={() => setSelected(document)}
            >
              <div className="mb-4 grid aspect-[4/3] place-items-center rounded-md bg-surface-bright">
                <FileText className="size-10 text-primary" />
              </div>
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 break-words text-sm font-semibold">{document.name}</p>
                <Badge className="shrink-0" variant="blue">{document.category}</Badge>
              </div>
              <p className="mt-2 text-xs text-secondary">{shortDate(document.uploadedAt)}</p>
              {isAdmin ? (
                <p className="mt-1 break-words text-xs text-secondary">Uploaded by {document.uploadedByName ?? "Unknown employee"}</p>
              ) : null}
              {document.comparisonTitle ? (
                <p className="mt-1 break-words text-xs text-secondary">{document.comparisonTitle}</p>
              ) : null}
            </button>
          ))}
          {!filtered.length ? (
            <div className="rounded-lg border border-dashed border-outline-variant bg-white p-8 text-center text-sm text-secondary sm:col-span-2 xl:col-span-4">
              No documents uploaded yet.
            </div>
          ) : null}
        </div>
      ) : (
        <Card className="divide-y divide-outline-variant overflow-hidden">
          {filtered.map((document) => (
            <div key={document.id} className="grid gap-3 p-4 md:grid-cols-[1fr_auto_auto_auto] md:items-center">
              <div className="flex min-w-0 items-center gap-3">
                <FileText className="size-5 shrink-0 text-primary" />
                <div className="min-w-0">
                  <p className="break-words font-semibold">{document.name}</p>
                  <p className="break-words text-xs text-secondary">
                    {shortDate(document.uploadedAt)}
                    {document.comparisonTitle ? ` - ${document.comparisonTitle}` : ""}
                  </p>
                </div>
              </div>
              <Badge className="w-fit" variant="blue">{document.category}</Badge>
              {isAdmin ? (
                <span className="break-words text-sm text-secondary">Uploaded by {document.uploadedByName ?? "Unknown employee"}</span>
              ) : null}
              <Button variant="secondary" size="sm" className="w-full sm:w-auto" onClick={() => setSelected(document)}>Preview</Button>
            </div>
          ))}
          {!filtered.length ? (
            <div className="p-8 text-center text-sm text-secondary">No documents uploaded yet.</div>
          ) : null}
        </Card>
      )}

      <DocumentPreviewDialog document={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
