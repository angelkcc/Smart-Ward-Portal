"use client";

import Link from "next/link";

export default function PaymentFailurePage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-lg rounded-2xl border bg-white p-8 text-center shadow-sm">

        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-100 text-3xl text-red-700">
          ✕
        </div>

        <h1 className="mt-5 text-2xl font-bold text-slate-900">
          Payment Unsuccessful
        </h1>

        <p className="mt-3 text-sm leading-6 text-slate-600">
          Your eSewa payment was not completed. Your appointment
          request may still be available in My Appointments.
        </p>

        <p className="mt-3 text-sm text-slate-600">
          Please check your payment status before attempting
          another payment.
        </p>

        <Link
          href="/appointments"
          className="mt-6 inline-block w-full rounded-xl bg-teal-700 px-5 py-3 font-semibold text-white hover:bg-teal-800"
        >
          View My Appointments
        </Link>

      </div>
    </div>
  );
}