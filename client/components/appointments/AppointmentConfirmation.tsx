"use client";

import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";
import { RescheduleNotice } from "@/components/appointments/RescheduleNotice";
import { RequireAuth } from "@/components/layout/RequireAuth";
import { PaymentBadge } from "@/components/payment/PaymentSection";
import { PaymentOptionCard } from "@/components/payment/PaymentOptionCard";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Alert, ErrorState, LoadingBlock } from "@/components/ui/Feedback";
import { Icon } from "@/components/ui/Icon";
import { Card, PageHeader } from "@/components/ui/Layout";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/context/AuthContext";
import { useFetch } from "@/hooks/useFetch";
import { toApiError } from "@/lib/api";
import {
  appointmentReference,
  formatAppointmentDate,
  formatAppointmentTime,
  paymentSummary,
  serviceLabel,
} from "@/lib/appointment";
import {
  formatNpr,
  rememberPayingAppointment,
  submitEsewaForm,
} from "@/lib/esewa";
import { formatDateTime, humanize } from "@/lib/format";
import {
  changePaymentMethod,
  checkEsewaPayment,
  getAppointment,
  initiateEsewaPayment,
} from "@/services/appointment.service";
import { listServices } from "@/services/service.service";
import type { AppointmentStatus, PaymentMethod } from "@/types";

const STATUS_TONE = {
  PENDING: "amber",
  APPROVED: "green",
  REJECTED: "red",
  RESCHEDULED: "blue",
} as const satisfies Record<AppointmentStatus, "amber" | "green" | "red" | "blue">;

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </dt>
      <dd className="mt-1 break-words text-base font-medium text-slate-900">
        {value}
      </dd>
    </div>
  );
}

function Confirmation({ id, submitted }: { id: string; submitted: boolean }) {
  const toast = useToast();
  const { isAdmin } = useAuth();
  const fetchAppointment = useCallback(() => getAppointment(id), [id]);
  const { data: appointment, error, loading, reload } = useFetch(fetchAppointment);
  const services = useFetch(listServices);

  const [paying, setPaying] = useState(false);
  const [checking, setChecking] = useState(false);
  const [switching, setSwitching] = useState(false);

  if (loading) return <LoadingBlock label="Loading your appointment…" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!appointment) return null;

  const method = appointment.payment_method ?? "CASH";
  const status = appointment.payment_status ?? "PAY_AT_OFFICE";
  const amount = appointment.payment_amount ?? 0;
  const summary = paymentSummary(appointment);
  const config = services.data?.services.find(
    (item) => item.service === appointment.service,
  );
  const isFree = status === "NOT_REQUIRED";
  const isPaid = status === "PAID";
  // Until it is paid, the citizen can still choose how to pay.
  const canChoose = !isFree && !isPaid;
  const esewaChoosable = method === "ESEWA" || Boolean(config?.esewa_available);
  const cashFee = config && !config.is_free ? config.cash_fee : amount;
  const onlineFee = config?.online_fee ?? amount;

  async function payNow() {
    setPaying(true);
    try {
      const payload = await initiateEsewaPayment(id);
      rememberPayingAppointment(id);
      toast.success("Redirecting to eSewa…");
      submitEsewaForm(payload); // the browser now leaves for eSewa
    } catch (err) {
      toast.error(toApiError(err).message);
      setPaying(false);
    }
  }

  async function checkStatus() {
    setChecking(true);
    try {
      const updated = await checkEsewaPayment(id);
      if (updated.payment_status === "PAID") {
        toast.success("Payment confirmed. Thank you!");
      } else {
        toast.error("eSewa has not received a completed payment yet.");
      }
      reload();
    } catch (err) {
      toast.error(toApiError(err).message);
    } finally {
      setChecking(false);
    }
  }

  async function switchTo(next: PaymentMethod) {
    if (next === method || switching) return;
    setSwitching(true);
    try {
      await changePaymentMethod(id, next);
      toast.success(
        next === "ESEWA"
          ? "Payment method changed to eSewa."
          : "Payment method changed to cash at the ward office.",
      );
      reload();
    } catch (err) {
      toast.error(toApiError(err).message);
      reload();
    } finally {
      setSwitching(false);
    }
  }

  const esewaDescription =
    method === "ESEWA" || config?.esewa_available
      ? `Pay ${formatNpr(method === "ESEWA" ? amount : onlineFee)} online, securely through eSewa.`
      : "Not available for this service right now.";

  return (
    <div className="space-y-6">
      {submitted ? (
        <Card className="border-green-200 bg-green-50">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-green-600 text-white">
              <Icon name="checkCircle" className="h-7 w-7" />
            </span>
            <div>
              <h1 className="text-2xl font-bold text-green-900 sm:text-3xl">
                Appointment successfully registered
              </h1>
              <p className="mt-1 text-base leading-7 text-green-900">
                Your request has been sent to the ward office. Please keep your
                reference number
                {canChoose ? " and complete the payment below." : "."}
              </p>
            </div>
          </div>
        </Card>
      ) : (
        <PageHeader
          eyebrow="Citizen portal"
          title="Appointment details"
          description="Review your request, its status and the payment."
        />
      )}

      {/* Reference + status */}
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Reference number
            </p>
            <p className="mt-1 break-all text-3xl font-bold tracking-wide text-blue-900">
              {appointmentReference(appointment._id)}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Submitted {formatDateTime(appointment.createdAt)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge tone={STATUS_TONE[appointment.status]}>
              {humanize(appointment.status)}
            </Badge>
            <PaymentBadge appointment={appointment} />
          </div>
        </div>
        {appointment.admin_note && (
          <div className="mt-5">
            <Alert tone="info" title="Note from the ward office">
              {appointment.admin_note}
            </Alert>
          </div>
        )}
      </Card>

      <RescheduleNotice appointment={appointment} />

      {/* Appointment details */}
      <Card>
        <h2 className="text-lg font-bold text-slate-900">Visit details</h2>
        <dl className="mt-5 grid gap-5 sm:grid-cols-2">
          <Detail label="Service" value={serviceLabel(appointment.service)} />
          <Detail
            label="Appointment date"
            value={formatAppointmentDate(appointment.preferred_date)}
          />
          <Detail
            label="Appointment time"
            value={formatAppointmentTime(appointment.preferred_time)}
          />
          <Detail label="Applicant" value={appointment.full_name} />
          <Detail label="Phone number" value={appointment.phone_number} />
          <Detail label="Reason" value={appointment.reason} />
        </dl>
      </Card>

      {/* Payment */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-lg font-bold text-slate-900">Payment</h2>
          <Badge tone={summary.tone === "slate" ? "slate" : summary.tone}>
            {summary.label}
          </Badge>
        </div>

        <div className="mt-5 grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Service fee
            </p>
            <p className="mt-1 text-2xl font-bold text-blue-900">
              {isFree ? "Free" : amount > 0 ? formatNpr(amount) : "To be confirmed"}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Payment method
            </p>
            <p className="mt-1 text-base font-semibold text-slate-900">
              {isFree
                ? "Not needed"
                : method === "ESEWA"
                  ? "Online via eSewa"
                  : "Cash at ward office"}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Payment status
            </p>
            <p className="mt-1 text-base font-semibold text-slate-900">
              {summary.label}
            </p>
          </div>
        </div>
        <p className="mt-3 text-sm text-slate-600">{summary.detail}</p>

        {isPaid && appointment.esewa_transaction_code && method === "ESEWA" && (
          <p className="mt-2 text-sm font-medium text-green-700">
            eSewa reference: {appointment.esewa_transaction_code}
          </p>
        )}

        {canChoose && (
          <fieldset className="mt-6" disabled={switching}>
            <legend className="mb-3 text-sm font-semibold text-slate-700">
              How would you like to pay?
            </legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <PaymentOptionCard
                value="ESEWA"
                checked={method === "ESEWA"}
                disabled={!esewaChoosable}
                icon="wallet"
                title="Pay via eSewa"
                description={esewaDescription}
                onSelect={() => switchTo("ESEWA")}
              />
              <PaymentOptionCard
                value="CASH"
                checked={method === "CASH"}
                icon="building"
                title="Cash at ward office"
                description={
                  cashFee > 0
                    ? `Pay ${formatNpr(cashFee)} in cash when you visit. It stays pending until ward staff confirm it.`
                    : "Pay at the ward office. Any fee will be confirmed there."
                }
                onSelect={() => switchTo("CASH")}
              />
            </div>
          </fieldset>
        )}

        {method === "ESEWA" && status === "PENDING" && (
          <div className="mt-6 space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button size="lg" onClick={payNow} loading={paying} className="sm:flex-1">
                <Icon name="wallet" className="h-5 w-5" />
                Pay {formatNpr(amount)} via eSewa
              </Button>
              <Button
                size="lg"
                variant="secondary"
                onClick={checkStatus}
                loading={checking}
              >
                I already paid · check status
              </Button>
            </div>
            <p className="text-sm text-slate-600">
              You will be taken to eSewa. Your payment is marked as paid only
              after our server verifies it with eSewa.
            </p>
          </div>
        )}

        {method === "CASH" && status === "PAY_AT_OFFICE" && (
          <div className="mt-6">
            <Alert tone="info" title="Pay at the ward office">
              {amount > 0
                ? `Bring ${formatNpr(amount)} when you visit. Your payment stays pending until a ward admin confirms that it was received.`
                : "The fee for this service will be confirmed at the ward office."}
            </Alert>
          </div>
        )}

        {isPaid && (
          <div className="mt-6">
            <Alert tone="success" title="Payment complete">
              Thank you. Your payment has been recorded for this appointment.
            </Alert>
          </div>
        )}
      </Card>

      <div className="flex flex-col gap-3 sm:flex-row">
        <ButtonLink href="/appointments" size="lg" className="sm:flex-1">
          View My Appointments
        </ButtonLink>
        <ButtonLink
          href={isAdmin ? "/admin" : "/"}
          variant="secondary"
          size="lg"
          className="sm:flex-1"
        >
          Back to Dashboard
        </ButtonLink>
      </div>
    </div>
  );
}

export function AppointmentConfirmation() {
  const params = useParams<{ id: string }>();
  const search = useSearchParams();
  return (
    <RequireAuth>
      <Confirmation id={params.id} submitted={search.get("submitted") === "1"} />
    </RequireAuth>
  );
}
