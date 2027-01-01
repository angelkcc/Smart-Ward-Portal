import { apiFetch } from "@/lib/api";
import type {
  Appointment,
  AppointmentService,
  BlockedTime,
  BlockedTimeInput,
  GenerateSlotsInput,
  SlotAvailability,
  TimeSlot,
} from "@/types";

/* ---------- citizens ---------- */

export const getAvailability = (service: AppointmentService, date: string) =>
  apiFetch<{ date: string; slots: SlotAvailability[] }>(
    `/time-slots/availability?service=${service}&date=${date}`,
  );

export const getAvailableDates = (service: AppointmentService) =>
  apiFetch<{ today: string; dates: string[] }>(`/time-slots/dates?service=${service}`);

/* ---------- staff ---------- */

export const listTimeSlots = (filter: { service?: AppointmentService | ""; from: string; to: string }) => {
  const query = new URLSearchParams({ from: filter.from, to: filter.to });
  if (filter.service) query.set("service", filter.service);
  return apiFetch<TimeSlot[]>(`/time-slots?${query}`);
};

export const createTimeSlot = (input: {
  service: AppointmentService;
  date: string;
  time: string;
  capacity: number;
}) => apiFetch<TimeSlot>("/time-slots", { method: "POST", body: input });

export const generateTimeSlots = (input: GenerateSlotsInput) =>
  apiFetch<{ created: number; skipped: number }>("/time-slots/generate", { method: "POST", body: input });

export const updateTimeSlot = (
  id: string,
  input: { date?: string; time?: string; capacity?: number; is_active?: boolean },
) => apiFetch<TimeSlot>(`/time-slots/${id}`, { method: "PATCH", body: input });

export const deleteTimeSlot = (id: string) => apiFetch<null>(`/time-slots/${id}`, { method: "DELETE" });

export const listSlotAppointments = (id: string) => apiFetch<Appointment[]>(`/time-slots/${id}/appointments`);

export const listBlockedTimes = () => apiFetch<BlockedTime[]>("/time-slots/blocks");

export const createBlockedTime = (input: BlockedTimeInput) =>
  apiFetch<{ block: BlockedTime; affected_appointments: number }>("/time-slots/blocks", {
    method: "POST",
    body: input,
  });

export const deleteBlockedTime = (id: string) =>
  apiFetch<null>(`/time-slots/blocks/${id}`, { method: "DELETE" });

export const rescheduleAppointment = (id: string, input: { slot_id: string; reason: string }) =>
  apiFetch<Appointment>(`/appointments/${id}/reschedule`, { method: "POST", body: input });
