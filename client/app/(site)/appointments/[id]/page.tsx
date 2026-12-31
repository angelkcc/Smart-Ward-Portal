import type { Metadata } from "next";
import { Suspense } from "react";
import { AppointmentConfirmation } from "@/components/appointments/AppointmentConfirmation";
import { LoadingBlock } from "@/components/ui/Feedback";
import { Container } from "@/components/ui/Layout";

export const metadata: Metadata = { title: "Appointment" };

export default function AppointmentDetailPage() {
  return (
    <Container className="max-w-3xl py-10">
      <Suspense fallback={<LoadingBlock label="Loading your appointment…" />}>
        <AppointmentConfirmation />
      </Suspense>
    </Container>
  );
}
