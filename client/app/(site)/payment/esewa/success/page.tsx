import type { Metadata } from "next";
import { Suspense } from "react";
import { EsewaSuccess } from "@/components/payment/EsewaResult";
import { LoadingBlock } from "@/components/ui/Feedback";
import { Container } from "@/components/ui/Layout";

export const metadata: Metadata = { title: "Payment result" };

export default function EsewaSuccessPage() {
  return (
    <Container className="py-12">
      <Suspense fallback={<LoadingBlock label="Loading…" />}>
        <EsewaSuccess />
      </Suspense>
    </Container>
  );
}
