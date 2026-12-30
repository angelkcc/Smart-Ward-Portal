import type { Metadata } from "next";
import { AppointmentForm } from "@/app/(site)/services/AppointmentForm";
import { Container, PageHeader } from "@/components/ui/Layout";

export const metadata: Metadata = { title: "Book an appointment" };

export default function NewAppointmentPage() {
  return (
    <Container className="max-w-3xl py-10">
      <PageHeader
        eyebrow="Online ward service"
        title="Book an appointment"
        description="Request a visit to Ward No. 9, Bholdhoka, Lalitpur. Tell us what you need, choose a convenient time and decide how you would like to pay the service fee."
      />
      <AppointmentForm />
    </Container>
  );
}
