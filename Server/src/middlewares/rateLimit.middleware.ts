import { NextFunction, Request, Response } from "express";
import AppError from "../utils/appError.utlis";

interface IRateLimitOptions {
    windowMs: number;   // length of the time window in milliseconds
    max: number;        // maximum requests allowed per window
    message?: string;
}

// A tiny in-memory rate limiter (no extra dependency).
// Requests are counted per logged-in user (or per IP address for visitors).
// NOTE: the counters live in the memory of ONE server process. That is fine for a
// single Render instance. If you ever run several instances, use a shared store.
export const rateLimit = ({ windowMs, max, message }: IRateLimitOptions) => {
    const hits = new Map<string, { count: number; resetAt: number }>();

    // Remove old entries once a minute so the Map does not grow forever.
    const cleaner = setInterval(() => {
        const now = Date.now();
        for (const [key, value] of hits) {
            if (value.resetAt <= now) hits.delete(key);
        }
    }, 60_000);
    cleaner.unref(); // do not keep the process alive just for this timer

    return (req: Request, res: Response, next: NextFunction) => {
        const key = req.user?._id?.toString() ?? req.ip ?? "unknown";
        const now = Date.now();
        const entry = hits.get(key);

        if (!entry || entry.resetAt <= now) {
            hits.set(key, { count: 1, resetAt: now + windowMs });
            next();
            return;
        }

        entry.count += 1;
        if (entry.count > max) {
            res.setHeader("Retry-After", Math.ceil((entry.resetAt - now) / 1000).toString());
            next(new AppError(message ?? "Too many requests. Please try again later.", 429));
            return;
        }
        next();
    };
};
