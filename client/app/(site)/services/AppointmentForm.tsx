
"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { RequireAuth } from "@/components/layout/RequireAuth";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Feedback";
import { Card } from "@/components/ui/Layout";
import { toApiError } from "@/lib/api";
import { useToast } from "@/components/ui/Toast";
import { formatNpr, submitEsewaForm } from "@/lib/esewa";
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
  const [options, setOptions] = useState<PaymentOptions | null>(null);

  // Fees and eSewa availability come from the server (the browser never decides the amount).
  useEffect(() => {
    let cancelled = false;
    getPaymentOptions()
      .then((result) => {
        if (!cancelled) setOptions(result);
      })
      .catch(() => {
        // If this fails the form still works with "Cash at office".
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const fee = service && options ? options.fees[service] : 0;
  const esewaAvailable = Boolean(options?.esewa_enabled && fee > 0);
  // If the chosen service has no online fee, fall back to cash automatically.
  const effectiveMethod: PaymentMethod =
    paymentMethod === "ESEWA" && esewaAvailable ? "ESEWA" : "CASH";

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
    <Card className="mx-auto max-w-3xl !p-6 sm:!p-8">
      <div className="mb-7">
        <p className="text-sm font-bold uppercase tracking-widest text-teal-700">
          Ward No. 9
        </p>
        <h2 className="mt-2 text-2xl font-bold text-slate-900">
          Appointment application
        </h2>
        <p className="mt-2 text-sm leading-7 text-slate-600">
          Complete the form below to request an appointment at the ward office.
          Your request will remain pending until reviewed by an administrator.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <Alert tone="error" title="Could not submit appointment">
            {error}
          </Alert>
        )}

        <div>
          <label htmlFor="full_name" className="mb-2 block text-sm font-semibold text-slate-700">
            Full name
          </label>
          <input
            id="full_name"
            required
            minLength={3}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Enter your full name"
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div>
          <label htmlFor="phone" className="mb-2 block text-sm font-semibold text-slate-700">
            Phone number
          </label>
          <input
            id="phone"
            required
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Enter your contact number"
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div>
          <label htmlFor="service" className="mb-2 block text-sm font-semibold text-slate-700">
            Select service
          </label>
          <select
            id="service"
            required
            value={service}
            onChange={(e) => setService(e.target.value as AppointmentService | "")}
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
          >
            <option value="">Choose a service</option>
            {SERVICES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="date" className="mb-2 block text-sm font-semibold text-slate-700">
              Preferred date
            </label>
            <input
              id="date"
              required
              type="date"
              min={minimumDate}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label htmlFor="time" className="mb-2 block text-sm font-semibold text-slate-700">
              Preferred time
            </label>
            <input
              id="time"
              required
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>

        <div>
          <label htmlFor="reason" className="mb-2 block text-sm font-semibold text-slate-700">
            Reason for appointment
          </label>
          <textarea
            id="reason"
            required
            minLength={5}
            rows={4}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Briefly explain what you need help with..."
            className="w-full resize-y rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        {service && (
          <fieldset className="space-y-3">
            <legend className="mb-1 block text-sm font-semibold text-slate-700">
              Payment method
            </legend>
            <p className="text-sm text-slate-600">
              {fee > 0
                ? `Service fee: ${formatNpr(fee)}`
                : "No online fee is set for this service. Any fee will be confirmed at the ward office."}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${
                  effectiveMethod === "CASH"
                    ? "border-blue-700 bg-blue-50 ring-2 ring-blue-100"
                    : "border-slate-300 bg-white"
                }`}
              >
                <input
                  type="radio"
                  name="payment_method"
                  value="CASH"
                  checked={effectiveMethod === "CASH"}
                  onChange={() => setPaymentMethod("CASH")}
                  className="mt-1"
                />
                <span>
                  <span className="block text-sm font-semibold text-slate-900">
                    Cash at office
                  </span>
                  <span className="block text-xs text-slate-600">
                    Pay when you visit the ward office.
                  </span>
                </span>
              </label>
              <label
                className={`flex items-start gap-3 rounded-xl border p-4 transition ${
                  esewaAvailable ? "cursor-pointer" : "cursor-not-allowed opacity-60"
                } ${
                  effectiveMethod === "ESEWA"
                    ? "border-blue-700 bg-blue-50 ring-2 ring-blue-100"
                    : "border-slate-300 bg-white"
                }`}
              >
                <input
                  type="radio"
                  name="payment_method"
                  value="ESEWA"
                  checked={effectiveMethod === "ESEWA"}
                  disabled={!esewaAvailable}
                  onChange={() => setPaymentMethod("ESEWA")}
                  className="mt-1"
                />
                <span>
                  <span className="block text-sm font-semibold text-slate-900">
                    Pay via eSewa
                  </span>
                  <span className="block text-xs text-slate-600">
                    {esewaAvailable
                      ? `Pay ${formatNpr(fee)} online now.`
                      : "Not available for this service."}
                  </span>
                </span>
              </label>
            </div>
          </fieldset>
        )}
        <div className="rounded-xl bg-blue-50 p-4 text-sm leading-6 text-blue-900">
          Submitting this form sends an appointment request. It does not
          guarantee your preferred date or time. Please wait for approval
          from the ward office.
        </div>

        <Button type="submit" size="lg" loading={submitting} className="w-full">{effectiveMethod === "ESEWA"
            ? `Submit and pay ${formatNpr(fee)} with eSewa`
            : "Submit appointment request"}
        </Button>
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
