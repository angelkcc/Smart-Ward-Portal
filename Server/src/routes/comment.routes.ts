import express from "express";
import { authenticate } from "../middlewares/auth.middleware";
import { validate } from "../middlewares/validator.middleware";
import { rateLimit } from "../middlewares/rateLimit.middleware";
import {
    createComment,
    deleteComment,
    getProjectComments,
    updateComment,
} from "../controllers/comment.controller";
import {
    createCommentValidatorSchema,
    deleteCommentValidatorSchema,
    getCommentsValidatorSchema,
    updateCommentValidatorSchema,
} from "../validators/comment.validator";

// mergeParams lets this router read :projectId from the parent route (/projects/:projectId/comments)
const router = express.Router({ mergeParams: true });

// at most 10 new comments or edits per minute per user
const writeLimiter = rateLimit({
    windowMs: 60_000,
    max: 10,
    message: "You are commenting too quickly. Please wait a minute.",
});

// LIST COMMENTS - PUBLIC
router.get("/", validate(getCommentsValidatorSchema), getProjectComments);
// ADD COMMENT - LOGGED-IN USERS
router.post("/", authenticate(), writeLimiter, validate(createCommentValidatorSchema), createComment);
// EDIT OWN COMMENT
router.patch("/:commentId", authenticate(), writeLimiter, validate(updateCommentValidatorSchema), updateComment);
// DELETE COMMENT - OWNER, ADMIN or SUPER_ADMIN
router.delete("/:commentId", authenticate(), validate(deleteCommentValidatorSchema), deleteComment);

export default router;
