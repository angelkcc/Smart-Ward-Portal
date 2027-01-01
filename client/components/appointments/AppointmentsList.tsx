"use client";

import { RescheduleNotice } from "@/components/appointments/RescheduleNotice";
import { RequireAuth } from "@/components/layout/RequireAuth";
import { PaymentSection } from "@/components/payment/PaymentSection";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/ui/Feedback";
import { Card } from "@/components/ui/Layout";
import { useFetch } from "@/hooks/useFetch";
import {
  appointmentReference,
  formatAppointmentDate,
  formatAppointmentTime,
  serviceLabel,
} from "@/lib/appointment";
import { humanize } from "@/lib/format";
import { listAppointments } from "@/services/appointment.service";
import type { AppointmentStatus } from "@/types";

const STATUS_TONE = {
  PENDING: "amber",
  APPROVED: "green",
  REJECTED: "red",
  RESCHEDULED: "blue",
} as const satisfies Record<AppointmentStatus, "amber" | "green" | "red" | "blue">;

function List() {
  const { data, error, loading, reload } = useFetch(listAppointments);

  if (loading) return <LoadingBlock label="Loading your appointments…" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  const appointments = data ?? [];
  if (appointments.length === 0) {
    return (
      <EmptyState
        icon="clock"
        title="You have no appointments yet"
        description="Book an appointment to visit the ward office. You can pay the service fee online with eSewa or in cash at the office."
        action={<ButtonLink href="/appointments/new">Book an appointment</ButtonLink>}
      />
    );
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-slate-600">
        {appointments.length} appointment{appointments.length === 1 ? "" : "s"}
      </p>
      {appointments.map((appointment) => (
        <Card key={appointment._id} className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                {serviceLabel(appointment.service)}
              </h2>
              <p className="mt-1 text-sm font-semibold tracking-wide text-blue-900">
                {appointmentReference(appointment._id)}
              </p>
            </div>
            <Badge tone={STATUS_TONE[appointment.status]}>
              {humanize(appointment.status)}
            </Badge>
          </div>

          <dl className="grid gap-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="font-semibold uppercase tracking-wide text-slate-500">
                Applicant
              </dt>
              <dd className="mt-1 text-slate-900">{appointment.full_name}</dd>
            </div>
            <div>
              <dt className="font-semibold uppercase tracking-wide text-slate-500">
                Date
              </dt>
              <dd className="mt-1 text-slate-900">
                {formatAppointmentDate(appointment.preferred_date)}
              </dd>
            </div>
            <div>
              <dt className="font-semibold uppercase tracking-wide text-slate-500">
                Time
              </dt>
              <dd className="mt-1 text-slate-900">
                {formatAppointmentTime(appointment.preferred_time)}
              </dd>
            </div>
          </dl>

          <RescheduleNotice appointment={appointment} />

          <PaymentSection appointment={appointment} onChanged={reload} />

          {appointment.admin_note && (
            <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-950">
              <p className="font-semibold">Note from the ward office</p>
              <p className="mt-1">{appointment.admin_note}</p>
            </div>
          )}
        </Card>
      ))}
    </div>
  );
}

export function AppointmentsList() {
  return (
    <RequireAuth>
      <List />
    </RequireAuth>
  );
}
