import { z } from "zod";
import { AppointmentService } from "../types/appointment.types";

// NPR amount: 0 to 1,000,000 with at most 2 decimal places
const fee = z
    .number("Fee must be a number")
    .min(0, "Fee cannot be negative")
    .max(1_000_000, "Fee is too large")
    .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, {
        message: "Fee can have at most 2 decimal places",
    });

// PUT /services/:service
export const updateServiceValidatorSchema = z.object({
    body: z
        .object({
            is_free: z.boolean("is_free must be true or false"),
            cash_fee: fee,
            online_fee: fee,
            esewa_enabled: z.boolean("esewa_enabled must be true or false"),
        })
        .superRefine((body, ctx) => {
            if (!body.is_free && body.esewa_enabled && body.online_fee <= 0) {
                ctx.addIssue({
                    code: "custom",
                    path: ["online_fee"],
                    message: "Enter an online fee greater than 0 to enable eSewa",
                });
            }
        }),
    query: z.object({}),
    params: z.object({
        service: z.enum(AppointmentService, { error: "Unknown service" }),
    }),
});
