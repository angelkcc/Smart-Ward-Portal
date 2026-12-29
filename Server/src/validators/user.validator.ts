import { z } from "zod";
import { Role } from "../types/enum.types";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid ID");

// GET /users/manage?search=&role=&page=&limit=
export const manageUsersQueryValidatorSchema = z.object({
    body: z.object({}),
    query: z.object({
        search: z.string().trim().max(100, "Search text is too long").optional(),
        role: z.enum(Role).optional(),
        page: z.coerce.number().int().min(1).default(1),
        limit: z.coerce.number().int().min(1).max(50).default(10),
    }),
    params: z.object({}),
});

// PATCH /users/:id/role
// SUPER_ADMIN is deliberately NOT allowed here: nobody can be promoted to
// Super Admin through the API (that is only done once, by the setup script).
export const updateUserRoleValidatorSchema = z.object({
    body: z.object({
        role: z.enum([Role.ADMIN, Role.USER], {
            error: "Role must be ADMIN or CITIZEN",
        }),
    }),
    query: z.object({}),
    params: z.object({
        id: objectId,
    }),
});
