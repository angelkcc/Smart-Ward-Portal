// All appointment dates and times are Nepal wall-clock values ("YYYY-MM-DD", "HH:mm").
// The server (for example on Render) usually runs in UTC, so "today" and "now" must be
// worked out for Asia/Kathmandu explicitly.
const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kathmandu",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
});

export const nepalNow = (now: Date = new Date()): { date: string; time: string } => {
    const parts = Object.fromEntries(formatter.formatToParts(now).map((p) => [p.type, p.value]));
    return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
};

// A slot that starts now or earlier can no longer be booked.
export const isPast = (date: string, time: string): boolean => {
    const now = nepalNow();
    return date < now.date || (date === now.date && time <= now.time);
};

export const isValidDate = (value: string): boolean => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

export const isValidTime = (value: string): boolean => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

export const addDays = (date: string, days: number): string => {
    const value = new Date(`${date}T00:00:00Z`);
    value.setUTCDate(value.getUTCDate() + days);
    return value.toISOString().slice(0, 10);
};
