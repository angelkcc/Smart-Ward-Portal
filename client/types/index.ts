/**
 * Types that mirror the real backend (Server/src/models and Server/src/types).
 * Enum values are copied exactly from the backend enums.
 */

export const ROLES = ["CITIZEN", "ADMIN", "SUPER_ADMIN"] as const;
export type Role = (typeof ROLES)[number];

export const COMPLAINT_CATEGORIES = [
  "ROADS",
  "WATER_SUPPLY",
  "SANITATION",
  "DRAINAGE",
  "STREETLIGHTS",
  "ELECTRICITY",
  "OTHER",
] as const;
export type ComplaintCategory = (typeof COMPLAINT_CATEGORIES)[number];

export const COMPLAINT_STATUSES = [
  "PENDING",
  "ASSIGNED",
  "IN_PROGRESS",
  "RESOLVED",
  "REJECTED",
] as const;
export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

export const DEPARTMENT_CATEGORIES = [
  "ROADS",
  "WATER_SUPPLY",
  "SANITATION",
  "DRAINAGE",
  "ELECTRICITY",
  "ADMINISTRATION",
  "OTHER",
] as const;
export type DepartmentCategory = (typeof DEPARTMENT_CATEGORIES)[number];

export const NOTICE_CATEGORIES = [
  "GENERAL",
  "HEALTH",
  "EDUCATION",
  "EVENT",
  "EMERGENCY",
  "ROAD",
  "WATER",
] as const;
export type NoticeCategory = (typeof NOTICE_CATEGORIES)[number];

/** Every successful backend response is wrapped like this (SendResponse util). */
export interface ApiEnvelope<T> {
  message: string;
  data: T;
  success?: boolean;
  status?: string;
}

export interface User {
  _id: string;
  full_name: string;
  email: string;
  role: Role;
  phone_number?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

/** Shape of a user after the backend runs `.populate("created_by", "full_name email")`. */
export interface UserRef {
  _id: string;
  full_name: string;
  email: string;
}

export interface Notice {
  _id: string;
  title: string;
  description: string;
  category: NoticeCategory;
  published: boolean;
  created_by: UserRef | string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Department {
  _id: string;
  name: string;
  description: string;
  category: DepartmentCategory;
  contact_email?: string | null;
  contact_phone?: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Complaint {
  _id: string;
  title: string;
  description: string;
  category: ComplaintCategory;
  location: string;
  image?: string | null;
  status: ComplaintStatus;
  created_by: UserRef | string | null;
  assigned_to: UserRef | string | null;
  department: Department | string | null;
  createdAt: string;
  updatedAt: string;
}

/* ---------- Request bodies (exact field names the backend reads) ---------- */

export interface RegisterInput {
  full_name: string;
  email: string;
  password: string;
  phone_number: string;
}

export interface LoginResult {
  user: User;
  access_token: string;
}

export interface CreateComplaintInput {
  title: string;
  description: string;
  category: ComplaintCategory;
  location: string;
  image?: string;
}

export interface NoticeInput {
  title: string;
  description: string;
  category: NoticeCategory;
  published: boolean;
}

export interface DepartmentInput {
  name: string;
  description: string;
  category: DepartmentCategory;
  contact_email?: string;
  contact_phone?: string;
  /** Only the update endpoint reads this field. */
  active?: boolean;
}
/* ---------- PROJECT TYPES ---------- */

export const PROJECT_STATUSES = [
  "PLANNED",
  "ONGOING",
  "COMPLETED",
  "ON_HOLD",
] as const;

export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export interface Project {
  _id: string;
  title: string;
  description: string;
  category: string;
  location: string;
  budget?: number;
  status: ProjectStatus;
  progress: number;
  start_date?: string;
  expected_completion_date?: string;
  image_url?: string;
  published: boolean;
  created_by: UserRef | string | null;
  createdAt: string;
  updatedAt: string;
}

/* ---------- PROJECT REQUEST BODY ---------- */

export interface ProjectInput {
  title: string;
  description: string;
  category: string;
  location: string;
  budget?: number;
  status?: ProjectStatus;
  progress?: number;
  start_date?: string;
  expected_completion_date?: string;
  image_url?: string;
  published?: boolean;
}

export type AppointmentStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "RESCHEDULED";

export type AppointmentService =
  | "BIRTH_REGISTRATION"
  | "DEATH_REGISTRATION"
  | "MARRIAGE_REGISTRATION"
  | "LAND_OWNERSHIP"
  | "WARD_RECOMMENDATION"
  | "OTHER";

export type PaymentMethod = "CASH" | "ESEWA";
export type PaymentStatus =
  | "PAY_AT_OFFICE" // cash: still to be paid at the office until an admin confirms it
  | "PENDING" // eSewa: waiting for the online payment
  | "PAID" // confirmed (eSewa verified by the server, or cash confirmed by an admin)
  | "NOT_REQUIRED"; // free service

export interface AppointmentInput {
  full_name: string;
  phone_number: string;
  service: AppointmentService;
  /** The chosen time slot; the server takes the date and time from it */
  slot_id: string;
  reason: string;
  /** CASH (pay at the ward office) or ESEWA (pay online). Defaults to CASH on the server. */
  payment_method?: PaymentMethod;
}

/** Fees (NPR) per service and whether eSewa is switched on. Comes from GET /appointments/payment-options. */
export interface PaymentOptions {
  esewa_enabled: boolean;
  fees: Record<AppointmentService, number>;
}

/** Why eSewa cannot be used for a service (sent by the server). */
export type EsewaUnavailableReason =
  | "FREE_SERVICE"
  | "DISABLED"
  | "NO_ONLINE_FEE"
  | "GATEWAY_NOT_CONFIGURED";

/** Fees and payment settings of one service. Comes from GET /api/v1/services. */
export interface ServiceConfig {
  service: AppointmentService;
  is_free: boolean;
  /** Fee (NPR) when paying cash at the ward office */
  cash_fee: number;
  /** Fee (NPR) when paying online with eSewa */
  online_fee: number;
  /** The admin's switch for eSewa on this service */
  esewa_enabled: boolean;
  /** True only when a citizen can really pay online for this service right now */
  esewa_available: boolean;
  esewa_unavailable_reason: EsewaUnavailableReason | null;
  /** "database" = saved by an admin; "environment"/"default" = not saved yet */
  source: "database" | "environment" | "default";
  updated_at: string | null;
}

export interface ServicesResponse {
  services: ServiceConfig[];
  /** False when the ESEWA_* settings (or CLIENT_URL) are missing on the server */
  esewa_gateway_configured: boolean;
}

/** What an admin can change for a service. */
export interface ServiceConfigInput {
  is_free: boolean;
  cash_fee: number;
  online_fee: number;
  esewa_enabled: boolean;
}

/** The signed form fields the browser must POST to eSewa. */
export interface EsewaFormPayload {
  action_url: string;
  fields: Record<string, string>;
}

export interface Appointment {
  _id: string;
  full_name: string;
  phone_number: string;
  service: AppointmentService;
  preferred_date: string;
  preferred_time: string;
  reason: string;
  status: AppointmentStatus;
  admin_note?: string;
  payment_method?: PaymentMethod;
  payment_status?: PaymentStatus;
  /** Service fee in NPR */
  payment_amount?: number;
  esewa_transaction_code?: string;
  paid_at?: string;
  /** Missing on appointments made before time slots existed */
  slot?: string;
  previous_date?: string;
  previous_time?: string;
  reschedule_reason?: string;
  rescheduled_at?: string;
  payment_confirmed_by?: string;
  created_by: string | {
    _id: string;
    full_name: string;
    email: string;
  };
  createdAt: string;
  updatedAt: string;
}



/* ---------- APPOINTMENT SCHEDULE ---------- */

export type SlotStatus = "AVAILABLE" | "FULL" | "UNAVAILABLE";

export interface SlotAvailability {
  _id: string;
  time: string;
  status: SlotStatus;
  remaining: number;
}

export interface TimeSlot {
  _id: string;
  service: AppointmentService;
  date: string;
  time: string;
  capacity: number;
  booked_count: number;
  is_active: boolean;
  remaining: number;
  is_blocked: boolean;
  is_past: boolean;
}

export interface BlockedTime {
  _id: string;
  service: AppointmentService | null;
  date: string;
  start_time?: string;
  end_time?: string;
  reason?: string;
}

export interface BlockedTimeInput {
  service: AppointmentService | null;
  date: string;
  start_time?: string;
  end_time?: string;
  reason?: string;
}

export interface GenerateSlotsInput {
  service: AppointmentService;
  date_from: string;
  date_to: string;
  weekdays: number[];
  start_time: string;
  end_time: string;
  duration_minutes: number;
  capacity: number;
}

/* ---------- USER MANAGEMENT (SUPER ADMIN) ---------- */

/** A row of the user-management table. The backend never sends passwords or phone numbers here. */
export interface ManagedUser {
  _id: string;
  full_name: string;
  email: string;
  role: Role;
  createdAt?: string;
}

export interface ManagedUsersPage {
  users: ManagedUser[];
  total: number;
  page: number;
  pages: number;
}

/* ---------- PROJECT COMMENTS ---------- */

export interface CommentAuthor {
  _id: string;
  full_name: string;
}

export interface ProjectComment {
  _id: string;
  project: string;
  author: CommentAuthor | null;
  content: string;
  is_edited: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CommentsPage {
  comments: ProjectComment[];
  total: number;
  page: number;
  pages: number;
}
