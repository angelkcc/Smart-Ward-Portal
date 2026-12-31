import { formatNpr } from "@/lib/esewa";
import type { Appointment, AppointmentService } from "@/types";

export const SERVICE_LABELS: Record<AppointmentService, string> = {
  BIRTH_REGISTRATION: "Birth Registration",
  DEATH_REGISTRATION: "Death Registration",
  MARRIAGE_REGISTRATION: "Marriage Registration",
  LAND_OWNERSHIP: "Land Ownership / Transfer",
  WARD_RECOMMENDATION: "Ward Recommendation",
  OTHER: "Other Service",
};

export const serviceLabel = (service: AppointmentService): string =>
  SERVICE_LABELS[service] ?? service;

/** A short reference number shown to the citizen, e.g. "APT-3F9A12BC" (the end of the database id). */
export const appointmentReference = (id: string): string =>
  `APT-${id.slice(-8).toUpperCase()}`;

/** "2027-01-05" -> "5 January 2027" (the date is stored as plain text) */
export function formatAppointmentDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
}

/** "14:30" -> "2:30 PM" */
export function formatAppointmentTime(value: string): string {
  const [hours, minutes] = value.split(":").map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return value;
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export interface PaymentSummary {
  /** Long label, e.g. "Cash payment pending" */
  label: string;
  /** Short label for badges, e.g. "Cash · Pending" */
  badge: string;
  tone: "green" | "amber" | "slate" | "sky";
  detail: string;
}

/** One place that turns the payment fields of an appointment into words. */
export function paymentSummary(appointment: Appointment): PaymentSummary {
  const method = appointment.payment_method ?? "CASH";
  const status = appointment.payment_status ?? "PAY_AT_OFFICE";
  const amount = appointment.payment_amount ?? 0;

  if (status === "NOT_REQUIRED") {
    return {
      label: "No payment required",
      badge: "No fee",
      tone: "sky",
      detail: "This service is free of charge.",
    };
  }
  if (status === "PAID") {
    return method === "ESEWA"
      ? {
          label: "Paid with eSewa",
          badge: "eSewa · Paid",
          tone: "green",
          detail: "Your payment was verified with eSewa.",
        }
      : {
          label: "Paid in cash",
          badge: "Cash · Paid",
          tone: "green",
          detail: "The ward office confirmed your cash payment.",
        };
  }
  if (method === "ESEWA") {
    return {
      label: "Awaiting eSewa payment",
      badge: "eSewa · Awaiting payment",
      tone: "amber",
      detail: `Complete the ${formatNpr(amount)} payment on eSewa. It is marked as paid only after eSewa confirms it.`,
    };
  }
  return amount > 0
    ? {
        label: "Cash payment pending",
        badge: "Cash · Pending",
        tone: "amber",
        detail: `Pay ${formatNpr(amount)} in cash at the ward office. It stays pending until ward staff confirm it.`,
      }
    : {
        label: "Fee to be confirmed",
        badge: "Cash · Fee to be confirmed",
        tone: "slate",
        detail: "No fee has been set for this service. The ward office will confirm any fee.",
      };
}
