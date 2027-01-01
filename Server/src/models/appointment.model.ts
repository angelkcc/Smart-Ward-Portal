
import mongoose, { Document } from "mongoose";
import {
    AppointmentService,
    AppointmentStatus,
} from "../types/appointment.types";
import { PaymentMethod, PaymentStatus } from "../types/payment.types";

interface IAppointment extends Document {
    full_name: string;
    phone_number: string;
    service: AppointmentService;
    preferred_date: string;
    preferred_time: string;
    reason: string;
    status: AppointmentStatus;
    admin_note?: string;
    payment_method: PaymentMethod;
    payment_status: PaymentStatus;
    payment_amount: number;
    esewa_transaction_uuid?: string;
    esewa_transaction_code?: string;
    paid_at?: Date;
    payment_confirmed_by?: mongoose.Types.ObjectId;
    created_by: mongoose.Types.ObjectId;
    slot?: mongoose.Types.ObjectId;
    previous_date?: string;
    previous_time?: string;
    reschedule_reason?: string;
    rescheduled_at?: Date;
}

const appointmentSchema = new mongoose.Schema<IAppointment>(
    {
        full_name: {
            type: String,
            required: [true, "Full name is required"],
            trim: true,
            minlength: [3, "Full name must be at least 3 characters"],
        },
        phone_number: {
            type: String,
            required: [true, "Phone number is required"],
            trim: true,
        },
        service: {
            type: String,
            enum: Object.values(AppointmentService),
            required: [true, "Appointment service is required"],
        },
        preferred_date: {
            type: String,
            required: [true, "Appointment date is required"],
        },
        preferred_time: {
            type: String,
            required: [true, "Appointment time is required"],
        },
        reason: {
            type: String,
            required: [true, "Appointment reason is required"],
            trim: true,
            minlength: [5, "Reason must be at least 5 characters"],
        },
        status: {
            type: String,
            enum: Object.values(AppointmentStatus),
            default: AppointmentStatus.PENDING,
        },
        admin_note: {
            type: String,
            default: "",
            trim: true,
        },
        // ---- payment (older appointments without these fields read as CASH / PAY_AT_OFFICE) ----
        payment_method: {
            type: String,
            enum: Object.values(PaymentMethod),
            default: PaymentMethod.CASH,
        },
        payment_status: {
            type: String,
            enum: Object.values(PaymentStatus),
            default: PaymentStatus.PAY_AT_OFFICE,
        },
        // Fee in NPR, copied from the server fee table when the request is created
        payment_amount: {
            type: Number,
            default: 0,
            min: [0, "Payment amount cannot be negative"],
        },
        // Unique id of the latest eSewa payment attempt (sent to eSewa as transaction_uuid)
        esewa_transaction_uuid: {
            type: String,
            index: { unique: true, sparse: true },
        },
        // eSewa's own reference code, stored after a successful payment
        esewa_transaction_code: {
            type: String,
        },
        paid_at: {
            type: Date,
        },
        // The admin who confirmed a CASH payment at the office (empty for eSewa payments)
        payment_confirmed_by: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
        },
        created_by: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: [true, "Appointment creator is required"],
        },
        // ---- time slot (appointments made before time slots existed have none) ----
        // preferred_date / preferred_time are a copy of the slot's date and time
        slot: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "TimeSlot",
            index: true,
        },
        // ---- rescheduling by an admin ----
        previous_date: { type: String },
        previous_time: { type: String },
        reschedule_reason: { type: String, trim: true, maxlength: 500 },
        rescheduled_at: { type: Date },
    },
    { timestamps: true },
);

appointmentSchema.index({
    preferred_date: 1,
    preferred_time: 1,
    status: 1,
});

const Appointment = mongoose.model<IAppointment>(
    "Appointment",
    appointmentSchema,
);

export default Appointment;
