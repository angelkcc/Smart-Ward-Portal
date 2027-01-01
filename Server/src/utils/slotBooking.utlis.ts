import mongoose, { ClientSession } from "mongoose";
import BlockedTime, { IBlockedTime } from "../models/blockedTime.model";
import TimeSlot from "../models/timeSlot.model";
import { AppointmentService } from "../types/appointment.types";
import AppError from "./appError.utlis";
import { isPast } from "./nepalTime.utlis";

export const isBlocked = (
    blocks: Pick<IBlockedTime, "service" | "date" | "start_time" | "end_time">[],
    slot: { service: string; date: string; time: string },
): boolean =>
    blocks.some(
        (block) =>
            block.date === slot.date &&
            (!block.service || block.service === slot.service) &&
            (!block.start_time || !block.end_time ||
                (slot.time >= block.start_time && slot.time < block.end_time)),
    );

const unavailable = () =>
    new AppError(
        "This time slot is no longer available. Please select another available time.",
        409,
        undefined,
        "SLOT_UNAVAILABLE",
    );

/**
 * Takes one seat in a slot. Must run inside a transaction, so that the seat and the
 * appointment are saved together or not at all.
 * The capacity test and the increment are ONE database operation, so two people can never
 * both take the last seat.
 */
export const reserveSeat = async (
    slotId: string | mongoose.Types.ObjectId,
    service: AppointmentService,
    session: ClientSession,
) => {
    const slot = await TimeSlot.findById(slotId).session(session);
    if (!slot || slot.service !== service) throw unavailable();
    if (isPast(slot.date, slot.time)) {
        throw new AppError(
            "This time has already passed. Please select another available time.",
            400,
            undefined,
            "SLOT_PAST",
        );
    }
    const blocks = await BlockedTime.find({ date: slot.date }).session(session);
    if (!slot.is_active || isBlocked(blocks, slot)) throw unavailable();

    const reserved = await TimeSlot.findOneAndUpdate(
        { _id: slot._id, is_active: true, $expr: { $lt: ["$booked_count", "$capacity"] } },
        { $inc: { booked_count: 1 } },
        { session, returnDocument: "after" },
    );
    if (!reserved) {
        throw new AppError(
            "This time slot has just been booked. Please select another available time.",
            409,
            undefined,
            "SLOT_FULL",
        );
    }
    return reserved;
};

export const releaseSeat = async (slotId: mongoose.Types.ObjectId, session: ClientSession) => {
    await TimeSlot.updateOne(
        { _id: slotId, booked_count: { $gt: 0 } },
        { $inc: { booked_count: -1 } },
        { session },
    );
};
