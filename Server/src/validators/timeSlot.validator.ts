import { z } from "zod";
import { AppointmentService } from "../types/appointment.types";
import { isValidDate, isValidTime } from "../utils/nepalTime.utlis";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid ID");
const date = z.string().refine(isValidDate, "Invalid date");
const time = z.string().refine(isValidTime, "Invalid time");
const service = z.enum(AppointmentService, { error: "Unknown service" });
const capacity = z.number().int("Capacity must be a whole number").min(1, "Capacity must be at least 1").max(500);
const idParams = z.object({ id: objectId });

// NOTE: query values are read as plain strings in the controller; these schemas only check them.
export const availabilityValidator = z.object({
    body: z.object({}),
    query: z.object({ service, date }),
    params: z.object({}),
});

export const availableDatesValidator = z.object({
    body: z.object({}),
    query: z.object({ service }),
    params: z.object({}),
});

export const listSlotsValidator = z.object({
    body: z.object({}),
    query: z.object({ service: service.optional(), from: date.optional(), to: date.optional() }),
    params: z.object({}),
});

export const createSlotValidator = z.object({
    body: z.object({ service, date, time, capacity }),
    query: z.object({}),
    params: z.object({}),
});

export const generateSlotsValidator = z.object({
    body: z
        .object({
            service,
            date_from: date,
            date_to: date,
            weekdays: z.array(z.number().int().min(0).max(6)).min(1, "Choose at least one weekday"),
            start_time: time,
            end_time: time,
            duration_minutes: z.number().int().min(5, "Duration must be at least 5 minutes").max(480),
            capacity,
        })
        .refine((b) => b.date_to >= b.date_from, { path: ["date_to"], message: "End date is before the start date" })
        .refine((b) => b.end_time > b.start_time, { path: ["end_time"], message: "End time must be after the start time" }),
    query: z.object({}),
    params: z.object({}),
});

export const updateSlotValidator = z.object({
    body: z.object({
        date: date.optional(),
        time: time.optional(),
        capacity: capacity.optional(),
        is_active: z.boolean().optional(),
    }),
    query: z.object({}),
    params: idParams,
});

export const slotIdValidator = z.object({
    body: z.object({}),
    query: z.object({}),
    params: idParams,
});

export const createBlockValidator = z.object({
    body: z
        .object({
            service: service.nullable().optional(),
            date,
            start_time: time.optional(),
            end_time: time.optional(),
            reason: z.string().trim().max(200).optional(),
        })
        .refine((b) => Boolean(b.start_time) === Boolean(b.end_time), {
            path: ["end_time"],
            message: "Enter both a start and an end time, or neither",
        })
        .refine((b) => !b.start_time || !b.end_time || b.end_time > b.start_time, {
            path: ["end_time"],
            message: "End time must be after the start time",
        }),
    query: z.object({}),
    params: z.object({}),
});

export const rescheduleValidator = z.object({
    body: z.object({
        slot_id: objectId,
        reason: z.string().trim().min(3, "Please give a reason for rescheduling").max(500),
    }),
    query: z.object({}),
    params: idParams,
});
