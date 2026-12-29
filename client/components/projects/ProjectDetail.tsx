"use client";

import { useParams } from "next/navigation";
import { useCallback } from "react";
import { ProjectComments } from "@/components/projects/ProjectComments";
import { ButtonLink } from "@/components/ui/Button";
import { ErrorState, LoadingBlock } from "@/components/ui/Feedback";
import { Card } from "@/components/ui/Layout";
import { useI18n } from "@/context/I18nContext";
import { useFetch } from "@/hooks/useFetch";
import { ApiError } from "@/lib/api";
import { formatDate, humanize } from "@/lib/format";
import { getProject } from "@/services/project.service";

function ProjectBody({ id }: { id: string }) {
  const { t } = useI18n();
  const fetchProject = useCallback(() => getProject(id), [id]);
  const { data: project, error, loading, reload } = useFetch(fetchProject);

  if (loading) return <LoadingBlock label="Loading project…" />;
  if (error) {
    return error.status === 404 || error.status === 400 ? (
      <ErrorState
        error={new ApiError("This project could not be found. It may have been removed.", 404)}
      />
    ) : (
      <ErrorState error={error} onRetry={reload} />
    );
  }
  if (!project) return null;

  return (
    <>
      <Card className="overflow-hidden !p-0">
        {project.image_url && (
          <img
            src={project.image_url}
            alt={project.title}
            className="h-64 w-full object-cover sm:h-80"
          />
        )}
        <div className="space-y-5 p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-900">
              {project.category}
            </span>
            <span className="text-sm font-semibold text-slate-600">
              {humanize(project.status)}
            </span>
          </div>
          <h1 className="text-3xl font-bold text-slate-900 sm:text-4xl">
            {project.title}
          </h1>
          <p className="whitespace-pre-line text-base leading-7 text-slate-700">
            {project.description}
          </p>
          <dl className="grid gap-3 text-sm text-slate-600 sm:grid-cols-2">
            <div>
              <dt className="font-medium text-slate-800">Location</dt>
              <dd>{project.location}</dd>
            </div>
            {project.budget !== undefined && (
              <div>
                <dt className="font-medium text-slate-800">Budget</dt>
                <dd>NPR {project.budget.toLocaleString("en-IN")}</dd>
              </div>
            )}
            {project.start_date && (
              <div>
                <dt className="font-medium text-slate-800">Start date</dt>
                <dd>{formatDate(project.start_date)}</dd>
              </div>
            )}
            {project.expected_completion_date && (
              <div>
                <dt className="font-medium text-slate-800">Expected completion</dt>
                <dd>{formatDate(project.expected_completion_date)}</dd>
              </div>
            )}
          </dl>
          <div>
            <div className="mb-2 flex justify-between text-sm">
              <span className="font-medium text-slate-700">Progress</span>
              <span className="font-semibold text-blue-900">{project.progress}%</span>
            </div>
            <div
              className="h-2 overflow-hidden rounded-full bg-slate-100"
              role="progressbar"
              aria-valuenow={project.progress}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-blue-900"
                style={{ width: `${project.progress}%` }}
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Comments are open for ONGOING projects (the server enforces the same rule). */}
      <ProjectComments projectId={project._id} open={project.status === "ONGOING"} />

      <div className="mt-10">
        <ButtonLink href="/projects" variant="secondary">
          ← {t("projects.back")}
        </ButtonLink>
      </div>
    </>
  );
}

export function ProjectDetail() {
  const params = useParams<{ id: string }>();
  return <ProjectBody id={params.id} />;
}
