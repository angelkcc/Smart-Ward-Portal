import express from "express";
import {
    createAppointment,
    getAllAppointments,
    getAppointmentById,
    rescheduleAppointment,
    updateAppointment,
} from "../controllers/appointment.controller";
import {
    changePaymentMethod,
    checkEsewaPayment,
    confirmCashPayment,
    getPaymentOptions,
    initiateEsewaPayment,
    verifyEsewaPayment,
} from "../controllers/payment.controller";
import { authenticate } from "../middlewares/auth.middleware";
import { rateLimit } from "../middlewares/rateLimit.middleware";
import { validate } from "../middlewares/validator.middleware";
import { rescheduleValidator } from "../validators/timeSlot.validator";
import { Role } from "../types/enum.types";

const router = express.Router();

// at most 20 payment actions per minute per user
const paymentLimiter = rateLimit({
    windowMs: 60_000,
    max: 20,
    message: "Too many payment requests. Please wait a minute.",
});

// Authenticated citizens and admins
router.get("/", authenticate(), getAllAppointments);
// Fees and eSewa availability (declared before "/:id" so "payment-options" is not read as an id)
router.get("/payment-options", authenticate(), getPaymentOptions);
router.get("/:id", authenticate(), getAppointmentById);
router.post("/", authenticate(), createAppointment);

// eSewa payment (the owner of the appointment only)
router.post("/esewa/verify", authenticate(), paymentLimiter, verifyEsewaPayment);
router.post("/:id/esewa/initiate", authenticate(), paymentLimiter, initiateEsewaPayment);
router.post("/:id/esewa/check", authenticate(), paymentLimiter, checkEsewaPayment);
// The owner may switch between cash and eSewa until the appointment is paid
router.patch("/:id/payment-method", authenticate(), paymentLimiter, changePaymentMethod);

// Admin: confirm that the cash fee was received at the office
router.post("/:id/cash/confirm", authenticate([Role.ADMIN]), confirmCashPayment);

// Admin: move an appointment to another time slot
router.post("/:id/reschedule", authenticate([Role.ADMIN]), validate(rescheduleValidator), rescheduleAppointment);

// Admin-only action
router.patch("/:id", authenticate([Role.ADMIN]), updateAppointment);

export default router;
