import mongoose from "mongoose";
import { randomUUID } from "node:crypto";

import Payment from "../models/payment.model";
import Appointment from "../models/appointment.model";

import AppError from "../utils/appError.utlis";
import { catchAsync } from "../utils/catchAsync.utlis";

import {
    PaymentMethod,
    PaymentStatus,
    PAYMENT_AMOUNTS,
} from "../types/payment.types";

import {
    createEsewaPayment,
    verifyEsewaPayment,
} from "../services/esewa.service";


// ==================== INITIATE PAYMENT ====================

export const initiatePayment = catchAsync(async (req, res) => {
    const { appointmentId, method } = req.body;

    if (!req.user) {
        throw new AppError("Authentication required", 401);
    }

    if (!mongoose.isValidObjectId(appointmentId)) {
        throw new AppError("Invalid appointment ID", 400);
    }

    if (!Object.values(PaymentMethod).includes(method)) {
        throw new AppError("Invalid payment method", 400);
    }

    const appointment = await Appointment.findById(appointmentId);

    if (!appointment) {
        throw new AppError("Appointment not found", 404);
    }

    if (String(appointment.created_by) !== String(req.user._id)) {
        throw new AppError("Access denied", 403);
    }

    const amount = PAYMENT_AMOUNTS[method as PaymentMethod];

    let payment = await Payment.findOne({
        appointment: appointmentId,
    });

    if (payment && payment.status === PaymentStatus.PAID) {
        throw new AppError("Payment already completed", 400);
    }

    if (payment && payment.method !== method) {
        throw new AppError(
            "A payment method has already been selected",
            400
        );
    }

    if (!payment) {
        payment = await Payment.create({
            appointment: appointmentId,
            created_by: req.user._id,
            method,
            amount,
            status: PaymentStatus.PENDING,
            ...(method === PaymentMethod.ESEWA && {
                transaction_uuid: randomUUID(),
            }),
        });
    }

    let esewa = null;

    if (method === PaymentMethod.ESEWA) {
        const frontendUrl = process.env.FRONTEND_URL;

        if (!frontendUrl) {
            throw new AppError(
                "Frontend URL is not configured",
                500
            );
        }

        const baseUrl = frontendUrl.replace(/\/$/, "");

        esewa = createEsewaPayment(
            payment.amount,
            payment.transaction_uuid!,
            `${baseUrl}/payments/success?paymentId=${payment._id}`,
            `${baseUrl}/payments/failure?paymentId=${payment._id}`
        );
    }

    res.status(200).json({
        message: "Payment initiated successfully",
        success: true,
        data: {
            payment,
            esewa,
        },
    });
});


// ==================== VERIFY ESEWA PAYMENT ====================

export const verifyPayment = catchAsync(async (req, res) => {
    const { id } = req.params;

    if (!req.user) {
        throw new AppError("Authentication required", 401);
    }

    if (!mongoose.isValidObjectId(id)) {
        throw new AppError("Invalid payment ID", 400);
    }

    const payment = await Payment.findOne({
        _id: id,
        created_by: req.user._id,
    });

    if (!payment) {
        throw new AppError("Payment not found", 404);
    }

    if (payment.method !== PaymentMethod.ESEWA) {
        throw new AppError("Not an eSewa payment", 400);
    }

    if (!payment.transaction_uuid) {
        throw new AppError("Transaction ID missing", 400);
    }

    if (payment.status === PaymentStatus.PAID) {
        res.status(200).json({
            message: "Payment already verified",
            success: true,
            data: payment,
        });

        return;
    }

    const result = await verifyEsewaPayment(
        payment.transaction_uuid,
        payment.amount
    );

    if (result.status === "COMPLETE" && result.ref_id) {
        payment.status = PaymentStatus.PAID;
        payment.transaction_code = result.ref_id;
        payment.paid_at = new Date();

        await payment.save();
    }

    res.status(200).json({
        message:
            payment.status === PaymentStatus.PAID
                ? "Payment verified successfully"
                : "Payment is not yet confirmed",
        success: true,
        data: payment,
    });
});


// ==================== MARK CASH PAYMENT AS PAID ====================

export const markCashPaymentPaid = catchAsync(async (req, res) => {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
        throw new AppError("Invalid payment ID", 400);
    }

    const payment = await Payment.findById(id);

    if (!payment) {
        throw new AppError("Payment not found", 404);
    }

    if (payment.method !== PaymentMethod.COD) {
        throw new AppError(
            "Only cash payments can be marked manually",
            400
        );
    }

    if (payment.status !== PaymentStatus.PAID) {
        payment.status = PaymentStatus.PAID;
        payment.paid_at = new Date();

        await payment.save();
    }

    res.status(200).json({
        message: "Cash payment marked as paid",
        success: true,
        data: payment,
    });
});
// ==================== GET PAYMENTS ====================

export const listPayments = catchAsync(async (req, res) => {
    if (!req.user) {
        throw new AppError("Authentication required", 401);
    }

    // Admins can see all payments.
    // Citizens can only see their own payments.
    const filter =
        req.user.role === "ADMIN"
            ? {}
            : { created_by: req.user._id };

    const payments = await Payment.find(filter)
        .sort({ createdAt: -1 });

    res.status(200).json({
        message: "Payments retrieved successfully",
        success: true,
        data: payments,
    });
});