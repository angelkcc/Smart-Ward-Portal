import crypto from "crypto";
import ENV_CONFIG from "../config/env.config";
import AppError from "./appError.utlis";

// eSewa ePay v2 helpers. Same flow as the reference project (a signed form POST to eSewa,
// then a redirect back with a base64 "data" value), but signing and checking happen on
// the SERVER so the secret key never reaches the browser.

export const isEsewaConfigured = (): boolean =>
    Boolean(ENV_CONFIG.ESEWA_PRODUCT_CODE && ENV_CONFIG.ESEWA_SECRET_KEY && ENV_CONFIG.CLIENT_URL);

// "100" for whole numbers, "100.50" otherwise. The SAME string is signed and sent.
export const formatAmount = (amount: number): string =>
    Number.isInteger(amount) ? String(amount) : amount.toFixed(2);

// HMAC-SHA256 of "name=value,name=value" for the listed fields, encoded as base64.
export const sign = (values: Record<string, string>, fieldNames: string[]): string => {
    const message = fieldNames.map((name) => `${name}=${values[name]}`).join(",");
    return crypto.createHmac("sha256", ENV_CONFIG.ESEWA_SECRET_KEY).update(message).digest("base64");
};

export interface IEsewaFormPayload {
    action_url: string;
    fields: Record<string, string>;
}

// The hidden form fields the browser must POST to eSewa.
export const buildPaymentForm = (transactionUuid: string, amount: number): IEsewaFormPayload => {
    const total = formatAmount(amount);
    const signedFieldNames = ["total_amount", "transaction_uuid", "product_code"];
    const fields: Record<string, string> = {
        amount: total,
        tax_amount: "0",
        total_amount: total,
        transaction_uuid: transactionUuid,
        product_code: ENV_CONFIG.ESEWA_PRODUCT_CODE,
        product_service_charge: "0",
        product_delivery_charge: "0",
        success_url: `${ENV_CONFIG.CLIENT_URL}/payment/esewa/success`,
        failure_url: `${ENV_CONFIG.CLIENT_URL}/payment/esewa/failure`,
        signed_field_names: signedFieldNames.join(","),
    };
    fields.signature = sign(fields, signedFieldNames);
    return { action_url: ENV_CONFIG.ESEWA_FORM_URL, fields };
};

export interface IEsewaResponse {
    transaction_code?: string;
    status?: string;
    total_amount?: string | number;
    transaction_uuid?: string;
    product_code?: string;
    signed_field_names?: string;
    signature?: string;
}

// Decode the base64 "data" that eSewa puts in the success redirect and check its signature.
export const decodeAndVerifyResponse = (data: string): IEsewaResponse => {
    let payload: IEsewaResponse;
    try {
        payload = JSON.parse(Buffer.from(data, "base64").toString("utf8"));
    } catch {
        throw new AppError("Invalid payment response", 400);
    }
    if (!payload || typeof payload !== "object" || !payload.signature || !payload.signed_field_names) {
        throw new AppError("Invalid payment response", 400);
    }

    const fieldNames = String(payload.signed_field_names).split(",");
    const values: Record<string, string> = {};
    for (const name of fieldNames) {
        const value = (payload as Record<string, unknown>)[name];
        if (value === undefined || value === null) {
            throw new AppError("Invalid payment response", 400);
        }
        values[name] = String(value);
    }

    const expected = Buffer.from(sign(values, fieldNames));
    const received = Buffer.from(String(payload.signature));
    if (expected.length !== received.length || !crypto.timingSafeEqual(expected, received)) {
        throw new AppError("Payment signature could not be verified", 400);
    }
    return payload;
};

export interface IEsewaStatus {
    status?: string;
    ref_id?: string | null;
    total_amount?: string | number;
    transaction_uuid?: string;
    product_code?: string;
}

// Ask eSewa directly (server to server) what happened to a payment. This is the check
// we trust, because it does not depend on anything the browser sent.
export const fetchTransactionStatus = async (transactionUuid: string, amount: number): Promise<IEsewaStatus> => {
    const url = new URL(ENV_CONFIG.ESEWA_STATUS_URL);
    url.searchParams.set("product_code", ENV_CONFIG.ESEWA_PRODUCT_CODE);
    url.searchParams.set("total_amount", formatAmount(amount));
    url.searchParams.set("transaction_uuid", transactionUuid);

    let response: Response;
    try {
        response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    } catch {
        throw new AppError("Could not reach eSewa to confirm the payment. Please try again in a moment.", 502);
    }
    if (!response.ok) {
        throw new AppError("eSewa could not confirm the payment right now. Please try again later.", 502);
    }
    return (await response.json()) as IEsewaStatus;
};
