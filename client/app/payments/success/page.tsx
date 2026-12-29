"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { verifyPayment } from "@/services/payment.service";
import { RequireAuth } from "@/components/layout/RequireAuth";

type VerificationState =
  | "loading"
  | "success"
  | "pending"
  | "error";

function PaymentSuccessContent() {
  const searchParams = useSearchParams();
  const paymentId = searchParams.get("paymentId");

  const [status, setStatus] =
    useState<VerificationState>("loading");

  const [message, setMessage] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;

    async function verify() {
      if (!paymentId) {
        setMessage("Payment ID is missing.");
        setStatus("error");
        return;
      }

      try {
        const payment = await verifyPayment(paymentId);

        if (!active) return;

        if (payment.status === "PAID") {
          setStatus("success");
          setMessage(
            "Your eSewa payment has been verified successfully."
          );
        } else {
          setStatus("pending");
          setMessage(
            "Your payment has not been confirmed yet."
          );
        }
      } catch (error) {
        if (!active) return;

        setStatus("error");
        setMessage(
          error instanceof Error
            ? error.message
            : "Unable to verify your payment."
        );
      }
    }

    verify();

    return () => {
      active = false;
    };
  }, [paymentId, attempt]);

  function retryVerification() {
    setStatus("loading");
    setMessage("");
    setAttempt((previous) => previous + 1);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-lg rounded-2xl border bg-white p-8 text-center shadow-sm">

        {status === "loading" ? (
          <>
            <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-blue-200 border-t-blue-700" />

            <h1 className="mt-5 text-2xl font-bold">
              Verifying payment...
            </h1>

            <p className="mt-2 text-slate-600">
              Please do not close this page.
            </p>
          </>
        ) : (
          <>
            <div
              className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full text-3xl ${
                status === "success"
                  ? "bg-green-100 text-green-700"
                  : status === "pending"
                    ? "bg-amber-100 text-amber-700"
                    : "bg-red-100 text-red-700"
              }`}
            >
              {status === "success" ? "✓" : "!"}
            </div>

            <h1 className="mt-5 text-2xl font-bold text-slate-900">
              {status === "success"
                ? "Payment Successful"
                : status === "pending"
                  ? "Payment Pending"
                  : "Verification Error"}
            </h1>

            <p className="mt-3 text-sm leading-6 text-slate-600">
              {message}
            </p>

            {status !== "success" && paymentId && (
              <button
                type="button"
                onClick={retryVerification}
                className="mt-5 w-full rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white"
              >
                Verify Again
              </button>
            )}

            <Link
              href="/appointments"
              className="mt-5 inline-block w-full rounded-xl bg-teal-700 px-5 py-3 font-semibold text-white hover:bg-teal-800"
            >
              View My Appointments
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

export default function PaymentSuccessPage() {
  return (
    <RequireAuth>
      <Suspense fallback={<p>Loading payment...</p>}>
        <PaymentSuccessContent />
      </Suspense>
    </RequireAuth>
  );
}