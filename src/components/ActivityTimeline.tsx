import { Clock3 } from "lucide-react";
import type { ActivityLog } from "../types";
import { timeAgo } from "../lib/utils";

export function ActivityTimeline({ activity, limit }: { activity: ActivityLog[]; limit?: number }) {
  const visible = typeof limit === "number" ? activity.slice(0, limit) : activity;
  const hiddenCount = Math.max(activity.length - visible.length, 0);

  return (
    <div className="space-y-2">
      {visible.map((item) => (
        <div key={item.id} className="flex gap-2">
          <div className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-secondary-container text-primary">
            <Clock3 className="size-3" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="text-xs font-bold text-on-surface">{item.action}</p>
              <span className="text-[10px] text-secondary">{timeAgo(item.timestamp)}</span>
            </div>
            <p className="text-[11px] leading-tight text-secondary">
              {item.actorName} {item.detail ? `- ${item.detail}` : ""}
            </p>
          </div>
        </div>
      ))}
      {hiddenCount ? (
        <p className="rounded-md bg-surface-container-low px-2 py-1 text-[10px] font-semibold text-secondary text-center">
          {hiddenCount} older activit{hiddenCount === 1 ? "y" : "ies"} hidden
        </p>
      ) : null}
    </div>
  );
}
