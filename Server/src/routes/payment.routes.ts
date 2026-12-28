import express from "express";

import {
    initiatePayment,
    verifyPayment,
    markCashPaymentPaid,
} from "../controllers/payment.controller";

import { authenticate } from "../middlewares/auth.middleware";
import { Role } from "../types/enum.types";
import { listPayments } from "../controllers/payment.controller";

const router = express.Router();

// Citizen: initiate payment
router.post(
    "/initiate",
    authenticate(),
    initiatePayment
);

// Citizen: verify eSewa payment
router.post(
    "/:id/verify",
    authenticate(),
    verifyPayment
);

// Admin: confirm cash payment
router.patch(
    "/:id/cash-paid",
    authenticate([Role.ADMIN]),
    markCashPaymentPaid
);

router.get("/", authenticate(), listPayments);

export default router;