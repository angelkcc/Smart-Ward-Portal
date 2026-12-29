export enum PaymentMethod {
    CASH = "CASH",     // citizen pays in cash at the ward office
    ESEWA = "ESEWA",   // citizen pays online through eSewa
}

export enum PaymentStatus {
    PAY_AT_OFFICE = "PAY_AT_OFFICE", // CASH: nothing to pay online
    PENDING = "PENDING",             // ESEWA: waiting for the payment to complete
    PAID = "PAID",                   // ESEWA: payment confirmed by eSewa
}
