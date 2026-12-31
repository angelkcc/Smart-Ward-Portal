"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { toApiError } from "@/lib/api";
import { paymentSummary } from "@/lib/appointment";
import {
  formatNpr,
  rememberPayingAppointment,
  submitEsewaForm,
} from "@/lib/esewa";
import {
  checkEsewaPayment,
  initiateEsewaPayment,
} from "@/services/appointment.service";
import type { Appointment } from "@/types";

const BADGE_STYLES = {
  green: "bg-green-100 text-green-800",
  amber: "bg-amber-100 text-amber-800",
  slate: "bg-slate-100 text-slate-700",
  sky: "bg-sky-100 text-sky-800",
} as const;

/** Small badge describing how an appointment is being paid. Used by the citizen and admin pages. */
export function PaymentBadge({ appointment }: { appointment: Appointment }) {
  const summary = paymentSummary(appointment);
  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-bold ${BADGE_STYLES[summary.tone]}`}
    >
      {summary.badge}
    </span>
  );
}

/** Payment details of one appointment for the citizen, with "Pay now" / "check status" for eSewa. */
export function PaymentSection({
  appointment,
  onChanged,
}: {
  appointment: Appointment;
  onChanged: () => void;
}) {
  const toast = useToast();
  const [paying, setPaying] = useState(false);
  const [checking, setChecking] = useState(false);

  const method = appointment.payment_method ?? "CASH";
  const status = appointment.payment_status ?? "PAY_AT_OFFICE";
  const amount = appointment.payment_amount ?? 0;
  const summary = paymentSummary(appointment);
  const needsPayment = method === "ESEWA" && status === "PENDING";

  async function payNow() {
    setPaying(true);
    try {
      const payload = await initiateEsewaPayment(appointment._id);
      rememberPayingAppointment(appointment._id);
      toast.success("Redirecting to eSewa…");
      submitEsewaForm(payload);
    } catch (err) {
      toast.error(toApiError(err).message);
      setPaying(false);
    }
  }

  async function checkStatus() {
    setChecking(true);
    try {
      const updated = await checkEsewaPayment(appointment._id);
      if (updated.payment_status === "PAID") {
        toast.success("Payment confirmed. Thank you!");
      } else {
        toast.error("eSewa has not received a completed payment yet.");
      }
      onChanged();
    } catch (err) {
      toast.error(toApiError(err).message);
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase text-slate-500">
            Payment
          </p>
          <p className="mt-1 text-sm font-medium text-slate-900">
            {method === "ESEWA" ? "Pay via eSewa" : "Cash at ward office"}
            {amount > 0 && ` · ${formatNpr(amount)}`}
          </p>
          <p className="mt-1 text-xs text-slate-500">{summary.detail}</p>
          {method === "ESEWA" && status === "PAID" && appointment.esewa_transaction_code && (
            <p className="mt-1 text-xs text-green-700">
              eSewa ref {appointment.esewa_transaction_code}
            </p>
          )}
        </div>
        <PaymentBadge appointment={appointment} />
      </div>

      {needsPayment && (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap gap-3">
            <Button size="sm" onClick={payNow} loading={paying}>
              Pay {formatNpr(amount)} with eSewa
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={checkStatus}
              loading={checking}
            >
              I already paid · check status
            </Button>
          </div>
        </div>
      )}

      <Link
        href={`/appointments/${appointment._id}`}
        className="mt-4 inline-flex text-sm font-semibold text-blue-900 underline-offset-4 hover:underline"
      >
        View details →
      </Link>
    </div>
  );
}
