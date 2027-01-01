import mongoose, { ClientSession } from "mongoose";
import Appointment from "../models/appointment.model";
import BlockedTime from "../models/blockedTime.model";
import TimeSlot, { ITimeSlot } from "../models/timeSlot.model";
import { AppointmentService, AppointmentStatus } from "../types/appointment.types";
import AppError from "../utils/appError.utlis";
import { catchAsync } from "../utils/catchAsync.utlis";
import { addDays, isPast, nepalNow } from "../utils/nepalTime.utlis";
import sendResponse from "../utils/SendResponse.utlis";
import { isBlocked } from "../utils/slotBooking.utlis";

const MAX_GENERATE_DAYS = 92;
const MAX_GENERATE_SLOTS = 1000;

const slotExists = () =>
    new AppError("A slot already exists for this service, date and time", 409, undefined, "SLOT_EXISTS");
const slotNotFound = () => new AppError("Time slot not found", 404);
const requireFuture = (date: string, time: string) => {
    if (isPast(date, time)) {
        throw new AppError("The date and time must be in the future", 400, undefined, "SLOT_PAST");
    }
};
const isDuplicateKey = (error: unknown) => (error as { code?: number })?.code === 11000;

/**
 * Appointments made before time slots existed have no `slot`. When a slot is created for the
 * same service, date and time, they are linked to it so that they count against its capacity.
 */
const adoptExistingAppointments = async (slots: ITimeSlot[], session: ClientSession) => {
    const first = slots[0];
    if (!first) return;
    const waiting = await Appointment.find({
        service: first.service,
        preferred_date: { $in: [...new Set(slots.map((s) => s.date))] },
        slot: null,
        status: { $ne: AppointmentStatus.REJECTED },
    }).session(session);

    for (const slot of slots) {
        const ids = waiting
            .filter((a) => a.preferred_date === slot.date && a.preferred_time === slot.time)
            .map((a) => a._id);
        if (!ids.length) continue;
        await Appointment.updateMany({ _id: { $in: ids } }, { $set: { slot: slot._id } }, { session });
        await TimeSlot.updateOne({ _id: slot._id }, { $inc: { booked_count: ids.length } }, { session });
    }
};

//* GET /time-slots/availability?service=&date=   (logged-in users)
export const getAvailability = catchAsync(async (req, res) => {
    const service = String(req.query.service) as AppointmentService;
    const date = String(req.query.date);

    const [slots, blocks] = await Promise.all([
        TimeSlot.find({ service, date }).sort({ time: 1 }),
        BlockedTime.find({ date }),
    ]);

    const data = slots
        .filter((slot) => !isPast(slot.date, slot.time))
        .map((slot) => {
            const remaining = Math.max(slot.capacity - slot.booked_count, 0);
            const status = !slot.is_active || isBlocked(blocks, slot)
                ? "UNAVAILABLE"
                : remaining === 0 ? "FULL" : "AVAILABLE";
            return { _id: slot._id, time: slot.time, status, remaining: status === "AVAILABLE" ? remaining : 0 };
        });

    sendResponse(res, { message: "Availability fetched successfully", data: { date, slots: data }, statusCode: 200 });
});

//* GET /time-slots/dates?service=   (logged-in users) - the next days that still have a free seat
export const getAvailableDates = catchAsync(async (req, res) => {
    const service = String(req.query.service) as AppointmentService;
    const today = nepalNow().date;
    const [slots, blocks] = await Promise.all([
        TimeSlot.find({
            service,
            date: { $gte: today },
            is_active: true,
            $expr: { $lt: ["$booked_count", "$capacity"] },
        }).sort({ date: 1, time: 1 }),
        BlockedTime.find({ date: { $gte: today } }),
    ]);
    const dates = [
        ...new Set(
            slots.filter((s) => !isPast(s.date, s.time) && !isBlocked(blocks, s)).map((s) => s.date),
        ),
    ].slice(0, 14);

    sendResponse(res, { message: "Available dates fetched successfully", data: { today, dates }, statusCode: 200 });
});

//* GET /time-slots?service=&from=&to=   (staff)
export const listSlots = catchAsync(async (req, res) => {
    const from = req.query.from ? String(req.query.from) : nepalNow().date;
    const to = req.query.to ? String(req.query.to) : addDays(from, 30);
    const filter = {
        date: { $gte: from, $lte: to },
        ...(req.query.service ? { service: String(req.query.service) as AppointmentService } : {}),
    };
    const [slots, blocks] = await Promise.all([
        TimeSlot.find(filter).sort({ date: 1, time: 1, service: 1 }).limit(2000),
        BlockedTime.find({ date: { $gte: from, $lte: to } }),
    ]);
    const data = slots.map((slot) => ({
        ...slot.toObject(),
        remaining: Math.max(slot.capacity - slot.booked_count, 0),
        is_blocked: isBlocked(blocks, slot),
        is_past: isPast(slot.date, slot.time),
    }));
    sendResponse(res, { message: "Time slots fetched successfully", data, statusCode: 200 });
});

//* POST /time-slots   (staff)
export const createSlot = catchAsync(async (req, res) => {
    const { service, date, time, capacity } = req.body;
    requireFuture(date, time);
    let id: mongoose.Types.ObjectId | undefined;
    try {
        await mongoose.connection.transaction(async (session) => {
            const [slot] = await TimeSlot.create(
                [{ service, date, time, capacity, created_by: req.user._id }],
                { session },
            );
            id = slot!._id;
            await adoptExistingAppointments([slot!], session);
        });
    } catch (error) {
        if (isDuplicateKey(error)) throw slotExists();
        throw error;
    }
    sendResponse(res, { message: "Time slot created", data: await TimeSlot.findById(id), statusCode: 201 });
});

//* POST /time-slots/generate   (staff) - working hours + slot length + weekdays -> many slots
export const generateSlots = catchAsync(async (req, res) => {
    const { service, date_from, date_to, weekdays, start_time, end_time, duration_minutes, capacity } = req.body;

    if (date_to > addDays(date_from, MAX_GENERATE_DAYS - 1)) {
        throw new AppError(`Create at most ${MAX_GENERATE_DAYS} days of slots at a time`, 400);
    }

    const toMinutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
    const toTime = (m: number) =>
        `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    const times: string[] = [];
    for (let m = toMinutes(start_time); m + duration_minutes <= toMinutes(end_time); m += duration_minutes) {
        times.push(toTime(m));
    }

    const wanted: { date: string; time: string }[] = [];
    for (let date = date_from; date <= date_to; date = addDays(date, 1)) {
        if (!weekdays.includes(new Date(`${date}T00:00:00Z`).getUTCDay())) continue;
        for (const time of times) {
            if (!isPast(date, time)) wanted.push({ date, time });
        }
    }
    if (!wanted.length) throw new AppError("These settings do not produce any future time slot", 400);
    if (wanted.length > MAX_GENERATE_SLOTS) {
        throw new AppError(`That is ${wanted.length} slots. Create at most ${MAX_GENERATE_SLOTS} at a time`, 400);
    }

    let created = 0;
    try {
        await mongoose.connection.transaction(async (session) => {
            const existing = await TimeSlot.find({ service, date: { $gte: date_from, $lte: date_to } }).session(session);
            const taken = new Set(existing.map((s) => `${s.date} ${s.time}`));
            const fresh = wanted.filter((w) => !taken.has(`${w.date} ${w.time}`));
            created = fresh.length;
            if (!fresh.length) return;
            const slots = await TimeSlot.insertMany(
                fresh.map((w) => ({ ...w, service, capacity, created_by: req.user._id })),
                { session },
            );
            await adoptExistingAppointments(slots as unknown as ITimeSlot[], session);
        });
    } catch (error) {
        if (isDuplicateKey(error)) throw slotExists();
        throw error;
    }

    sendResponse(res, {
        message: "Time slots created",
        data: { created, skipped: wanted.length - created },
        statusCode: 201,
    });
});

//* PATCH /time-slots/:id   (staff)
export const updateSlot = catchAsync(async (req, res) => {
    const { date, time, capacity, is_active } = req.body;
    const id = String(req.params.id);
    try {
        await mongoose.connection.transaction(async (session) => {
            const slot = await TimeSlot.findById(id).session(session);
            if (!slot) throw slotNotFound();

            const newDate = date ?? slot.date;
            const newTime = time ?? slot.time;
            const moved = newDate !== slot.date || newTime !== slot.time;
            if (moved) {
                if (slot.booked_count > 0) {
                    throw new AppError(
                        "This slot has appointments. Reschedule them before changing its date or time.",
                        409,
                        undefined,
                        "SLOT_IN_USE",
                    );
                }
                requireFuture(newDate, newTime);
            }
            if (capacity !== undefined && capacity < slot.booked_count) {
                throw new AppError(
                    `Capacity cannot be lower than the ${slot.booked_count} appointments already booked`,
                    409,
                    undefined,
                    "CAPACITY_BELOW_BOOKED",
                );
            }
            slot.date = newDate;
            slot.time = newTime;
            if (capacity !== undefined) slot.capacity = capacity;
            if (is_active !== undefined) slot.is_active = is_active;
            await slot.save({ session });
            if (moved) await adoptExistingAppointments([slot], session);
        });
    } catch (error) {
        if (isDuplicateKey(error)) throw slotExists();
        throw error;
    }
    sendResponse(res, { message: "Time slot updated", data: await TimeSlot.findById(id), statusCode: 200 });
});

//* DELETE /time-slots/:id   (staff) - only a slot without active appointments
export const deleteSlot = catchAsync(async (req, res) => {
    const id = String(req.params.id);
    const result = await TimeSlot.deleteOne({ _id: id, booked_count: 0 });
    if (!result.deletedCount) {
        if (!(await TimeSlot.exists({ _id: id }))) throw slotNotFound();
        throw new AppError(
            "This slot has active appointments. Reschedule or reject them first, or disable the slot.",
            409,
            undefined,
            "SLOT_IN_USE",
        );
    }
    sendResponse(res, { message: "Time slot removed", data: null, statusCode: 200 });
});

//* GET /time-slots/:id/appointments   (staff)
export const listSlotAppointments = catchAsync(async (req, res) => {
    const data = await Appointment.find({ slot: String(req.params.id) })
        .populate("created_by", "full_name email")
        .sort({ createdAt: 1 });
    sendResponse(res, { message: "Appointments fetched successfully", data, statusCode: 200 });
});

//* GET /time-slots/blocks   (staff)
export const listBlocks = catchAsync(async (_req, res) => {
    const data = await BlockedTime.find({ date: { $gte: nepalNow().date } }).sort({ date: 1, start_time: 1 });
    sendResponse(res, { message: "Blocked times fetched successfully", data, statusCode: 200 });
});

//* POST /time-slots/blocks   (staff)
export const createBlock = catchAsync(async (req, res) => {
    const { service = null, date, start_time, end_time, reason } = req.body;
    if (date < nepalNow().date) throw new AppError("The date cannot be in the past", 400, undefined, "SLOT_PAST");

    let blockId: mongoose.Types.ObjectId | undefined;
    let affected = 0;
    await mongoose.connection.transaction(async (session) => {
        const [block] = await BlockedTime.create(
            [{ service, date, start_time, end_time, reason, created_by: req.user._id }],
            { session },
        );
        blockId = block!._id;
        const slots = await TimeSlot.find({ date, ...(service ? { service } : {}) }).session(session);
        const ids = slots.filter((s) => isBlocked([block!], s)).map((s) => s._id);
        // Touching the slots makes a booking that is running at the same moment retry and see the block.
        await TimeSlot.updateMany({ _id: { $in: ids } }, { $currentDate: { updatedAt: true } }, { session });
        affected = await Appointment.countDocuments({
            slot: { $in: ids },
            status: { $ne: AppointmentStatus.REJECTED },
        }).session(session);
    });

    sendResponse(res, {
        message: "Time blocked",
        data: { block: await BlockedTime.findById(blockId), affected_appointments: affected },
        statusCode: 201,
    });
});

//* DELETE /time-slots/blocks/:id   (staff)
export const deleteBlock = catchAsync(async (req, res) => {
    const removed = await BlockedTime.findByIdAndDelete(String(req.params.id));
    if (!removed) throw new AppError("Blocked time not found", 404);
    sendResponse(res, { message: "Block removed", data: null, statusCode: 200 });
});
