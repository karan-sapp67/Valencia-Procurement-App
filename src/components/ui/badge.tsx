import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

const badgeVariants = cva("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold", {
  variants: {
    variant: {
      neutral: "border-outline-variant bg-surface-container-low text-secondary",
      blue: "border-primary-container/20 bg-primary-container/10 text-primary",
      yellow: "border-amber-300 bg-amber-100 text-amber-800",
      green: "border-tertiary-container/20 bg-tertiary-container/10 text-tertiary",
      red: "border-error/20 bg-error-container text-error",
      dark: "border-secondary/20 bg-secondary/10 text-secondary",
    },
  },
  defaultVariants: {
    variant: "neutral",
  },
});

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant, className }))} {...props} />;
}
