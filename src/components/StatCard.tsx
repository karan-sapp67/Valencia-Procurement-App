import { Link } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import { Card } from "./ui/card";
import { cn } from "../lib/utils";

export function StatCard({
  label,
  value,
  icon: Icon,
  tone = "blue",
  detail,
  to,
}: {
  label: string;
  value: string | number;
  icon: LucideIcon;
  tone?: "blue" | "green" | "slate" | "red";
  detail?: string;
  to?: string;
}) {
  const toneClass = {
    blue: "bg-primary-container/10 text-primary",
    green: "bg-tertiary-container/10 text-tertiary",
    slate: "bg-secondary/10 text-secondary",
    red: "bg-error-container text-error",
  }[tone];

  const content = (
    <Card className={cn("h-full p-3 transition-shadow hover:shadow-soft sm:p-4", to && "cursor-pointer hover:border-primary")}>
      <div className="mb-3 flex items-start justify-between gap-2 sm:gap-3">
        <p className="min-w-0 break-words text-xs font-medium leading-snug text-secondary sm:text-sm">{label}</p>
        <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg sm:size-9", toneClass)}>
          <Icon className="size-3.5 sm:size-4" />
        </span>
      </div>
      <div className="break-words text-xl font-bold leading-tight text-on-surface sm:text-3xl">{value}</div>
      {detail ? <p className="mt-2 break-words text-[11px] leading-snug text-secondary sm:text-xs">{detail}</p> : null}
    </Card>
  );

  if (!to) return content;

  return (
    <Link to={to} className="focus-ring block h-full rounded-lg" aria-label={`Open ${label}`}>
      {content}
    </Link>
  );
}
