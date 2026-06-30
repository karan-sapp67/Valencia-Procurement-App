import { useCallback, useRef, useState } from "react";
import { useDropzone } from "react-dropzone";
import { FileUp, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import type { DocumentAsset, DocumentCategory, UserProfile } from "../types";
import { uploadDocument } from "../lib/dataService";
import { cn } from "../lib/utils";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";

function uploadErrorMessage(error: unknown) {
  const code = typeof error === "object" && error && "code" in error ? String((error as { code?: string }).code) : "";
  const message = error instanceof Error ? error.message : "";
  if (code.includes("storage/unauthorized") || /permission|unauthorized/i.test(message)) {
    return "Firebase blocked the upload. Publish the updated Storage rules and Firestore documents rule.";
  }
  if (code.includes("storage/quota-exceeded")) return "Firebase Storage quota is exceeded.";
  if (code.includes("storage/canceled")) return "Upload was canceled.";
  if (message) return message;
  return "Upload failed. Check Firebase Storage rules and try again.";
}

export function FileDropzone({
  category,
  profile,
  isDemo,
  comparisonId,
  vendorId,
  files,
  onUploaded,
  compact = false,
}: {
  category: DocumentCategory;
  profile: UserProfile;
  isDemo: boolean;
  comparisonId?: string;
  vendorId?: string;
  files: DocumentAsset[];
  onUploaded: (files: DocumentAsset[]) => void;
  compact?: boolean;
}) {
  const [progress, setProgress] = useState<number | null>(null);
  const progressStateRef = useRef({ value: 0, updatedAt: 0 });

  const updateProgress = useCallback((nextProgress: number) => {
    const now = Date.now();
    const previous = progressStateRef.current;
    if (nextProgress < 100 && nextProgress - previous.value < 5 && now - previous.updatedAt < 150) {
      return;
    }
    progressStateRef.current = { value: nextProgress, updatedAt: now };
    setProgress(nextProgress);
  }, []);

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      if (!acceptedFiles.length) return;
      try {
        const uploaded: DocumentAsset[] = [];
        for (const file of acceptedFiles) {
          const asset = await uploadDocument(file, category, profile, isDemo, comparisonId, vendorId, updateProgress);
          uploaded.push(asset);
        }
        onUploaded([...files, ...uploaded]);
        toast.success(`${uploaded.length} document${uploaded.length > 1 ? "s" : ""} uploaded`);
      } catch (error) {
        console.error(error);
        toast.error(uploadErrorMessage(error));
      } finally {
        progressStateRef.current = { value: 0, updatedAt: 0 };
        setProgress(null);
      }
    },
    [category, comparisonId, files, isDemo, onUploaded, profile, updateProgress, vendorId],
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: true,
    disabled: progress !== null,
    accept: {
      "application/pdf": [".pdf"],
      "image/*": [".png", ".jpg", ".jpeg", ".webp"],
      "application/msword": [".doc"],
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
      "application/vnd.ms-excel": [".xls"],
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"],
      "text/csv": [".csv"],
    },
  });

  return (
    <div className="min-w-0 max-w-full space-y-2 overflow-hidden">
      <div
        {...getRootProps()}
        className={cn(
          "max-w-full cursor-pointer rounded-lg border-2 border-dashed border-outline-variant bg-surface-bright p-5 text-center transition-colors hover:border-primary hover:bg-surface-container-low",
          compact && "p-3",
          isDragActive && "border-primary bg-secondary-container/40",
          progress !== null && "cursor-wait opacity-80",
        )}
      >
        <input {...getInputProps()} />
        <div className="mx-auto mb-2 grid size-10 place-items-center rounded-full bg-secondary-container text-primary">
          {progress === null ? <FileUp className="size-5" /> : <Loader2 className="size-5 animate-spin" />}
        </div>
        <p className="text-sm font-semibold text-on-surface">
          {isDragActive ? "Drop files here" : compact ? "Upload files" : `Upload ${category} documents`}
        </p>
        <p className="text-xs text-secondary">PDF, images, Word, Excel, or CSV</p>
        {progress !== null ? (
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-container">
            <div className="h-full rounded-full bg-primary-container" style={{ width: `${progress}%` }} />
          </div>
        ) : null}
      </div>

      {files.length ? (
        <div className="min-w-0 max-w-full space-y-2 overflow-hidden">
          {files.map((file) => (
            <div
              key={file.id}
              className="grid min-w-0 max-w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 overflow-hidden rounded-md border border-outline-variant bg-white px-3 py-2"
            >
              <a
                className="block min-w-0 max-w-full overflow-hidden text-ellipsis whitespace-nowrap text-sm font-medium text-on-surface hover:text-primary"
                href={file.url}
                target="_blank"
                rel="noreferrer"
                title={file.name}
              >
                {file.name}
              </a>
              <div className="flex min-w-0 shrink-0 items-center gap-1 sm:gap-2">
                <Badge className="shrink-0" variant="blue">{file.category}</Badge>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  onClick={(event) => {
                    event.stopPropagation();
                    onUploaded(files.filter((item) => item.id !== file.id));
                  }}
                >
                  <X className="size-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
