import express from "express";
import {
    createBlock,
    createSlot,
    deleteBlock,
    deleteSlot,
    generateSlots,
    getAvailability,
    getAvailableDates,
    listBlocks,
    listSlotAppointments,
    listSlots,
    updateSlot,
} from "../controllers/timeSlot.controller";
import { authenticate } from "../middlewares/auth.middleware";
import { validate } from "../middlewares/validator.middleware";
import { Role } from "../types/enum.types";
import {
    availabilityValidator,
    availableDatesValidator,
    createBlockValidator,
    createSlotValidator,
    generateSlotsValidator,
    listSlotsValidator,
    slotIdValidator,
    updateSlotValidator,
} from "../validators/timeSlot.validator";

const router = express.Router();
const staff = authenticate([Role.ADMIN]); // ADMIN and SUPER_ADMIN

// Citizens
router.get("/availability", authenticate(), validate(availabilityValidator), getAvailability);
router.get("/dates", authenticate(), validate(availableDatesValidator), getAvailableDates);

// Schedule management (staff only)
router.get("/blocks", staff, listBlocks);
router.post("/blocks", staff, validate(createBlockValidator), createBlock);
router.delete("/blocks/:id", staff, validate(slotIdValidator), deleteBlock);

router.get("/", staff, validate(listSlotsValidator), listSlots);
router.post("/", staff, validate(createSlotValidator), createSlot);
router.post("/generate", staff, validate(generateSlotsValidator), generateSlots);
router.get("/:id/appointments", staff, validate(slotIdValidator), listSlotAppointments);
router.patch("/:id", staff, validate(updateSlotValidator), updateSlot);
router.delete("/:id", staff, validate(slotIdValidator), deleteSlot);

export default router;
