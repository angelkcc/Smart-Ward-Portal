"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { RequireAuth } from "@/components/layout/RequireAuth";
import { PaymentOptionCard } from "@/components/payment/PaymentOptionCard";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Feedback";
import { SelectField, TextArea, TextField } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { Card } from "@/components/ui/Layout";
import { useToast } from "@/components/ui/Toast";
import { SERVICE_GUIDES } from "@/content/serviceGuides";
import { toApiError } from "@/lib/api";
import { formatNpr } from "@/lib/esewa";
import { cn } from "@/lib/format";
import { createAppointment } from "@/services/appointment.service";
import { listServices } from "@/services/service.service";
import type {
  AppointmentInput,
  AppointmentService,
  PaymentMethod,
  ServicesResponse,
} from "@/types";

const SERVICES: { value: AppointmentService; label: string }[] = [
  { value: "BIRTH_REGISTRATION", label: "Birth Registration" },
  { value: "DEATH_REGISTRATION", label: "Death Registration" },
  { value: "MARRIAGE_REGISTRATION", label: "Marriage Registration" },
  { value: "LAND_OWNERSHIP", label: "Land Ownership / Transfer" },
  { value: "WARD_RECOMMENDATION", label: "Ward Recommendation" },
  { value: "OTHER", label: "Other Service" },
];

/**
 * Where the fee settings stand. Each situation has its own state and its own message, so
 * "the server could not be reached" never looks like "no fee has been set".
 */
type OptionsState =
  | { status: "loading" }
  | { status: "ready"; data: ServicesResponse }
  | { status: "error" };

/** A titled block of the form. */
function Section({
  title,
  description,
  className,
  children,
}: {
  title: string;
  description?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("space-y-5", className)}>
      <div>
        <h2 className="text-lg font-bold text-slate-900">{title}</h2>
        {description && (
          <p className="mt-1 text-sm leading-6 text-slate-600">{description}</p>
        )}
      </div>
      {children}
    </section>
  );
}

function Form() {
  const router = useRouter();
  const toast = useToast();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [service, setService] = useState<AppointmentService | "">("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [optionsState, setOptionsState] = useState<OptionsState>({
    status: "loading",
  });
  const [optionsAttempt, setOptionsAttempt] = useState(0);

  // Fees and payment settings come from the server (the browser never decides the amount).
  useEffect(() => {
    let cancelled = false;
    listServices()
      .then((data) => {
        if (!cancelled) setOptionsState({ status: "ready", data });
      })
      .catch(() => {
        if (!cancelled) setOptionsState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [optionsAttempt]);

  function retryOptions() {
    setOptionsState({ status: "loading" });
    setOptionsAttempt((n) => n + 1);
  }

  const config =
    service && optionsState.status === "ready"
      ? optionsState.data.services.find((item) => item.service === service)
      : undefined;
  const guide = SERVICE_GUIDES.find((item) => item.appointmentService === service);

  const isFree = config?.is_free ?? false;
  const cashFee = config?.cash_fee ?? 0;
  const onlineFee = config?.online_fee ?? 0;
  const esewaAvailable = Boolean(config?.esewa_available);
  // If the chosen service cannot be paid online, fall back to cash automatically.
  const effectiveMethod: PaymentMethod =
    paymentMethod === "ESEWA" && esewaAvailable ? "ESEWA" : "CASH";
  const noFeeSet = Boolean(config) && !isFree && cashFee <= 0 && onlineFee <= 0;
  const shownFee = effectiveMethod === "ESEWA" ? onlineFee : cashFee;

  // One sentence that explains why eSewa cannot be chosen (shown below the cards).
  let esewaNotice = "";
  if (config && !esewaAvailable && !isFree) {
    if (noFeeSet) {
      esewaNotice =
        "No fee has been set for this service yet. Any fee will be confirmed at the ward office.";
    } else if (config.esewa_unavailable_reason === "DISABLED") {
      esewaNotice =
        "Online payment is turned off for this service. You can pay in cash at the ward office.";
    } else if (config.esewa_unavailable_reason === "NO_ONLINE_FEE") {
      esewaNotice =
        "No online fee is set for this service. You can pay in cash at the ward office.";
    } else {
      esewaNotice =
        "Online payment is not available right now. You can pay in cash at the ward office.";
    }
  }

  const today = new Date();
  const minimumDate = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submitting) return;

    if (!service) {
      setError("Please select a service.");
      return;
    }

    if (phone.trim().length < 7) {
      setError("Please enter a valid phone number.");
      return;
    }

    const input: AppointmentInput = {
      full_name: fullName.trim(),
      phone_number: phone.trim(),
      service,
      preferred_date: date,
      preferred_time: time,
      reason: reason.trim(),
      payment_method: effectiveMethod,
    };

    setError("");
    setSubmitting(true);

    try {
      const created = await createAppointment(input);
      toast.success("Your appointment request has been submitted.");
      // The confirmation page shows the reference number and, for eSewa, the Pay button.
      router.push(`/appointments/${created._id}?submitted=1`);
    } catch (err) {
      setError(toApiError(err).message);
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <form onSubmit={handleSubmit} className="space-y-8">
        {error && (
          <Alert tone="error" title="Could not submit appointment">
            {error}
          </Alert>
        )}

        <Section
          title="Your details"
          description="We use these details to contact you about your appointment."
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              label="Full name"
              required
              minLength={3}
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Enter your full name"
            />
            <TextField
              label="Phone number"
              required
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Enter your contact number"
            />
          </div>
        </Section>

        <Section
          title="Service and schedule"
          description="Choose the service you need and when you would like to visit."
          className="border-t border-slate-200 pt-8"
        >
          <SelectField
            label="Select service"
            required
            value={service}
            onChange={(e) =>
              setService(e.target.value as AppointmentService | "")
            }
          >
            <option value="">Choose a service</option>
            {SERVICES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </SelectField>

          {service && (
            <details
              open
              className="rounded-xl border border-slate-200 bg-slate-50 p-4"
            >
              <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-800">
                <Icon name="document" className="h-4 w-4 text-blue-900" />
                Documents to bring
              </summary>
              {guide ? (
                <ul className="mt-3 space-y-2.5 text-sm">
                  {guide.documents.map((document) => (
                    <li key={document.name} className="flex gap-2">
                      <Icon
                        name="checkCircle"
                        className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
                      />
                      <span>
                        <span className="font-medium text-slate-900">
                          {document.name}
                        </span>
                        {document.note && (
                          <span className="block text-slate-600">
                            {document.note}
                          </span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-slate-600">
                  Please ask the ward office which documents you need for this
                  service.
                </p>
              )}
              <Link
                href="/services"
                className="mt-3 inline-flex text-sm font-semibold text-blue-900 underline-offset-4 hover:underline"
              >
                Open the full checklist →
              </Link>
            </details>
          )}

          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              label="Preferred date"
              required
              type="date"
              min={minimumDate}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
            <TextField
              label="Preferred time"
              required
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </div>

          <TextArea
            label="Reason for appointment"
            required
            minLength={5}
            rows={4}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Briefly explain what you need help with..."
            hint="At least 5 characters."
          />
        </Section>

        <Section
          title="Payment"
          description="Pay the service fee in cash at the ward office, or online with eSewa."
          className="border-t border-slate-200 pt-8"
        >
          {!service ? (
            <Alert tone="info">
              Select a service above to see its fee and the payment options.
            </Alert>
          ) : optionsState.status === "loading" ? (
            <Alert tone="info">Loading the fee for this service…</Alert>
          ) : optionsState.status === "error" ? (
            <Alert tone="warning" title="Fees could not be loaded">
              <p>
                You can still book now. The fee will be confirmed at the ward
                office, or try again to see the online payment options.
              </p>
              <button
                type="button"
                onClick={retryOptions}
                className="mt-2 text-sm font-semibold text-blue-900 underline underline-offset-4 hover:text-blue-800"
              >
                Try again
              </button>
            </Alert>
          ) : isFree ? (
            <Alert tone="success" title="This service is free">
              No fee is charged and no payment is needed for this service.
            </Alert>
          ) : (
            <>
              <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    Service fee
                  </p>
                  <p className="text-sm text-slate-600">
                    {noFeeSet
                      ? "No fee has been set yet"
                      : esewaAvailable && onlineFee !== cashFee
                        ? `${formatNpr(cashFee)} cash · ${formatNpr(onlineFee)} online`
                        : "Amount set by the ward office"}
                  </p>
                </div>
                <p
                  className={cn(
                    "shrink-0 whitespace-nowrap text-2xl font-bold",
                    shownFee > 0 ? "text-blue-900" : "text-slate-400",
                  )}
                >
                  {shownFee > 0 ? formatNpr(shownFee) : "—"}
                </p>
              </div>

              <fieldset>
                <legend className="sr-only">Payment method</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  <PaymentOptionCard
                    value="CASH"
                    checked={effectiveMethod === "CASH"}
                    icon="building"
                    title="Cash at office"
                    description={
                      cashFee > 0
                        ? `Pay ${formatNpr(cashFee)} in cash at the ward office. It stays pending until staff confirm it.`
                        : "Pay when you visit the ward office."
                    }
                    onSelect={() => setPaymentMethod("CASH")}
                  />
                  <PaymentOptionCard
                    value="ESEWA"
                    checked={effectiveMethod === "ESEWA"}
                    disabled={!esewaAvailable}
                    icon="wallet"
                    title="Pay via eSewa"
                    description={
                      esewaAvailable
                        ? `Pay ${formatNpr(onlineFee)} online, securely through eSewa.`
                        : "Currently unavailable for this service."
                    }
                    onSelect={() => setPaymentMethod("ESEWA")}
                  />
                </div>
              </fieldset>

              {esewaNotice && <Alert tone="info">{esewaNotice}</Alert>}

              {effectiveMethod === "ESEWA" && (
                <Alert tone="info" title="You will pay on the next page">
                  After you submit, your appointment is saved and you will see
                  a confirmation page with the button to pay{" "}
                  {formatNpr(onlineFee)} on eSewa. It is marked as paid only
                  after eSewa confirms the payment.
                </Alert>
              )}
            </>
          )}
        </Section>

        <Alert tone="info" title="What happens next">
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm leading-6">
            <li>Your request is saved and you get a reference number.</li>
            <li>It does not guarantee your preferred date or time.</li>
            <li>
              You can follow its status, and any payment, under My
              appointments.
            </li>
          </ul>
        </Alert>

        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            type="submit"
            size="lg"
            loading={submitting}
            className="sm:flex-1"
          >
            {effectiveMethod === "ESEWA"
              ? "Submit and continue to payment"
              : "Submit appointment request"}
          </Button>
          <ButtonLink href="/appointments" variant="secondary" size="lg">
            My appointments
          </ButtonLink>
        </div>
      </form>
    </Card>
  );
}

export function AppointmentForm() {
  return (
    <RequireAuth>
      <Form />
    </RequireAuth>
  );
}
