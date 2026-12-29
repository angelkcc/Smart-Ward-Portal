import { apiFetch } from "@/lib/api";
import type { ManagedUser, ManagedUsersPage, Role, User } from "@/types";

/** GET /api/v1/users/profile - the signed-in user (401 when not signed in) */
export const getProfile = () => apiFetch<User>("/users/profile");

/** GET /api/v1/users - admin only */
export const listUsers = () => apiFetch<User[]>("/users");

/** GET /api/v1/users/manage - super admin only (search, role filter, paging) */
export const listManagedUsers = (params: {
  search?: string;
  role?: Role | "";
  page?: number;
  limit?: number;
}) => {
  const query = new URLSearchParams();
  if (params.search) query.set("search", params.search);
  if (params.role) query.set("role", params.role);
  if (params.page) query.set("page", String(params.page));
  if (params.limit) query.set("limit", String(params.limit));
  const qs = query.toString();
  return apiFetch<ManagedUsersPage>(`/users/manage${qs ? `?${qs}` : ""}`);
};

/** PATCH /api/v1/users/:id/role - super admin only (ADMIN or CITIZEN) */
export const updateUserRole = (id: string, role: "ADMIN" | "CITIZEN") =>
  apiFetch<ManagedUser>(`/users/${id}/role`, {
    method: "PATCH",
    body: { role },
  });
