import { useMemo, useState } from "react";
import { MessageSquare, Reply, Send } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../features/auth/AuthProvider";
import { addComment, useComments } from "../lib/dataService";
import { initials, makeId, timeAgo } from "../lib/utils";
import type { CommentThread, VendorQuote } from "../types";
import { Button } from "./ui/button";
import { Textarea } from "./ui/field";

export function CommentsPanel({ comparisonId, vendors = [] }: { comparisonId: string; vendors?: VendorQuote[] }) {
  const { profile, isDemo } = useAuth();
  const { comments } = useComments(comparisonId, isDemo);
  const [body, setBody] = useState("");
  const [parentId, setParentId] = useState<string | undefined>();
  const [vendorId, setVendorId] = useState<string>("");
  const [expanded, setExpanded] = useState(false);

  const roots = useMemo(() => comments.filter((comment) => !comment.parentId), [comments]);
  const visibleRoots = expanded ? roots : roots.slice(0, 2);

  async function submit() {
    if (!profile || !body.trim()) return;
    const comment: CommentThread = {
      id: makeId("comment"),
      comparisonId,
      parentId,
      vendorId: vendorId || undefined,
      body: body.trim(),
      createdBy: profile.uid,
      createdByName: profile.displayName,
      role: profile.role,
      createdAt: new Date().toISOString(),
    };
    await addComment(comment, isDemo);
    setBody("");
    setParentId(undefined);
    setVendorId("");
    toast.success("Remark added");
  }

  function renderComment(comment: CommentThread, nested = false) {
    const replies = comments.filter((item) => item.parentId === comment.id);
    const vendor = vendors.find((item) => item.id === comment.vendorId);
    return (
      <div key={comment.id} className={nested ? "ml-4 border-l border-outline-variant pl-3 sm:ml-8" : ""}>
        <div className="flex gap-3">
          <div className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-container text-xs font-bold text-white">
            {initials(comment.createdByName)}
          </div>
          <div className="min-w-0 flex-1 rounded-lg border border-outline-variant bg-surface-container-low p-3">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-on-surface">{comment.createdByName}</span>
              <span className="text-xs text-secondary">{timeAgo(comment.createdAt)}</span>
            </div>
            {vendor ? <p className="mb-1 break-words text-xs font-semibold text-primary">@{vendor.vendorName}</p> : null}
            <p className="break-words text-sm text-on-surface-variant">{comment.body}</p>
            {!nested ? (
              <button
                type="button"
                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary"
                onClick={() => setParentId(comment.id)}
              >
                <Reply className="size-3" />
                Reply
              </button>
            ) : null}
          </div>
        </div>
        {replies.length ? <div className="mt-3 space-y-3">{replies.map((reply) => renderComment(reply, true))}</div> : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col rounded-lg border border-outline-variant bg-white">
      <div className="flex items-center gap-2 border-b border-outline-variant p-3 sm:p-4">
        <MessageSquare className="size-5 shrink-0 text-primary" />
        <h3 className="text-headline-sm font-semibold">Admin Remarks</h3>
        <span className="ml-auto rounded-full bg-surface-container-low px-2 py-0.5 text-xs font-semibold text-secondary">
          {comments.length}
        </span>
      </div>
      <div className="max-h-96 space-y-3 overflow-y-auto p-3 sm:p-4">
        {visibleRoots.length ? visibleRoots.map((comment) => renderComment(comment)) : <p className="text-sm text-secondary">No remarks yet.</p>}
        {roots.length > 2 ? (
          <button
            type="button"
            className="text-xs font-semibold text-primary"
            onClick={() => setExpanded((value) => !value)}
          >
            {expanded ? "Show fewer remarks" : `Show ${roots.length - 2} more remark${roots.length - 2 === 1 ? "" : "s"}`}
          </button>
        ) : null}
      </div>
      <div className="border-t border-outline-variant p-3">
        {parentId ? (
          <div className="mb-2 flex items-center justify-between rounded-md bg-secondary-container px-3 py-2 text-xs font-semibold text-primary">
            Replying in thread
            <button type="button" onClick={() => setParentId(undefined)}>Cancel</button>
          </div>
        ) : null}
        <div className="mb-2 flex gap-2">
          <select
            className="h-9 w-full rounded-md border border-outline-variant bg-white px-2 text-xs text-secondary"
            value={vendorId}
            onChange={(event) => setVendorId(event.target.value)}
          >
            <option value="">General note</option>
            {vendors.map((vendor) => (
              <option key={vendor.id} value={vendor.id}>
                {vendor.vendorName}
              </option>
            ))}
          </select>
        </div>
        <Textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder="Add a remark, mention an employee, or leave vendor-specific notes..."
          className="min-h-14"
        />
        <div className="mt-3 flex justify-end">
          <Button type="button" className="w-full sm:w-auto" onClick={() => void submit()}>
            <Send className="size-4" />
            Send
          </Button>
        </div>
      </div>
    </div>
  );
}
