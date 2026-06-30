import * as React from "react";
import { cn } from "../../lib/utils";

export const inputClass =
  "focus-ring h-10 w-full min-w-0 rounded-md border border-outline-variant bg-white px-3 text-sm text-on-surface placeholder:text-outline transition-colors";

export const textareaClass =
  "focus-ring min-h-24 w-full min-w-0 rounded-md border border-outline-variant bg-white px-3 py-2 text-sm text-on-surface placeholder:text-outline transition-colors";

export function Field({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("min-w-0 space-y-1.5", className)} {...props} />;
}

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("block text-xs font-semibold text-on-surface", className)} {...props} />;
}

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => <input ref={ref} className={cn(inputClass, className)} {...props} />,
);

Input.displayName = "Input";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => <textarea ref={ref} className={cn(textareaClass, className)} {...props} />,
);

Textarea.displayName = "Textarea";

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, ...props }, ref) => <select ref={ref} className={cn(inputClass, className)} {...props} />,
);

Select.displayName = "Select";
