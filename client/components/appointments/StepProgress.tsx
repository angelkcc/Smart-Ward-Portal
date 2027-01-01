"use client";

import { Icon, type IconName } from "@/components/ui/Icon";
import { useI18n } from "@/context/I18nContext";
import { cn } from "@/lib/format";

const STEPS: { key: "book.step1" | "book.step2" | "book.step3" | "book.step4" | "book.step5"; icon: IconName }[] = [
  { key: "book.step1", icon: "clipboard" },
  { key: "book.step2", icon: "user" },
  { key: "book.step3", icon: "clock" },
  { key: "book.step4", icon: "wallet" },
  { key: "book.step5", icon: "checkCircle" },
];

/** The five-step indicator. Steps already passed can be clicked to go back. */
export function StepProgress({ current, onGo }: { current: number; onGo: (step: number) => void }) {
  const { t } = useI18n();
  return (
    <nav aria-label={t("book.progress")} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="mb-3 text-sm font-semibold text-slate-600 sm:hidden">
        {t("book.stepOf").replace("{n}", String(current + 1))} · {t(STEPS[current]!.key)}
      </p>
      <ol className="flex items-start">
        {STEPS.map((step, index) => {
          const done = index < current;
          const active = index === current;
          return (
            <li key={step.key} className="relative flex flex-1 flex-col items-center">
              {index > 0 && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute right-1/2 top-5 h-0.5 w-full -translate-y-1/2",
                    index <= current ? "bg-teal-600" : "bg-slate-200",
                  )}
                />
              )}
              <button
                type="button"
                disabled={!done}
                onClick={() => onGo(index)}
                aria-current={active ? "step" : undefined}
                aria-label={t(step.key)}
                className={cn(
                  "relative z-10 flex h-10 w-10 items-center justify-center rounded-full border-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:cursor-default",
                  active
                    ? "border-blue-900 bg-blue-900 text-white ring-4 ring-blue-100"
                    : done
                      ? "border-teal-700 bg-teal-700 text-white"
                      : "border-slate-300 bg-white text-slate-400",
                )}
              >
                <Icon name={done ? "checkCircle" : step.icon} className="h-5 w-5" />
              </button>
              <span
                className={cn(
                  "mt-2 hidden text-center text-sm sm:block",
                  active ? "font-bold text-blue-900" : "font-medium text-slate-600",
                )}
              >
                {t(step.key)}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
