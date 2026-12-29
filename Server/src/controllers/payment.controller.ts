import crypto from "crypto";
import mongoose from "mongoose";
import ENV_CONFIG from "../config/env.config";
import { getAllServiceFees } from "../config/serviceFees.config";
import Appointment from "../models/appointment.model";
import { PaymentMethod, PaymentStatus } from "../types/payment.types";
import AppError from "../utils/appError.utlis";
import { catchAsync } from "../utils/catchAsync.utlis";
import {
    buildPaymentForm,
    decodeAndVerifyResponse,
    fetchTransactionStatus,
    isEsewaConfigured,
} from "../utils/esewa.utlis";
import sendResponse from "../utils/SendResponse.utlis";

const requireEsewa = () => {
    if (!isEsewaConfigured()) {
        throw new AppError("eSewa payment is not configured on the server", 503);
    }
};

// Loads the appointment and makes sure the logged-in user owns it and it is an eSewa one.
const findOwnEsewaAppointment = async (id: string, userId: string) => {
    if (!mongoose.isValidObjectId(id)) {
        throw new AppError("Invalid appointment ID", 400);
    }
    const appointment = await Appointment.findById(id);
    if (!appointment) {
        throw new AppError("Appointment not found", 404);
    }
    if (appointment.created_by.toString() !== userId) {
        throw new AppError("You are not allowed to pay for this appointment", 403);
    }
    if (appointment.payment_method !== PaymentMethod.ESEWA) {
        throw new AppError("This appointment is not set to pay through eSewa", 400);
    }
    return appointment;
};

// Marks an appointment as paid (only if it is not already paid).
const markPaid = async (appointmentId: mongoose.Types.ObjectId, transactionCode?: string) => {
    await Appointment.updateOne(
        { _id: appointmentId, payment_status: { $ne: PaymentStatus.PAID } },
        {
            $set: {
                payment_status: PaymentStatus.PAID,
                paid_at: new Date(),
                ...(transactionCode ? { esewa_transaction_code: transactionCode } : {}),
            },
        },
    );
};

//* GET /appointments/payment-options
// Tells the form which fee applies to each service and whether eSewa is switched on.
export const getPaymentOptions = catchAsync(async (_req, res) => {
    sendResponse(res, {
        message: "Payment options fetched successfully",
        data: { esewa_enabled: isEsewaConfigured(), fees: getAllServiceFees() },
        statusCode: 200,
    });
});

//* POST /appointments/:id/esewa/initiate
// Creates a fresh transaction id and returns the SIGNED form fields for eSewa.
export const initiateEsewaPayment = catchAsync(async (req, res) => {
    requireEsewa();
    const appointment = await findOwnEsewaAppointment(String(req.params.id), req.user._id.toString());

    if (appointment.payment_status === PaymentStatus.PAID) {
        throw new AppError("This appointment is already paid", 400);
    }
    if (!(appointment.payment_amount > 0)) {
        throw new AppError("There is no fee to pay for this appointment", 400);
    }

    // A new id for every attempt (eSewa wants each attempt to be unique).
    appointment.esewa_transaction_uuid = crypto.randomUUID();
    await appointment.save();

    sendResponse(res, {
        message: "Payment started",
        data: buildPaymentForm(appointment.esewa_transaction_uuid, appointment.payment_amount),
        statusCode: 200,
    });
});

//* POST /appointments/esewa/verify   body: { data }
// Called by our website after eSewa sends the citizen back with ?data=...
export const verifyEsewaPayment = catchAsync(async (req, res) => {
    requireEsewa();
    const { data } = req.body as { data?: unknown };
    if (typeof data !== "string" || !data) {
        throw new AppError("Payment data is required", 400);
    }

    // 1) The signature proves the message really came from eSewa and was not changed.
    const payload = decodeAndVerifyResponse(data);

    // 2) It must belong to one of THIS user's appointments.
    const appointment = await Appointment.findOne({
        esewa_transaction_uuid: String(payload.transaction_uuid),
        created_by: req.user._id,
    });
    if (!appointment) {
        throw new AppError("No matching payment was found for your account", 404);
    }

    // Already confirmed earlier (page refreshed): just answer OK.
    if (appointment.payment_status === PaymentStatus.PAID) {
        sendResponse(res, { message: "Payment already confirmed", data: appointment, statusCode: 200 });
        return;
    }

    // 3) The details must match what we asked for.
    if (payload.product_code !== ENV_CONFIG.ESEWA_PRODUCT_CODE) {
        throw new AppError("Payment details do not match", 400);
    }
    if (Number(payload.total_amount) !== appointment.payment_amount) {
        throw new AppError("Paid amount does not match the service fee", 400);
    }
    if (payload.status !== "COMPLETE") {
        throw new AppError(`Payment was not completed (status: ${payload.status ?? "unknown"})`, 400);
    }

    // 4) Final check straight with eSewa (server to server).
    const remote = await fetchTransactionStatus(appointment.esewa_transaction_uuid!, appointment.payment_amount);
    if (
        remote.status !== "COMPLETE" ||
        Number(remote.total_amount) !== appointment.payment_amount ||
        (remote.transaction_uuid && remote.transaction_uuid !== appointment.esewa_transaction_uuid)
    ) {
        throw new AppError("eSewa has not confirmed this payment", 400);
    }

    await markPaid(appointment._id, payload.transaction_code);
    const updated = await Appointment.findById(appointment._id);

    sendResponse(res, { message: "Payment confirmed", data: updated, statusCode: 200 });
});

//* POST /appointments/:id/esewa/check
// For people who paid but closed the browser before coming back: ask eSewa about the
// latest attempt and update the appointment if it was paid.
export const checkEsewaPayment = catchAsync(async (req, res) => {
    requireEsewa();
    const appointment = await findOwnEsewaAppointment(String(req.params.id), req.user._id.toString());

    if (appointment.payment_status !== PaymentStatus.PAID) {
        if (!appointment.esewa_transaction_uuid) {
            throw new AppError("No eSewa payment has been started for this appointment yet", 400);
        }
        const remote = await fetchTransactionStatus(appointment.esewa_transaction_uuid, appointment.payment_amount);
        if (remote.status === "COMPLETE" && Number(remote.total_amount) === appointment.payment_amount) {
            await markPaid(appointment._id, remote.ref_id ?? undefined);
        }
    }

    const updated = await Appointment.findById(appointment._id);
    sendResponse(res, {
        message: updated?.payment_status === PaymentStatus.PAID ? "Payment confirmed" : "Payment not completed yet",
        data: updated,
        statusCode: 200,
    });
});
