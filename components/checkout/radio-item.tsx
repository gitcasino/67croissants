"use client";

import { Check } from "lucide-react";

export function RadioItem({
  title,
  subtitle,
  price,
  checked,
  onSelect,
}: {
  title: string;
  subtitle: string;
  price: string;
  checked: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex w-full items-center gap-3 rounded-xl border p-4 text-left transition-colors ${
        checked ? "border-primary bg-primary/5" : "hover:bg-muted"
      }`}
    >
      <span
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
          checked ? "border-primary" : "border-muted-foreground/30"
        }`}
      >
        {checked && <span className="h-2.5 w-2.5 rounded-full bg-primary" />}
      </span>
      <span className="flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="block text-xs text-muted-foreground">{subtitle}</span>
      </span>
      <span className="text-sm font-semibold">{price}</span>
    </button>
  );
}
