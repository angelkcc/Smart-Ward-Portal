export enum PaymentMethod {
    CASH = "CASH",     // citizen pays in cash at the ward office
    ESEWA = "ESEWA",   // citizen pays online through eSewa
}

export enum PaymentStatus {
    PAY_AT_OFFICE = "PAY_AT_OFFICE", // CASH: still to be paid at the office, until an admin confirms it
    PENDING = "PENDING",             // ESEWA: waiting for the payment to complete
    PAID = "PAID",                   // confirmed: by eSewa (verified by the server) or by an admin (cash)
    NOT_REQUIRED = "NOT_REQUIRED",   // free service, nothing to pay
}
