import { AppointmentService } from "../types/appointment.types";

// Service fees in NPR, read from environment variables so that the ward can change
// them without touching the code:
//   FEE_BIRTH_REGISTRATION, FEE_DEATH_REGISTRATION, FEE_MARRIAGE_REGISTRATION,
//   FEE_LAND_OWNERSHIP, FEE_WARD_RECOMMENDATION, FEE_OTHER
// A service with no fee (missing or 0) cannot be paid through eSewa.
export const getServiceFee = (service: AppointmentService): number => {
    const value = Number(process.env[`FEE_${service}`]);
    return Number.isFinite(value) && value > 0 ? Math.round(value * 100) / 100 : 0;
};

export const getAllServiceFees = (): Record<AppointmentService, number> => {
    const fees = {} as Record<AppointmentService, number>;
    for (const service of Object.values(AppointmentService)) {
        fees[service] = getServiceFee(service);
    }
    return fees;
};
