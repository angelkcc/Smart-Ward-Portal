import type { Metadata } from "next";
import { Suspense } from "react";
import { ProjectDetail } from "@/components/projects/ProjectDetail";
import { LoadingBlock } from "@/components/ui/Feedback";
import { Container } from "@/components/ui/Layout";

export const metadata: Metadata = { title: "Project" };

export default function ProjectDetailPage() {
  return (
    <Container className="max-w-3xl py-10">
      <Suspense fallback={<LoadingBlock label="Loading project…" />}>
        <ProjectDetail />
      </Suspense>
    </Container>
  );
}
