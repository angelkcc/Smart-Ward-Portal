// ONE-TIME SETUP SCRIPT: makes an existing registered user the first Super Admin.
//
// Why a script and not an API endpoint? An endpoint that creates Super Admins could be
// attacked from the internet. This script can only be run by someone who already holds
// the database connection string (DB_URI), which means the project owner.
//
// Usage (after the person has registered normally on the website):
//   npm run create-super-admin -- owner@example.com        (compiled, after npm run build)
//   npm run create-super-admin:dev -- owner@example.com    (TypeScript, local development)
//
// The script refuses to run if a Super Admin already exists.
import mongoose from "mongoose";
import ENV_CONFIG from "../config/env.config";
import User from "../models/user.model";
import { Role } from "../types/enum.types";

const run = async (): Promise<number> => {
    const email = (process.argv[2] ?? process.env.SUPER_ADMIN_EMAIL ?? "").trim().toLowerCase();
    if (!email) {
        console.error("Please give the e-mail of a registered user.");
        console.error("Example: npm run create-super-admin -- owner@example.com");
        return 1;
    }
    if (!ENV_CONFIG.DB_URI) {
        console.error("DB_URI is not set. Add it to Server/.env first.");
        return 1;
    }

    await mongoose.connect(ENV_CONFIG.DB_URI);
    try {
        const existing = await User.findOne({ role: Role.SUPER_ADMIN }).select("email");
        if (existing) {
            console.error(`A Super Admin already exists (${existing.email}). Nothing was changed.`);
            return 1;
        }

        const user = await User.findOne({ email });
        if (!user) {
            console.error(`No registered user found with the e-mail ${email}. Register on the website first.`);
            return 1;
        }

        user.role = Role.SUPER_ADMIN;
        await user.save({ validateModifiedOnly: true });
        console.log(`Done. ${user.email} is now the Super Admin.`);
        return 0;
    } finally {
        await mongoose.disconnect();
    }
};

run()
    .then((code) => process.exit(code))
    .catch((error) => {
        console.error("Script failed:", error);
        process.exit(1);
    });
