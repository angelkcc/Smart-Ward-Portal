import type { Language } from "@/context/I18nContext";
import type { TranslationKey } from "@/i18n/dictionary";
import { toApiError } from "@/lib/api";
import type { AppointmentService } from "@/types";

export const APPOINTMENT_SERVICES: AppointmentService[] = [
  "BIRTH_REGISTRATION",
  "DEATH_REGISTRATION",
  "MARRIAGE_REGISTRATION",
  "LAND_OWNERSHIP",
  "WARD_RECOMMENDATION",
  "OTHER",
];

/** Today's date ("YYYY-MM-DD") in Nepal, whatever the time zone of the visitor's device. */
export const nepalToday = (): string =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kathmandu",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

export const addDays = (date: string, days: number): string => {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
};

// Many browsers have no Nepali date data and silently fall back to English, so the
// Nepali names are listed here. Dates stay in the Gregorian (AD) calendar.
const NE_WEEKDAYS = ["आइतबार", "सोमबार", "मंगलबार", "बुधबार", "बिहीबार", "शुक्रबार", "शनिबार"];
const NE_MONTHS = [
  "जनवरी", "फेब्रुअरी", "मार्च", "अप्रिल", "मे", "जुन",
  "जुलाई", "अगस्ट", "सेप्टेम्बर", "अक्टोबर", "नोभेम्बर", "डिसेम्बर",
];
const neDigits = (value: string | number) => String(value).replace(/\d/g, (d) => "०१२३४५६७८९"[Number(d)]!);

/** "2027-01-15" -> "Fri, 15 January 2027" */
export const formatSlotDate = (date: string, language: Language, short = false): string => {
  const value = new Date(`${date}T00:00:00Z`);
  if (language === "ne") {
    const day = `${NE_MONTHS[value.getUTCMonth()]} ${neDigits(value.getUTCDate())}`;
    const weekday = NE_WEEKDAYS[value.getUTCDay()];
    return short ? `${weekday}, ${day}` : `${weekday}, ${day}, ${neDigits(value.getUTCFullYear())}`;
  }
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: short ? "short" : "long",
    year: short ? undefined : "numeric",
    timeZone: "UTC",
  }).format(value);
};

/** "14:30" -> "2:30 PM" */
export const formatSlotTime = (time: string, language: Language): string => {
  const [hours, minutes] = time.split(":").map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return time;
  const clock = `${hours! % 12 || 12}:${String(minutes).padStart(2, "0")}`;
  if (language === "ne") {
    const part = hours! < 12 ? "बिहान" : hours! < 16 ? "दिउँसो" : hours! < 20 ? "साँझ" : "राति";
    return `${part} ${neDigits(clock)}`;
  }
  return `${clock} ${hours! < 12 ? "AM" : "PM"}`;
};

/** The server's error in the chosen language when it has a known code, otherwise its own words. */
export const errorText = (error: unknown, t: (key: TranslationKey) => string): string => {
  const apiError = toApiError(error);
  const translated = apiError.code ? t(`err.${apiError.code}` as TranslationKey) : undefined;
  return translated ?? apiError.message;
};
