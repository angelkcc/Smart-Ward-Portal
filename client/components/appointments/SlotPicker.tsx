"use client";

import { useEffect, useState } from "react";
import { Button, Spinner } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Feedback";
import { TextField } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { useI18n } from "@/context/I18nContext";
import { cn } from "@/lib/format";
import { formatSlotDate, formatSlotTime, nepalToday } from "@/lib/schedule";
import { getAvailability, getAvailableDates } from "@/services/schedule.service";
import type { AppointmentService, SlotAvailability } from "@/types";

type Loaded<T> = { key: string; data: T | null };

/**
 * Date field + the bookable times of one service on that date.
 * Used by the citizen booking form and by the admin reschedule dialog.
 * `refresh` can be increased to load the times again (for example after a slot filled up).
 */
export function SlotPicker({
  service,
  date,
  onDateChange,
  selected,
  onSelect,
  refresh = 0,
  currentSlotId,
}: {
  service: AppointmentService;
  date: string;
  onDateChange: (date: string) => void;
  selected: string;
  onSelect: (slot: SlotAvailability | null) => void;
  refresh?: number;
  currentSlotId?: string;
}) {
  const { t, language } = useI18n();
  const [attempt, setAttempt] = useState(0);
  const [slots, setSlots] = useState<Loaded<SlotAvailability[]>>({ key: "", data: null });
  const [dates, setDates] = useState<Loaded<string[]>>({ key: "", data: null });

  const datesKey = `${service}|${refresh}|${attempt}`;
  const slotsKey = `${service}|${date}|${refresh}|${attempt}`;

  useEffect(() => {
    let cancelled = false;
    getAvailableDates(service)
      .then((result) => !cancelled && setDates({ key: datesKey, data: result.dates }))
      .catch(() => !cancelled && setDates({ key: datesKey, data: null }));
    return () => {
      cancelled = true;
    };
  }, [service, datesKey]);

  useEffect(() => {
    if (!date) return;
    let cancelled = false;
    getAvailability(service, date)
      .then((result) => !cancelled && setSlots({ key: slotsKey, data: result.slots }))
      .catch(() => !cancelled && setSlots({ key: slotsKey, data: null }));
    return () => {
      cancelled = true;
    };
  }, [service, date, slotsKey]);

  const loading = Boolean(date) && slots.key !== slotsKey;
  const list = slots.data ?? [];
  const freeDates = dates.key === datesKey ? dates.data : null;

  function changeDate(next: string) {
    onSelect(null);
    onDateChange(next);
  }

  return (
    <div className="space-y-5">
      {freeDates && freeDates.length === 0 && <Alert tone="warning">{t("slot.noDates")}</Alert>}

      <div className="max-w-xs">
        <TextField
          label={t("slot.date")}
          type="date"
          required
          min={nepalToday()}
          value={date}
          onChange={(e) => changeDate(e.target.value)}
        />
      </div>

      {freeDates && freeDates.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-medium text-slate-600">{t("slot.nextDates")}</p>
          <div className="flex flex-wrap gap-2">
            {freeDates.slice(0, 7).map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={item === date}
                onClick={() => changeDate(item)}
                className={cn(
                  "min-h-10 rounded-full border px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600",
                  item === date
                    ? "border-blue-900 bg-blue-900 text-white"
                    : "border-slate-300 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50",
                )}
              >
                {formatSlotDate(item, language, true)}
              </button>
            ))}
          </div>
        </div>
      )}

      <fieldset aria-busy={loading}>
        <legend className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
          <Icon name="clock" className="h-5 w-5 text-blue-900" />
          {t("slot.heading")}
        </legend>

        {!date ? (
          <p className="text-sm text-slate-600">{t("slot.pickDate")}</p>
        ) : loading ? (
          <p role="status" className="flex items-center gap-2 text-sm text-slate-600">
            <Spinner className="h-4 w-4 text-teal-700" />
            {t("slot.loading")}
          </p>
        ) : slots.data === null ? (
          <Alert tone="error">
            <p>{t("slot.error")}</p>
            <Button size="sm" variant="secondary" className="mt-2" onClick={() => setAttempt((n) => n + 1)}>
              {t("book.retry")}
            </Button>
          </Alert>
        ) : (
          <div className="space-y-3">
            {!list.some((slot) => slot.status === "AVAILABLE") && <Alert tone="info">{t("slot.none")}</Alert>}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {list.map((slot) => {
                const current = slot._id === currentSlotId;
                const open = slot.status === "AVAILABLE" && !current;
                const isSelected = open && selected === slot._id;
                return (
                  <label
                    key={slot._id}
                    className={cn(
                      "flex flex-col gap-1 rounded-xl border p-3 text-center has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-teal-600",
                      isSelected
                        ? "cursor-pointer border-blue-900 bg-blue-900 text-white shadow-md"
                        : open
                          ? "cursor-pointer border-teal-600 bg-white text-slate-900 hover:bg-teal-50"
                          : slot.status === "FULL"
                            ? "cursor-not-allowed border-amber-300 bg-amber-50 text-amber-900"
                            : "cursor-not-allowed border-dashed border-slate-300 bg-slate-100 text-slate-600",
                    )}
                  >
                    <input
                      type="radio"
                      name="time_slot"
                      className="sr-only"
                      checked={isSelected}
                      disabled={!open}
                      onChange={() => onSelect(slot)}
                    />
                    <span className="text-lg font-bold">{formatSlotTime(slot.time, language)}</span>
                    <span className="flex items-center justify-center gap-1 text-xs font-semibold">
                      {isSelected && <Icon name="checkCircle" className="h-3.5 w-3.5" />}
                      {current
                        ? t("slot.current")
                        : isSelected
                          ? t("slot.SELECTED")
                          : t(`slot.${slot.status}`)}
                    </span>
                    {open && !isSelected && (
                      <span className="text-xs text-slate-500">
                        {t("slot.left").replace("{n}", String(slot.remaining))}
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          </div>
        )}
      </fieldset>
    </div>
  );
}
