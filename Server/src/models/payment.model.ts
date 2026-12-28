import mongoose, { Schema, Document, Types } from "mongoose";
import {
    PaymentMethod,
    PaymentStatus,
} from "../types/payment.types";

export interface IPayment extends Document {
    appointment: Types.ObjectId;
    created_by: Types.ObjectId;
    method: PaymentMethod;
    amount: number;
    status: PaymentStatus;
    transaction_uuid?: string;
    transaction_code?: string;
    paid_at?: Date;
    createdAt: Date;
    updatedAt: Date;
}

const paymentSchema = new Schema<IPayment>(
    {
        appointment: {
            type: Schema.Types.ObjectId,
            ref: "Appointment",
            required: true,
            unique: true,
        },

        created_by: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },

        method: {
            type: String,
            enum: Object.values(PaymentMethod),
            required: true,
        },

        amount: {
            type: Number,
            required: true,
            min: 0,
        },

        status: {
            type: String,
            enum: Object.values(PaymentStatus),
            default: PaymentStatus.PENDING,
        },

        transaction_uuid: {
            type: String,
            unique: true,
            sparse: true,
        },

        transaction_code: {
            type: String,
        },

        paid_at: {
            type: Date,
        },
    },
    {
        timestamps: true,
    }
);

const Payment = mongoose.model<IPayment>(
    "Payment",
    paymentSchema
);

export default Payment;