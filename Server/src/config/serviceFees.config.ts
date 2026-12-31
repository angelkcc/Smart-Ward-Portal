import ServiceConfig from "../models/serviceConfig.model";
import { AppointmentService } from "../types/appointment.types";
import { isEsewaConfigured } from "../utils/esewa.utlis";

// ---------------------------------------------------------------------------------
// Where do the fees come from?
//   1. The database (collection "serviceconfigs"): edited by an Admin in
//      Admin dashboard -> Service fees. THIS IS THE MAIN SOURCE.
//   2. Fallback for services nobody has saved yet: the older FEE_<SERVICE> environment
//      variables (FEE_BIRTH_REGISTRATION, ...). They keep working so that an existing
//      deployment does not break.
//   3. Otherwise: no fee is set (cash at office, eSewa unavailable).
// ---------------------------------------------------------------------------------

export type EsewaUnavailableReason =
    | "FREE_SERVICE"            // the service is free
    | "DISABLED"                // eSewa is switched off for this service
    | "NO_ONLINE_FEE"           // eSewa is on, but there is no online fee greater than 0
    | "GATEWAY_NOT_CONFIGURED"; // ESEWA_* / CLIENT_URL are missing on the server

export interface IEffectiveServiceConfig {
    service: AppointmentService;
    is_free: boolean;
    cash_fee: number;
    online_fee: number;
    esewa_enabled: boolean;
    // true only when a citizen can really pay online for this service right now
    esewa_available: boolean;
    esewa_unavailable_reason: EsewaUnavailableReason | null;
    source: "database" | "environment" | "default";
    updated_at: string | null;
}

const round2 = (value: number): number => Math.round(value * 100) / 100;

// Legacy: fee from the FEE_<SERVICE> environment variable (0 when missing).
export const getServiceFee = (service: AppointmentService): number => {
    const value = Number(process.env[`FEE_${service}`]);
    return Number.isFinite(value) && value > 0 ? round2(value) : 0;
};

export const getAllServiceFees = (): Record<AppointmentService, number> => {
    const fees = {} as Record<AppointmentService, number>;
    for (const service of Object.values(AppointmentService)) {
        fees[service] = getServiceFee(service);
    }
    return fees;
};

export const esewaUnavailableMessage = (reason: EsewaUnavailableReason | null): string => {
    switch (reason) {
        case "FREE_SERVICE":
            return "This service is free, so no payment is needed.";
        case "DISABLED":
            return "Online payment is turned off for this service. Please pay in cash at the ward office.";
        case "NO_ONLINE_FEE":
            return "No online fee is set for this service. Please pay in cash at the ward office.";
        case "GATEWAY_NOT_CONFIGURED":
            return "Online payment is not available right now. Please pay in cash at the ward office.";
        default:
            return "Online payment is not available for this service.";
    }
};

interface IStoredConfig {
    is_free: boolean;
    cash_fee: number;
    online_fee: number;
    esewa_enabled: boolean;
    updatedAt?: Date;
}

const buildEffective = (
    service: AppointmentService,
    stored: IStoredConfig | null,
): IEffectiveServiceConfig => {
    let is_free = false;
    let cash_fee = 0;
    let online_fee = 0;
    let esewa_enabled = false;
    let source: IEffectiveServiceConfig["source"] = "default";
    let updated_at: string | null = null;

    if (stored) {
        is_free = stored.is_free;
        cash_fee = is_free ? 0 : round2(stored.cash_fee);
        online_fee = is_free ? 0 : round2(stored.online_fee);
        esewa_enabled = !is_free && stored.esewa_enabled;
        source = "database";
        updated_at = stored.updatedAt ? stored.updatedAt.toISOString() : null;
    } else {
        const legacy = getServiceFee(service);
        if (legacy > 0) {
            cash_fee = legacy;
            online_fee = legacy;
            esewa_enabled = true;
            source = "environment";
        }
    }

    let reason: EsewaUnavailableReason | null = null;
    if (is_free) reason = "FREE_SERVICE";
    else if (!esewa_enabled) reason = "DISABLED";
    else if (online_fee <= 0) reason = "NO_ONLINE_FEE";
    else if (!isEsewaConfigured()) reason = "GATEWAY_NOT_CONFIGURED";

    return {
        service,
        is_free,
        cash_fee,
        online_fee,
        esewa_enabled,
        esewa_available: reason === null,
        esewa_unavailable_reason: reason,
        source,
        updated_at,
    };
};

export const getServiceConfig = async (
    service: AppointmentService,
): Promise<IEffectiveServiceConfig> => {
    const stored = await ServiceConfig.findOne({ service }).lean<IStoredConfig>();
    return buildEffective(service, stored);
};

export const getAllServiceConfigs = async (): Promise<IEffectiveServiceConfig[]> => {
    const stored = await ServiceConfig.find().lean<(IStoredConfig & { service: AppointmentService })[]>();
    const byService = new Map(stored.map((item) => [item.service, item]));
    return Object.values(AppointmentService).map((service) =>
        buildEffective(service, byService.get(service) ?? null),
    );
};
