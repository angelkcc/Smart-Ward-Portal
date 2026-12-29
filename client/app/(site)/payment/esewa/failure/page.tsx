import type { Metadata } from "next";
import { EsewaFailure } from "@/components/payment/EsewaResult";
import { Container } from "@/components/ui/Layout";

export const metadata: Metadata = { title: "Payment not completed" };

export default function EsewaFailurePage() {
  return (
    <Container className="py-12">
      <EsewaFailure />
    </Container>
  );
}
