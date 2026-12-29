import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid ID");

// Trim first, then check length, so a comment made only of spaces is rejected.
const content = z
    .string("Comment is required")
    .trim()
    .min(1, "Comment cannot be empty")
    .max(1000, "Comment cannot be longer than 1000 characters");

// GET /projects/:projectId/comments
export const getCommentsValidatorSchema = z.object({
    body: z.object({}),
    query: z.object({
        page: z.coerce.number().int().min(1).default(1),
        limit: z.coerce.number().int().min(1).max(50).default(10),
    }),
    params: z.object({ projectId: objectId }),
});

// POST /projects/:projectId/comments
// Note: there is no "author" field on purpose. The author always comes from the login cookie.
export const createCommentValidatorSchema = z.object({
    body: z.object({ content }),
    query: z.object({}),
    params: z.object({ projectId: objectId }),
});

// PATCH /projects/:projectId/comments/:commentId
export const updateCommentValidatorSchema = z.object({
    body: z.object({ content }),
    query: z.object({}),
    params: z.object({ projectId: objectId, commentId: objectId }),
});

// DELETE /projects/:projectId/comments/:commentId
export const deleteCommentValidatorSchema = z.object({
    body: z.object({}),
    query: z.object({}),
    params: z.object({ projectId: objectId, commentId: objectId }),
});
