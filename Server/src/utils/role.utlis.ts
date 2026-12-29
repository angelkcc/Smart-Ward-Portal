import { Role } from "../types/enum.types";

// Higher number = more power. SUPER_ADMIN > ADMIN > CITIZEN.
const ROLE_RANK: Record<Role, number> = {
    [Role.USER]: 1,
    [Role.ADMIN]: 2,
    [Role.SUPER_ADMIN]: 3,
};

// A user may use a route when their role is equal to (or higher than) ANY of the
// roles the route lists. So `authenticate([Role.ADMIN])` allows ADMIN and
// SUPER_ADMIN, while `authenticate([Role.SUPER_ADMIN])` allows SUPER_ADMIN only.
export const hasRequiredRole = (userRole: Role, allowedRoles: Role[]): boolean => {
    const rank = ROLE_RANK[userRole];
    if (!rank) return false;
    return allowedRoles.some((allowed) => rank >= ROLE_RANK[allowed]);
};

// "Staff" = anybody who can manage ward data (ADMIN and SUPER_ADMIN).
export const isStaff = (role: Role): boolean => hasRequiredRole(role, [Role.ADMIN]);
