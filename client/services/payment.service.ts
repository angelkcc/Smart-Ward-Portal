
import { apiFetch } from "@/lib/api";
import type {
  Payment,
  PaymentMethod,
} from "@/types";

export interface InitiatePaymentResult {
  payment: Payment;
  esewa: {
    url: string;
    fields: Record<string, string>;
  } | null;
}

// Get all payments belonging to the logged-in citizen,
// or all payments if the logged-in user is an admin.
export const listPayments = () =>
  apiFetch<Payment[]>("/payments");

// Initiate payment for an appointment.
export const initiatePayment = (
  appointmentId: string,
  method: PaymentMethod,
) =>
  apiFetch<InitiatePaymentResult>("/payments/initiate", {
    method: "POST",
    body: {
      appointmentId,
      method,
    },
  });

// Verify an eSewa transaction with the backend.
export const verifyPayment = (paymentId: string) =>
  apiFetch<Payment>(`/payments/${paymentId}/verify`, {
    method: "POST",
  });

// Admin confirms cash received at the ward office.
export const markCashPaymentPaid = (paymentId: string) =>
  apiFetch<Payment>(`/payments/${paymentId}/cash-paid`, {
    method: "PATCH",
  });
