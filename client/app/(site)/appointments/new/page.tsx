import type { Metadata } from "next";
import { AppointmentForm } from "@/app/(site)/services/AppointmentForm";
import { Container } from "@/components/ui/Layout";

export const metadata: Metadata = { title: "Book an appointment" };

export default function NewAppointmentPage() {
  return (
    <Container className="max-w-4xl py-10">
      <AppointmentForm />
    </Container>
  );
}
