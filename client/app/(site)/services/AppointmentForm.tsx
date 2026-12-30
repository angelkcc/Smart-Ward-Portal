"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { RequireAuth } from "@/components/layout/RequireAuth";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Feedback";
import { SelectField, TextArea, TextField } from "@/components/ui/Field";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Card } from "@/components/ui/Layout";
import { useToast } from "@/components/ui/Toast";
import { toApiError } from "@/lib/api";
import { formatNpr, submitEsewaForm } from "@/lib/esewa";
import { cn } from "@/lib/format";
import {
  createAppointment,
  getPaymentOptions,
  initiateEsewaPayment,
} from "@/services/appointment.service";
import type {
  AppointmentInput,
  AppointmentService,
  PaymentMethod,
  PaymentOptions,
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
 * Where the payment options stand. The form used to hide a failed request, which made
 * "the server could not be reached" look exactly like "no fee has been set".
 * Now each situation has its own state and its own message.
 */
type OptionsState =
  | { status: "loading" }
  | { status: "ready"; options: PaymentOptions }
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

/** One selectable payment card (selected, unselected and disabled looks). */
function PaymentOptionCard({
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

  // Fees and eSewa availability come from the server (the browser never decides the amount).
  useEffect(() => {
    let cancelled = false;
    getPaymentOptions()
      .then((options) => {
        if (!cancelled) setOptionsState({ status: "ready", options });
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

  const options = optionsState.status === "ready" ? optionsState.options : null;
  const fee = service && options ? (options.fees[service] ?? 0) : 0;
  const esewaConfigured = Boolean(options?.esewa_enabled);
  const esewaAvailable = esewaConfigured && fee > 0;
  // If the chosen service cannot be paid online, fall back to cash automatically.
  const effectiveMethod: PaymentMethod =
    paymentMethod === "ESEWA" && esewaAvailable ? "ESEWA" : "CASH";

  // Short text for the disabled eSewa card. The full explanation of WHY it is off is
  // shown once, in the notice below the cards (loading / failed to load / not set up / no fee).
  const esewaOffReason =
    optionsState.status === "loading"
      ? "Checking availability…"
      : "Currently unavailable for this service.";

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

      if (effectiveMethod === "ESEWA") {
        try {
          const payload = await initiateEsewaPayment(created._id);
          toast.success("Request saved. Redirecting to eSewa…");
          submitEsewaForm(payload); // the browser now leaves for eSewa
          return;
        } catch (payError) {
          toast.error(
            `Your request was saved, but the payment could not start: ${toApiError(payError).message} You can pay later from My appointments.`,
          );
          router.push("/appointments");
          return;
        }
      }

      toast.success("Your appointment request has been submitted.");
      router.push("/appointments");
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
          ) : (
            <>
              <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    Service fee
                  </p>
                  <p className="text-sm text-slate-600">
                    {fee > 0
                      ? "Amount set by the ward office"
                      : "No online fee is set for this service"}
                  </p>
                </div>
                <p
                  className={cn(
                    "shrink-0 whitespace-nowrap text-2xl font-bold",
                    fee > 0 ? "text-blue-900" : "text-slate-400",
                  )}
                >
                  {fee > 0 ? formatNpr(fee) : "—"}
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
                    description="Pay in cash when you visit the ward office."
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
                        ? `Pay ${formatNpr(fee)} online now, securely through eSewa.`
                        : esewaOffReason
                    }
                    onSelect={() => setPaymentMethod("ESEWA")}
                  />
                </div>
              </fieldset>

              {optionsState.status === "error" && (
                <Alert tone="warning" title="Online payment options not loaded">
                  <p>
                    You can still book and pay in cash at the office, or try
                    again.
                  </p>
                  <button
                    type="button"
                    onClick={retryOptions}
                    className="mt-2 text-sm font-semibold text-blue-900 underline underline-offset-4 hover:text-blue-800"
                  >
                    Try again
                  </button>
                </Alert>
              )}

              {optionsState.status === "ready" && !esewaConfigured && (
                <Alert tone="info">
                  Online payment is not available right now. You can pay in
                  cash at the ward office.
                </Alert>
              )}

              {optionsState.status === "ready" &&
                esewaConfigured &&
                fee <= 0 && (
                  <Alert tone="info">
                    No online fee is set for this service. Any fee will be
                    confirmed at the ward office.
                  </Alert>
                )}

              {effectiveMethod === "ESEWA" && (
                <Alert tone="info" title="You will pay on eSewa">
                  After you submit, you will be taken to eSewa to pay{" "}
                  {formatNpr(fee)}. Your request is marked as paid only after
                  eSewa confirms the payment.
                </Alert>
              )}
            </>
          )}
        </Section>

        <Alert tone="info" title="What happens next">
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm leading-6">
            <li>Your request is sent to the ward office for review.</li>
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
              ? "Submit and pay with eSewa"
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
