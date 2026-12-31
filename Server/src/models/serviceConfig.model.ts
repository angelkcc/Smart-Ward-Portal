import mongoose, { Document } from "mongoose";
import { AppointmentService } from "../types/appointment.types";

export interface IServiceConfig extends Document {
    service: AppointmentService;
    is_free: boolean;
    cash_fee: number;
    online_fee: number;
    esewa_enabled: boolean;
    updated_by?: mongoose.Types.ObjectId;
}

// One document per appointment service (BIRTH_REGISTRATION, DEATH_REGISTRATION, ...).
// The list of services itself is fixed in the code (AppointmentService enum);
// this collection stores the FEES and PAYMENT SETTINGS that an admin edits in the dashboard.
const serviceConfigSchema = new mongoose.Schema<IServiceConfig>(
    {
        service: {
            type: String,
            enum: Object.values(AppointmentService),
            required: [true, "Service is required"],
            unique: true,
        },
        // A free service has no fee and no payment step
        is_free: {
            type: Boolean,
            default: false,
        },
        // Fee (NPR) when the citizen pays in cash at the ward office
        cash_fee: {
            type: Number,
            default: 0,
            min: [0, "Fee cannot be negative"],
            max: [1_000_000, "Fee is too large"],
        },
        // Fee (NPR) charged when the citizen pays online through eSewa
        online_fee: {
            type: Number,
            default: 0,
            min: [0, "Fee cannot be negative"],
            max: [1_000_000, "Fee is too large"],
        },
        // Master switch for eSewa for this service
        esewa_enabled: {
            type: Boolean,
            default: false,
        },
        updated_by: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
        },
    },
    { timestamps: true },
);

const ServiceConfig = mongoose.model<IServiceConfig>("ServiceConfig", serviceConfigSchema);
export default ServiceConfig;
