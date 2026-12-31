
import { apiFetch } from "@/lib/api";
import type {
  Appointment,
  AppointmentInput,
  AppointmentStatus,
  EsewaFormPayload,
  PaymentMethod,
  PaymentOptions,
} from "@/types";

export const createAppointment = (input: AppointmentInput) =>
  apiFetch<Appointment>("/appointments", {
    method: "POST",
    body: input,
  });

export const listAppointments = () =>
  apiFetch<Appointment[]>("/appointments");

export const getAppointment = (id: string) =>
  apiFetch<Appointment>(`/appointments/${id}`);

export const updateAppointment = (
  id: string,
  input: {
    status: AppointmentStatus;
    admin_note?: string;
    preferred_date?: string;
    preferred_time?: string;
  },
) =>
  apiFetch<Appointment>(`/appointments/${id}`, {
    method: "PATCH",
    body: input,
  });

/** GET /api/v1/appointments/payment-options - service fees and whether eSewa is available */
export const getPaymentOptions = () =>
  apiFetch<PaymentOptions>("/appointments/payment-options");

/** POST /api/v1/appointments/:id/esewa/initiate - signed form fields to send to eSewa */
export const initiateEsewaPayment = (id: string) =>
  apiFetch<EsewaFormPayload>(`/appointments/${id}/esewa/initiate`, {
    method: "POST",
  });

/** POST /api/v1/appointments/esewa/verify - sends eSewa's "data" back to our server to be checked */
export const verifyEsewaPayment = (data: string) =>
  apiFetch<Appointment>("/appointments/esewa/verify", {
    method: "POST",
    body: { data },
  });

/** POST /api/v1/appointments/:id/esewa/check - "I already paid": ask the server to check with eSewa */
export const checkEsewaPayment = (id: string) =>
  apiFetch<Appointment>(`/appointments/${id}/esewa/check`, {
    method: "POST",
  });

/** PATCH /api/v1/appointments/:id/payment-method - the citizen switches between cash and eSewa (before paying) */
export const changePaymentMethod = (id: string, payment_method: PaymentMethod) =>
  apiFetch<Appointment>(`/appointments/${id}/payment-method`, {
    method: "PATCH",
    body: { payment_method },
  });

/** POST /api/v1/appointments/:id/cash/confirm - an admin confirms the cash fee was received */
export const confirmCashPayment = (id: string) =>
  apiFetch<Appointment>(`/appointments/${id}/cash/confirm`, {
    method: "POST",
  });
