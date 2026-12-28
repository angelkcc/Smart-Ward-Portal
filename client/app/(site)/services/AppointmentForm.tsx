"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { RequireAuth } from "@/components/layout/RequireAuth";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Feedback";
import { Card } from "@/components/ui/Layout";
import { toApiError } from "@/lib/api";
import { useToast } from "@/components/ui/Toast";
import { createAppointment } from "@/services/appointment.service";
import { initiatePayment } from "@/services/payment.service";
import type {
  AppointmentInput,
  AppointmentService,
  PaymentMethod,
} from "@/types";

const SERVICES: { value: AppointmentService; label: string }[] = [
  { value: "BIRTH_REGISTRATION", label: "Birth Registration" },
  { value: "DEATH_REGISTRATION", label: "Death Registration" },
  { value: "MARRIAGE_REGISTRATION", label: "Marriage Registration" },
  { value: "LAND_OWNERSHIP", label: "Land Ownership / Transfer" },
  { value: "WARD_RECOMMENDATION", label: "Ward Recommendation" },
  { value: "OTHER", label: "Other Service" },
];

const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100";

function Form() {
  const router = useRouter();
  const toast = useToast();

  const [step, setStep] = useState<1 | 2>(1);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [service, setService] = useState<AppointmentService | "">("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [reason, setReason] = useState("");
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod | "">("");
  const [appointmentId, setAppointmentId] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const today = new Date();
  const minimumDate = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");

  function handleNext(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!service) {
      setError("Please select a service.");
      return;
    }

    if (phone.trim().length < 7) {
      setError("Please enter a valid phone number.");
      return;
    }

    setError("");
    setStep(2);
  }

  async function handlePayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submitting) return;

    if (!paymentMethod) {
      setError("Please select a payment method.");
      return;
    }

    if (!service) {
      setError("Please select a service.");
      setStep(1);
      return;
    }

    setError("");
    setSubmitting(true);

    try {
      let currentAppointmentId = appointmentId;

      // Create the appointment only once.
      if (!currentAppointmentId) {
        const input: AppointmentInput = {
          full_name: fullName.trim(),
          phone_number: phone.trim(),
          service,
          preferred_date: date,
          preferred_time: time,
          reason: reason.trim(),
        };

        const appointment = await createAppointment(input);
        currentAppointmentId = appointment._id;
        setAppointmentId(currentAppointmentId);
      }

      // Create the corresponding payment record.
      const result = await initiatePayment(
        currentAppointmentId,
        paymentMethod,
      );

      if (paymentMethod === "ESEWA") {
        if (!result.esewa) {
          throw new Error("eSewa payment details are missing.");
        }

        // Submit the signed payment form to eSewa.
        const paymentForm = document.createElement("form");
        paymentForm.method = "POST";
        paymentForm.action = result.esewa.url;

        Object.entries(result.esewa.fields).forEach(
          ([name, value]) => {
            const field = document.createElement("input");
            field.type = "hidden";
            field.name = name;
            field.value = value;
            paymentForm.appendChild(field);
          },
        );

        document.body.appendChild(paymentForm);
        paymentForm.submit();
        return;
      }

      toast.success(
        "Appointment submitted. Please pay at the ward office.",
      );
      router.push("/appointments");
    } catch (err) {
      setError(toApiError(err).message);
    } finally {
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
          {step === 1
            ? "Appointment application"
            : "Payment selection"}
        </h2>

        <p className="mt-2 text-sm leading-7 text-slate-600">
          {step === 1
            ? "Complete the form below to request an appointment at the ward office."
            : "Review your appointment and choose a payment method."}
        </p>
      </div>

      {/* Step indicator */}
      <div className="mb-6 grid grid-cols-2 gap-3">
        <div
          className={`rounded-xl p-3 text-center text-sm font-semibold ${
            step === 1
              ? "bg-blue-700 text-white"
              : "bg-green-100 text-green-800"
          }`}
        >
          1. Appointment details
        </div>

        <div
          className={`rounded-xl p-3 text-center text-sm font-semibold ${
            step === 2
              ? "bg-blue-700 text-white"
              : "bg-slate-100 text-slate-500"
          }`}
        >
          2. Payment method
        </div>
      </div>

      {error && (
        <div className="mb-5">
          <Alert tone="error" title="Something went wrong">
            {error}
          </Alert>
        </div>
      )}

      {step === 1 ? (
        <form onSubmit={handleNext} className="space-y-5">
          <div>
            <label
              htmlFor="full_name"
              className="mb-2 block text-sm font-semibold text-slate-700"
            >
              Full name
            </label>
            <input
              id="full_name"
              required
              minLength={3}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Enter your full name"
              className={inputClass}
            />
          </div>

          <div>
            <label
              htmlFor="phone"
              className="mb-2 block text-sm font-semibold text-slate-700"
            >
              Phone number
            </label>
            <input
              id="phone"
              required
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Enter your contact number"
              className={inputClass}
            />
          </div>

          <div>
            <label
              htmlFor="service"
              className="mb-2 block text-sm font-semibold text-slate-700"
            >
              Select service
            </label>
            <select
              id="service"
              required
              value={service}
              onChange={(e) =>
                setService(e.target.value as AppointmentService | "")
              }
              className={inputClass}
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
              <label
                htmlFor="date"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Preferred date
              </label>
              <input
                id="date"
                required
                type="date"
                min={minimumDate}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="time"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Preferred time
              </label>
              <input
                id="time"
                required
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="reason"
              className="mb-2 block text-sm font-semibold text-slate-700"
            >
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
              className={`${inputClass} resize-y`}
            />
          </div>

          <div className="rounded-xl bg-blue-50 p-4 text-sm leading-6 text-blue-900">
            Your request will remain pending until reviewed by
            the ward office. You will select your payment method
            in the next step.
          </div>

          <Button type="submit" size="lg" className="w-full">
            Next: Payment Method
          </Button>
        </form>
      ) : (
        <form onSubmit={handlePayment} className="space-y-5">
          {/* Appointment summary */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
            <h3 className="mb-3 font-bold text-slate-900">
              Appointment summary
            </h3>

            <div className="space-y-2 text-sm text-slate-700">
              <p>
                <strong>Applicant:</strong> {fullName}
              </p>
              <p>
                <strong>Service:</strong>{" "}
                {SERVICES.find((item) => item.value === service)?.label}
              </p>
              <p>
                <strong>Date:</strong> {date}
              </p>
              <p>
                <strong>Time:</strong> {time}
              </p>
            </div>
          </div>

          <h3 className="text-lg font-bold text-slate-900">
            Choose a payment method
          </h3>

          {/* eSewa */}
          <label
            className={`flex cursor-pointer items-center gap-4 rounded-xl border-2 p-5 transition ${
              paymentMethod === "ESEWA"
                ? "border-green-600 bg-green-50"
                : "border-slate-200 bg-white hover:border-green-400"
            }`}
          >
            <input
              type="radio"
              name="paymentMethod"
              value="ESEWA"
              checked={paymentMethod === "ESEWA"}
              onChange={() => setPaymentMethod("ESEWA")}
              disabled={submitting}
              className="h-5 w-5 accent-green-600"
            />

            <div className="flex-1">
              <p className="font-bold text-green-800">
                eSewa
              </p>
              <p className="text-sm text-slate-600">
                Pay online through eSewa
              </p>
            </div>

            <span className="font-bold text-green-700">
              Rs. 10
            </span>
          </label>

          {/* Cash */}
          <label
            className={`flex cursor-pointer items-center gap-4 rounded-xl border-2 p-5 transition ${
              paymentMethod === "COD"
                ? "border-blue-600 bg-blue-50"
                : "border-slate-200 bg-white hover:border-blue-400"
            }`}
          >
            <input
              type="radio"
              name="paymentMethod"
              value="COD"
              checked={paymentMethod === "COD"}
              onChange={() => setPaymentMethod("COD")}
              disabled={submitting}
              className="h-5 w-5 accent-blue-600"
            />

            <div className="flex-1">
              <p className="font-bold text-slate-900">
                Cash at ward office
              </p>
              <p className="text-sm text-slate-600">
                Pay in person during your appointment
              </p>
            </div>

            <span className="font-bold text-blue-700">
              Rs. 15
            </span>
          </label>

          {paymentMethod && (
            <div className="rounded-xl bg-slate-100 p-4">
              <p className="text-sm text-slate-600">
                Total payable
              </p>
              <p className="text-2xl font-bold text-slate-900">
                Rs. {paymentMethod === "ESEWA" ? 10 : 15}
              </p>
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              type="button"
              size="lg"
              className="flex-1"
              onClick={() => {
                setError("");
                setStep(1);
              }}
              disabled={submitting || !!appointmentId}
            >
              Back
            </Button>

            <Button
              type="submit"
              size="lg"
              loading={submitting}
              disabled={!paymentMethod || submitting}
              className="flex-1"
            >
              {paymentMethod === "ESEWA"
                ? "Submit & Pay with eSewa"
                : "Confirm Appointment"}
            </Button>
          </div>
        </form>
      )}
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