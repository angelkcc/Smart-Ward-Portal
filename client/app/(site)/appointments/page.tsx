import type { Metadata } from "next";
import { AppointmentsList } from "@/components/appointments/AppointmentsList";
import { ButtonLink } from "@/components/ui/Button";
import { Container, PageHeader } from "@/components/ui/Layout";

export const metadata: Metadata = { title: "My appointments" };

export default function AppointmentsPage() {
  return (
    <Container className="max-w-3xl py-10">
      <PageHeader
        eyebrow="Citizen portal"
        title="My appointments"
        description="Follow your appointment requests, see their status and complete any payment."
        actions={<ButtonLink href="/appointments/new">Book an appointment</ButtonLink>}
      />
      <AppointmentsList />
    </Container>
  );
}
