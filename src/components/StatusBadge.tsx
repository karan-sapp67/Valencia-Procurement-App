import type { ComparisonStatus } from "../types";
import { Badge } from "./ui/badge";

const labels: Record<ComparisonStatus, string> = {
  draft: "Draft",
  submitted: "In Review",
  "in-review": "In Review",
  active: "Active",
  accepted: "Accepted",
  denied: "Denied",
};

const variants: Record<ComparisonStatus, "neutral" | "blue" | "yellow" | "green" | "red" | "dark"> = {
  draft: "neutral",
  submitted: "yellow",
  "in-review": "yellow",
  active: "dark",
  accepted: "green",
  denied: "red",
};

export function StatusBadge({ className, status }: { className?: string; status: ComparisonStatus }) {
  return <Badge className={className} variant={variants[status]}>{labels[status]}</Badge>;
}
