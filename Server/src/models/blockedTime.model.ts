import mongoose, { Document } from "mongoose";
import { AppointmentService } from "../types/appointment.types";

// A date (or part of a date) on which no new appointments are accepted, e.g. a holiday.
export interface IBlockedTime extends Document {
    service: AppointmentService | null; // null = every service
    date: string;                       // "YYYY-MM-DD"
    start_time?: string;                // "HH:mm"; both times empty = the whole day
    end_time?: string;                  // "HH:mm" (not included in the block)
    reason?: string;
    created_by?: mongoose.Types.ObjectId;
}

const blockedTimeSchema = new mongoose.Schema<IBlockedTime>(
    {
        service: { type: String, enum: [...Object.values(AppointmentService), null], default: null },
        date: { type: String, required: true, index: true },
        start_time: { type: String },
        end_time: { type: String },
        reason: { type: String, trim: true, maxlength: 200, default: "" },
        created_by: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    },
    { timestamps: true },
);

const BlockedTime = mongoose.model<IBlockedTime>("BlockedTime", blockedTimeSchema);
export default BlockedTime;
