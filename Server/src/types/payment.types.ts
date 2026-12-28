export enum PaymentMethod {
    ESEWA = "ESEWA",
    COD = "COD",
}

export enum PaymentStatus {
    PENDING = "PENDING",
    PAID = "PAID",
    FAILED = "FAILED",
}

export const PAYMENT_AMOUNTS = {
    [PaymentMethod.ESEWA]: 10,
    [PaymentMethod.COD]: 15,
} as const;