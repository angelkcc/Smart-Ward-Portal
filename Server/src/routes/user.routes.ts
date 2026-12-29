import express from "express";
import { authenticate } from "../middlewares/auth.middleware";
import { getAllUsers, getById, getManagedUsers, getProfile, updateUserRole } from "../controllers/user.controller";
import { Role } from "../types/enum.types";
import { validate } from "../middlewares/validator.middleware";
import { rateLimit } from "../middlewares/rateLimit.middleware";
import { manageUsersQueryValidatorSchema, updateUserRoleValidatorSchema } from "../validators/user.validator";
const router= express.Router();

//limit role changes to 30 per minute per Super Admin
const roleChangeLimiter= rateLimit({ windowMs: 60_000, max: 30, message: "Too many role changes. Please wait a minute." });

//get all users- admin only
router.get("/", authenticate([Role.ADMIN]),getAllUsers);
//get user profile- user only
router.get("/profile", authenticate(),getProfile);
//list users for role management- super admin only
//(declared before "/:id" so that "manage" is not treated as an id)
router.get("/manage", authenticate([Role.SUPER_ADMIN]), validate(manageUsersQueryValidatorSchema), getManagedUsers);
//change a user's role- super admin only
router.patch("/:id/role", authenticate([Role.SUPER_ADMIN]), roleChangeLimiter, validate(updateUserRoleValidatorSchema), updateUserRole);
//get user by id- admin only
router.get("/:id", authenticate([Role.ADMIN]),getById);
export default router;
