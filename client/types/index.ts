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
export type PaymentStatus = "PAY_AT_OFFICE" | "PENDING" | "PAID";

export interface AppointmentInput {
  full_name: string;
  phone_number: string;
  service: AppointmentService;
  preferred_date: string;
  preferred_time: string;
  reason: string;
  /** CASH (pay at the ward office) or ESEWA (pay online). Defaults to CASH on the server. */
  payment_method?: PaymentMethod;
}

/** Fees (NPR) per service and whether eSewa is switched on. Comes from GET /appointments/payment-options. */
export interface PaymentOptions {
  esewa_enabled: boolean;
  fees: Record<AppointmentService, number>;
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
  created_by: string | {
    _id: string;
    full_name: string;
    email: string;
  };
  createdAt: string;
  updatedAt: string;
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
