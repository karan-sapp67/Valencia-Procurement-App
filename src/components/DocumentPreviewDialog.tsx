import * as Dialog from "@radix-ui/react-dialog";
import { Download, ExternalLink, FileText, X } from "lucide-react";
import type { DocumentAsset } from "../types";
import { Button } from "./ui/button";

function isImageDocument(document: DocumentAsset) {
  return document.contentType.startsWith("image/") || /\.(png|jpe?g|webp)$/i.test(document.name);
}

function isPdfDocument(document: DocumentAsset) {
  return document.contentType === "application/pdf" || /\.pdf$/i.test(document.name);
}

export function DocumentPreviewDialog({
  document,
  onClose,
}: {
  document: DocumentAsset | null;
  onClose: () => void;
}) {
  const previewUrl = document && isPdfDocument(document) ? `${document.url}#toolbar=1&navpanes=0&view=FitH` : document?.url;

  return (
    <Dialog.Root open={Boolean(document)} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" />
        <Dialog.Content className="fixed inset-x-2 bottom-[calc(0.5rem+env(safe-area-inset-bottom))] top-2 z-50 flex min-h-0 flex-col overflow-hidden rounded-lg bg-white shadow-modal sm:bottom-auto sm:left-1/2 sm:right-auto sm:top-1/2 sm:h-[86dvh] sm:w-[94vw] sm:max-w-6xl sm:-translate-x-1/2 sm:-translate-y-1/2">
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-outline-variant px-3 py-3 sm:gap-3 sm:px-4">
            <div className="min-w-0">
              <Dialog.Title className="truncate text-sm font-semibold">{document?.name ?? "Document preview"}</Dialog.Title>
              <Dialog.Description className="truncate text-xs text-secondary">
                {document?.comparisonTitle ? `${document.comparisonTitle}${document.vendorName ? ` - ${document.vendorName}` : ""}` : "Uploaded document"}
              </Dialog.Description>
            </div>
            <div className="flex shrink-0 items-center gap-1 sm:gap-2">
              {document ? (
                <>
                  <Button variant="secondary" size="sm" asChild>
                    <a href={document.url} target="_blank" rel="noreferrer">
                      <ExternalLink className="size-3" />
                      <span className="hidden sm:inline">Open</span>
                    </a>
                  </Button>
                  <Button variant="secondary" size="sm" asChild>
                    <a href={document.url} download={document.name}>
                      <Download className="size-3" />
                      <span className="hidden sm:inline">Download</span>
                    </a>
                  </Button>
                </>
              ) : null}
              <Dialog.Close asChild>
                <Button variant="ghost" size="icon">
                  <X className="size-4" />
                </Button>
              </Dialog.Close>
            </div>
          </div>

          <div className="min-h-0 flex-1 bg-surface-bright">
            {document && isImageDocument(document) ? (
              <div className="grid h-full place-items-center p-4">
                <img src={document.url} alt={document.name} className="max-h-full max-w-full rounded-md object-contain shadow-soft" />
              </div>
            ) : document && isPdfDocument(document) ? (
              <object data={previewUrl} type="application/pdf" className="h-full w-full">
                <iframe title={document.name} src={previewUrl} className="h-full w-full" />
              </object>
            ) : document ? (
              <div className="grid h-full place-items-center p-8 text-center">
                <div>
                  <div className="mx-auto mb-3 grid size-14 place-items-center rounded-full bg-secondary-container text-primary">
                    <FileText className="size-7" />
                  </div>
                  <p className="font-semibold text-on-surface">Preview is available for PDF and image files.</p>
                  <p className="mt-1 text-sm text-secondary">Open or download this file to view it.</p>
                </div>
              </div>
            ) : null}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
