import ServiceConfig from "../models/serviceConfig.model";
import { getAllServiceConfigs, getServiceConfig } from "../config/serviceFees.config";
import { AppointmentService } from "../types/appointment.types";
import { catchAsync } from "../utils/catchAsync.utlis";
import { isEsewaConfigured } from "../utils/esewa.utlis";
import sendResponse from "../utils/SendResponse.utlis";

//* GET /services  (public)
// Fees and payment settings of every service. Contains no secrets, so citizens can read it
// (the booking form and the Services page use it); the admin page uses the same list.
export const listServices = catchAsync(async (_req, res) => {
    sendResponse(res, {
        message: "Services fetched successfully",
        data: {
            services: await getAllServiceConfigs(),
            esewa_gateway_configured: isEsewaConfigured(),
        },
        statusCode: 200,
    });
});

//* PUT /services/:service  (admin or super admin)
// Saves the fees and payment settings of one service.
export const updateService = catchAsync(async (req, res) => {
    const service = String(req.params.service) as AppointmentService;
    const { is_free, cash_fee, online_fee, esewa_enabled } = req.body as {
        is_free: boolean;
        cash_fee: number;
        online_fee: number;
        esewa_enabled: boolean;
    };

    // A free service never has a fee and never uses eSewa.
    await ServiceConfig.updateOne(
        { service },
        {
            $set: {
                is_free,
                cash_fee: is_free ? 0 : cash_fee,
                online_fee: is_free ? 0 : online_fee,
                esewa_enabled: is_free ? false : esewa_enabled,
                updated_by: req.user._id,
            },
        },
        { upsert: true, runValidators: true },
    );

    sendResponse(res, {
        message: "Service updated successfully",
        data: await getServiceConfig(service),
        statusCode: 200,
    });
});
