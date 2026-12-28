import crypto from "node:crypto";

const ESEWA_FORM_URL =
    "https://rc-epay.esewa.com.np/api/epay/main/v2/form";

const ESEWA_STATUS_URL =
    "https://rc.esewa.com.np/api/epay/transaction/status/";

function getCredentials() {
    const productCode = process.env.ESEWA_PRODUCT_CODE;
    const secretKey = process.env.ESEWA_SECRET_KEY;

    if (!productCode || !secretKey) {
        throw new Error("eSewa credentials are missing");
    }

    return { productCode, secretKey };
}

export function generateSignature(message: string): string {
    const { secretKey } = getCredentials();

    return crypto
        .createHmac("sha256", secretKey)
        .update(message)
        .digest("base64");
}

export function createEsewaPayment(
    amount: number,
    transactionUuid: string,
    successUrl: string,
    failureUrl: string
) {
    const { productCode } = getCredentials();

    const totalAmount = String(amount);

    const message =
        `total_amount=${totalAmount},` +
        `transaction_uuid=${transactionUuid},` +
        `product_code=${productCode}`;

    const signature = generateSignature(message);

    return {
        url: ESEWA_FORM_URL,

        fields: {
            amount: totalAmount,
            tax_amount: "0",
            total_amount: totalAmount,
            transaction_uuid: transactionUuid,
            product_code: productCode,
            product_service_charge: "0",
            product_delivery_charge: "0",
            success_url: successUrl,
            failure_url: failureUrl,
            signed_field_names:
                "total_amount,transaction_uuid,product_code",
            signature,
        },
    };
}

interface EsewaStatusResponse {
    product_code: string;
    transaction_uuid: string;
    total_amount: number | string;
    status: string;
    ref_id?: string | null;
}

export async function verifyEsewaPayment(
    transactionUuid: string,
    amount: number
): Promise<EsewaStatusResponse> {
    const { productCode } = getCredentials();

    const url = new URL(ESEWA_STATUS_URL);

    url.searchParams.set("product_code", productCode);
    url.searchParams.set("total_amount", String(amount));
    url.searchParams.set("transaction_uuid", transactionUuid);

    const response = await fetch(url.toString(), {
        method: "GET",
        signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
        throw new Error("Unable to verify eSewa payment");
    }

    const data = await response.json() as EsewaStatusResponse;

    if (
        data.product_code !== productCode ||
        data.transaction_uuid !== transactionUuid ||
        Number(data.total_amount) !== amount
    ) {
        throw new Error("eSewa transaction details do not match");
    }

    return data;
}