"use client";

import { Alert } from "@/components/ui/Feedback";
import { useI18n } from "@/context/I18nContext";
import { formatSlotDate, formatSlotTime } from "@/lib/schedule";
import type { Appointment } from "@/types";

/** Tells the citizen (and staff) that the ward office moved the appointment, and why. */
export function RescheduleNotice({ appointment }: { appointment: Appointment }) {
  const { t, language } = useI18n();
  if (!appointment.rescheduled_at) return null;
  const when = (date: string, time: string) =>
    `${formatSlotDate(date, language)}, ${formatSlotTime(time, language)}`;

  return (
    <Alert tone="warning" title={t("resched.notice")}>
      {appointment.previous_date && appointment.previous_time && (
        <p>
          {t("resched.previous")}:{" "}
          <span className="line-through">{when(appointment.previous_date, appointment.previous_time)}</span>
        </p>
      )}
      <p className="font-semibold">
        {t("resched.new")}: {when(appointment.preferred_date, appointment.preferred_time)}
      </p>
      {appointment.reschedule_reason && (
        <p className="break-words">
          {t("resched.reason")}: {appointment.reschedule_reason}
        </p>
      )}
    </Alert>
  );
}
