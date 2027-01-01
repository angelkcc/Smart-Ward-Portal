import mongoose, { Document } from "mongoose";
import { AppointmentService } from "../types/appointment.types";

export interface ITimeSlot extends Document {
    service: AppointmentService;
    date: string;          // "YYYY-MM-DD" (Nepal calendar day)
    time: string;          // "HH:mm" (Nepal time)
    capacity: number;      // how many appointments this slot accepts
    booked_count: number;  // appointments currently holding a seat (every status except REJECTED)
    is_active: boolean;    // an admin can switch a slot off without deleting it
    created_by?: mongoose.Types.ObjectId;
}

const timeSlotSchema = new mongoose.Schema<ITimeSlot>(
    {
        service: { type: String, enum: Object.values(AppointmentService), required: true },
        date: { type: String, required: true },
        time: { type: String, required: true },
        capacity: { type: Number, required: true, min: 1, max: 500 },
        booked_count: { type: Number, default: 0, min: 0 },
        is_active: { type: Boolean, default: true },
        created_by: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    },
    { timestamps: true },
);

// One slot per service, day and time
timeSlotSchema.index({ service: 1, date: 1, time: 1 }, { unique: true });
timeSlotSchema.index({ date: 1, time: 1 });

const TimeSlot = mongoose.model<ITimeSlot>("TimeSlot", timeSlotSchema);
export default TimeSlot;
