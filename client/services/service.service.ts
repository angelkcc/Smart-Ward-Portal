import { apiFetch } from "@/lib/api";
import type {
  AppointmentService,
  ServiceConfig,
  ServiceConfigInput,
  ServicesResponse,
} from "@/types";

/** GET /api/v1/services - fees and payment settings of every service (public) */
export const listServices = () => apiFetch<ServicesResponse>("/services");

/** PUT /api/v1/services/:service - admin or super admin */
export const updateService = (
  service: AppointmentService,
  input: ServiceConfigInput,
) =>
  apiFetch<ServiceConfig>(`/services/${service}`, {
    method: "PUT",
    body: input,
  });
