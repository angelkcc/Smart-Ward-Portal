
import mongoose from "mongoose";
import Appointment from "../models/appointment.model";
import AppError from "../utils/appError.utlis";
import { catchAsync } from "../utils/catchAsync.utlis";
import sendResponse from "../utils/SendResponse.utlis";
import { nepalNow } from "../utils/nepalTime.utlis";
import { releaseSeat, reserveSeat } from "../utils/slotBooking.utlis";
import { isStaff } from "../utils/role.utlis";
import { esewaUnavailableMessage, getServiceConfig } from "../config/serviceFees.config";
import { PaymentMethod, PaymentStatus } from "../types/payment.types";
import {
    AppointmentService,
    AppointmentStatus,
} from "../types/appointment.types";

// CREATE APPOINTMENT - CITIZEN
// The date and time always come from the chosen time slot, never from the request.
export const createAppointment = catchAsync(async (req, res) => {
    const {
        full_name,
        phone_number,
        service,
        slot_id,
        reason,
        payment_method = PaymentMethod.CASH,
    } = req.body;

    if (!full_name || !phone_number || !service || !reason) {
        throw new AppError("Please provide all required appointment details", 400);
    }

    if (typeof full_name !== "string" || full_name.trim().length < 3) {
        throw new AppError("Full name must be at least 3 characters", 400);
    }

    if (typeof reason !== "string" || reason.trim().length < 5) {
        throw new AppError("Reason must be at least 5 characters", 400);
    }

    if (!Object.values(AppointmentService).includes(service)) {
        throw new AppError("Invalid appointment service", 400);
    }

    if (typeof slot_id !== "string" || !mongoose.isValidObjectId(slot_id)) {
        throw new AppError("Please select an available time slot", 400, undefined, "SLOT_REQUIRED");
    }

    if (!Object.values(PaymentMethod).includes(payment_method)) {
        throw new AppError("Invalid payment method", 400);
    }

    // The fee and the available payment methods ALWAYS come from the server (database
    // settings edited by an admin), never from the request.
    const config = await getServiceConfig(service);

    let paymentAmount: number;
    let paymentStatus: PaymentStatus;
    if (payment_method === PaymentMethod.ESEWA) {
        if (!config.esewa_available) {
            throw new AppError(esewaUnavailableMessage(config.esewa_unavailable_reason), 400);
        }
        paymentAmount = config.online_fee;
        paymentStatus = PaymentStatus.PENDING;
    } else {
        // Cash stays "pay at office" until an admin confirms it. A free service needs no payment.
        paymentAmount = config.is_free ? 0 : config.cash_fee;
        paymentStatus = config.is_free ? PaymentStatus.NOT_REQUIRED : PaymentStatus.PAY_AT_OFFICE;
    }

    // The seat and the appointment are saved together or not at all.
    let appointmentId: mongoose.Types.ObjectId | undefined;
    await mongoose.connection.transaction(async (session) => {
        // The same person cannot hold the same slot twice (double click, resubmitted form).
        const duplicate = await Appointment.exists({
            created_by: req.user._id,
            slot: slot_id,
            status: { $ne: AppointmentStatus.REJECTED },
        }).session(session);
        if (duplicate) {
            throw new AppError(
                "You already have an appointment for this time. Check My appointments.",
                409,
                undefined,
                "DUPLICATE_BOOKING",
            );
        }

        const slot = await reserveSeat(slot_id, service, session);

        const [appointment] = await Appointment.create(
            [{
                full_name,
                phone_number,
                service,
                slot: slot._id,
                preferred_date: slot.date,
                preferred_time: slot.time,
                reason,
                payment_method,
                payment_amount: paymentAmount,
                payment_status: paymentStatus,
                created_by: req.user._id,
            }],
            { session },
        );
        appointmentId = appointment!._id;
    });

    sendResponse(res, {
        message: "Appointment request submitted successfully",
        data: await Appointment.findById(appointmentId),
        statusCode: 201,
    });
});


// GET APPOINTMENTS
// Admin gets all appointments.
// Citizens get only their own appointments.
export const getAllAppointments = catchAsync(async (req, res) => {
    const filter =
        isStaff(req.user.role)
            ? {}
            : { created_by: req.user._id };

    const appointments = await Appointment.find(filter)
        .populate("created_by", "full_name email")
        .sort({ createdAt: -1 });

    sendResponse(res, {
        message: "Appointments fetched successfully",
        data: appointments,
        statusCode: 200,
    });
});


// GET APPOINTMENT BY ID
export const getAppointmentById = catchAsync(async (req, res) => {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
        throw new AppError("Invalid appointment ID", 400);
    }

    const appointment = await Appointment.findById(id)
        .populate("created_by", "full_name email");

    if (!appointment) {
        throw new AppError("Appointment not found", 404);
    }

    if (
        !isStaff(req.user.role) &&
        appointment.created_by._id.toString() !== req.user._id.toString()
    ) {
        throw new AppError("You are not allowed to view this appointment", 403);
    }

    sendResponse(res, {
        message: "Appointment fetched successfully",
        data: appointment,
        statusCode: 200,
    });
});


// UPDATE APPOINTMENT STATUS - ADMIN ONLY
// The date and time are changed only through rescheduleAppointment (below), so that
// slot capacity always stays correct.
export const updateAppointment = catchAsync(async (req, res) => {
    const id = String(req.params.id);
    const { status, admin_note, preferred_date, preferred_time } = req.body;

    if (!mongoose.isValidObjectId(id)) {
        throw new AppError("Invalid appointment ID", 400);
    }

    if (!Object.values(AppointmentStatus).includes(status)) {
        throw new AppError("Invalid appointment status", 400);
    }

    if (admin_note !== undefined && typeof admin_note !== "string") {
        throw new AppError("Invalid admin note", 400);
    }

    await mongoose.connection.transaction(async (session) => {
        const appointment = await Appointment.findById(id).session(session);
        if (!appointment) {
            throw new AppError("Appointment not found", 404);
        }

        if (
            status === AppointmentStatus.RESCHEDULED ||
            (preferred_date !== undefined && preferred_date !== appointment.preferred_date) ||
            (preferred_time !== undefined && preferred_time !== appointment.preferred_time)
        ) {
            throw new AppError(
                "To change the date or time, reschedule the appointment to another time slot.",
                400,
                undefined,
                "USE_RESCHEDULE",
            );
        }

        if (status === AppointmentStatus.APPROVED) {
            if (appointment.preferred_date < nepalNow().date) {
                throw new AppError("Appointment date cannot be in the past", 400);
            }
            if (
                appointment.payment_method === PaymentMethod.ESEWA &&
                appointment.payment_status !== PaymentStatus.PAID
            ) {
                throw new AppError(
                    "This appointment is waiting for the eSewa payment and cannot be approved yet.",
                    400,
                );
            }
            // Appointments without a time slot (older records) keep the one-per-time rule.
            if (!appointment.slot) {
                const clash = await Appointment.exists({
                    _id: { $ne: appointment._id },
                    slot: null,
                    preferred_date: appointment.preferred_date,
                    preferred_time: appointment.preferred_time,
                    status: AppointmentStatus.APPROVED,
                }).session(session);
                if (clash) {
                    throw new AppError(
                        "This appointment time is already booked. Please select another time.",
                        409,
                    );
                }
            }
        }

        // Rejecting frees the seat; taking a rejected request back needs a seat again.
        if (appointment.slot) {
            const held = appointment.status !== AppointmentStatus.REJECTED;
            const holds = status !== AppointmentStatus.REJECTED;
            if (held && !holds) await releaseSeat(appointment.slot, session);
            if (!held && holds) await reserveSeat(appointment.slot, appointment.service, session);
        }

        appointment.status = status;
        if (admin_note !== undefined) {
            appointment.admin_note = admin_note.trim();
        }
        await appointment.save({ session });
    });

    sendResponse(res, {
        message: "Appointment updated successfully",
        data: await Appointment.findById(id).populate("created_by", "full_name email"),
        statusCode: 200,
    });
});


// RESCHEDULE - ADMIN ONLY: free the old seat, take a new one, keep the payment as it is
export const rescheduleAppointment = catchAsync(async (req, res) => {
    const id = String(req.params.id);
    const { slot_id, reason } = req.body;

    await mongoose.connection.transaction(async (session) => {
        const appointment = await Appointment.findById(id).session(session);
        if (!appointment) {
            throw new AppError("Appointment not found", 404);
        }
        if (appointment.status === AppointmentStatus.REJECTED) {
            throw new AppError("A rejected appointment cannot be rescheduled", 400);
        }
        if (appointment.slot?.toString() === slot_id) {
            throw new AppError("Choose a different time slot", 400);
        }
        const duplicate = await Appointment.exists({
            _id: { $ne: appointment._id },
            created_by: appointment.created_by,
            slot: slot_id,
            status: { $ne: AppointmentStatus.REJECTED },
        }).session(session);
        if (duplicate) {
            throw new AppError(
                "This citizen already has an appointment in that time slot",
                409,
                undefined,
                "DUPLICATE_BOOKING",
            );
        }

        const slot = await reserveSeat(slot_id, appointment.service, session);
        if (appointment.slot) await releaseSeat(appointment.slot, session);

        appointment.previous_date = appointment.preferred_date;
        appointment.previous_time = appointment.preferred_time;
        appointment.slot = slot._id;
        appointment.preferred_date = slot.date;
        appointment.preferred_time = slot.time;
        appointment.status = AppointmentStatus.RESCHEDULED;
        appointment.reschedule_reason = reason;
        appointment.rescheduled_at = new Date();
        await appointment.save({ session });
    });

    sendResponse(res, {
        message: "Appointment rescheduled successfully",
        data: await Appointment.findById(id).populate("created_by", "full_name email"),
        statusCode: 200,
    });
});
