import "dotenv/config";

const ENV_CONFIG ={
    NODE_ENV:process.env.NODE_ENV ?? "development",
    PORT: Number(process.env.PORT) || 8000,
    DB_URI: process.env.DB_URI!!,
    ORIGINS: process.env.ORIGINS!!,

    //JWT
    JWT_SECRET: process.env.JWT_SECRET !!,
    JWT_EXPIRES_IN:process.env.JWT_EXPIRES_IN ?? "7d",

    //COOKIE
    COOKIE_EXPIRES_IN: Number(process.env.COOKIE_EXPIRES_IN) ?? "7d",

    //CLOUDINARY
    CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME!!,
    CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY!!,
    CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET!!,
    //ESEWA (ePay v2). The secret key is kept on the server only.
    ESEWA_PRODUCT_CODE: process.env.ESEWA_PRODUCT_CODE ?? "",
    ESEWA_SECRET_KEY: process.env.ESEWA_SECRET_KEY ?? "",
    ESEWA_FORM_URL: process.env.ESEWA_FORM_URL ?? "https://rc-epay.esewa.com.np/api/epay/main/v2/form",
    ESEWA_STATUS_URL: process.env.ESEWA_STATUS_URL ?? "https://rc.esewa.com.np/api/epay/transaction/status/",
    //Address of the website (eSewa sends the citizen back here after paying)
    CLIENT_URL: (process.env.CLIENT_URL ?? (process.env.ORIGINS ?? "").split(",")[0] ?? "").trim().replace(/\/+$/, ""),
}

export default ENV_CONFIG;