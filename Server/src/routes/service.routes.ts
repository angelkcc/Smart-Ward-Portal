import express from "express";
import { listServices, updateService } from "../controllers/service.controller";
import { authenticate } from "../middlewares/auth.middleware";
import { validate } from "../middlewares/validator.middleware";
import { Role } from "../types/enum.types";
import { updateServiceValidatorSchema } from "../validators/service.validator";

const router = express.Router();

// Fees and payment settings of all services - public
router.get("/", listServices);
// Change the fees of one service - admin or super admin
router.put("/:service", authenticate([Role.ADMIN]), validate(updateServiceValidatorSchema), updateService);

export default router;
