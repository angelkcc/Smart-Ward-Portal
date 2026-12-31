import { Icon, type IconName } from "@/components/ui/Icon";
import { cn } from "@/lib/format";
import type { PaymentMethod } from "@/types";

/** One selectable payment card (selected, unselected and disabled looks). */
export function PaymentOptionCard({
  value,
  checked,
  disabled,
  icon,
  title,
  description,
  onSelect,
}: {
  value: PaymentMethod;
  checked: boolean;
  disabled?: boolean;
  icon: IconName;
  title: string;
  description: string;
  onSelect: () => void;
}) {
  const selected = checked && !disabled;
  return (
    <label
      className={cn(
        "flex gap-4 rounded-xl border p-4 transition-colors",
        "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-teal-600",
        disabled
          ? "cursor-not-allowed border-slate-200 bg-slate-50"
          : selected
            ? "cursor-pointer border-blue-800 bg-blue-50 ring-1 ring-blue-800"
            : "cursor-pointer border-slate-300 bg-white hover:border-blue-300 hover:bg-blue-50/50",
      )}
    >
      <input
        type="radio"
        name="payment_method"
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={onSelect}
        className="sr-only"
      />
      <span
        className={cn(
          "flex h-11 w-11 shrink-0 items-center justify-center rounded-lg",
          disabled
            ? "bg-slate-200 text-slate-500"
            : selected
              ? "bg-blue-900 text-white"
              : "bg-blue-50 text-blue-900",
        )}
      >
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "block text-base font-semibold",
            disabled ? "text-slate-500" : "text-slate-900",
          )}
        >
          {title}
        </span>
        <span
          className={cn(
            "mt-0.5 block text-sm leading-6",
            disabled ? "text-slate-500" : "text-slate-600",
          )}
        >
          {description}
        </span>
      </span>
      <span
        aria-hidden="true"
        className={cn(
          "mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
          selected ? "border-blue-800 bg-blue-800" : "border-slate-300 bg-white",
        )}
      >
        {selected && <span className="h-2 w-2 rounded-full bg-white" />}
      </span>
    </label>
  );
}
