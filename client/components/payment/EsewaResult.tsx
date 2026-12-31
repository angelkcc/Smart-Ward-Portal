"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { RequireAuth } from "@/components/layout/RequireAuth";
import { ButtonLink } from "@/components/ui/Button";
import { Alert, LoadingBlock } from "@/components/ui/Feedback";
import { Card } from "@/components/ui/Layout";
import { toApiError } from "@/lib/api";
import { formatNpr, readPayingAppointment } from "@/lib/esewa";
import { verifyEsewaPayment } from "@/services/appointment.service";
import type { Appointment } from "@/types";

type State =
  | { kind: "checking" }
  | { kind: "paid"; appointment: Appointment }
  | { kind: "error"; message: string };

/** Page eSewa sends the citizen back to after a payment. It asks OUR SERVER to verify it. */
function Success() {
  const params = useSearchParams();
  const data = params.get("data");
  const started = useRef(false);
  const [state, setState] = useState<State>(
    data
      ? { kind: "checking" }
      : { kind: "error", message: "No payment information was received." },
  );

  useEffect(() => {
    if (!data || started.current) return;
    started.current = true;
    verifyEsewaPayment(data)
      .then((appointment) => setState({ kind: "paid", appointment }))
      .catch((err: unknown) =>
        setState({ kind: "error", message: toApiError(err).message }),
      );
  }, [data]);

  if (state.kind === "checking") {
    return <LoadingBlock label="Confirming your payment with eSewa…" />;
  }

  if (state.kind === "paid") {
    const a = state.appointment;
    return (
      <Card className="mx-auto max-w-xl space-y-4 text-center">
        <h1 className="text-2xl font-bold text-green-800">Payment successful</h1>
        <p className="text-3xl font-bold text-slate-900">
          {formatNpr(a.payment_amount ?? 0)}
        </p>
        <p className="text-sm text-slate-600">
          Your appointment request for{" "}
          <strong>{a.service.replaceAll("_", " ").toLowerCase()}</strong> is
          paid and waiting for review by the ward office.
          {a.esewa_transaction_code && (
            <>
              {" "}
              eSewa reference: <strong>{a.esewa_transaction_code}</strong>.
            </>
          )}
        </p>
        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          <ButtonLink href={`/appointments/${a._id}`}>
            View appointment details
          </ButtonLink>
          <ButtonLink href="/appointments" variant="secondary">
            View my appointments
          </ButtonLink>
        </div>
      </Card>
    );
  }

  return (
    <Card className="mx-auto max-w-xl space-y-4">
      <Alert tone="error" title="We could not confirm your payment">
        {state.message}
      </Alert>
      <p className="text-sm text-slate-600">
        If money was taken from your eSewa account, open{" "}
        <Link href="/appointments" className="font-semibold text-blue-900 underline">
          My appointments
        </Link>{" "}
        and press <strong>“I already paid · check status”</strong>.
      </p>
      <ButtonLink href="/appointments" variant="secondary">
        Go to my appointments
      </ButtonLink>
    </Card>
  );
}

export function EsewaSuccess() {
  return (
    <RequireAuth>
      <Success />
    </RequireAuth>
  );
}

const noop = () => () => {};

/** Page eSewa sends the citizen back to when the payment was cancelled or failed. */
export function EsewaFailure() {
  // The appointment id was saved in this browser tab just before leaving for eSewa.
  const appointmentId = useSyncExternalStore(noop, readPayingAppointment, () => null);
  return (
    <Card className="mx-auto max-w-xl space-y-4">
      <Alert tone="error" title="Payment was not completed">
        No money was taken, or the payment was cancelled. Your appointment
        request has been saved and is waiting for payment.
      </Alert>
      <p className="text-sm text-slate-600">
        You can try again, or choose to pay in cash at the ward office. Nothing
        is marked as paid unless eSewa confirms the payment.
      </p>
      <div className="flex flex-col gap-3 sm:flex-row">
        <ButtonLink href={appointmentId ? `/appointments/${appointmentId}` : "/appointments"}>
          {appointmentId ? "Back to my appointment" : "Go to my appointments"}
        </ButtonLink>
        {appointmentId && (
          <ButtonLink href="/appointments" variant="secondary">
            My appointments
          </ButtonLink>
        )}
      </div>
    </Card>
  );
}
