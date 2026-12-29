import { apiFetch } from "@/lib/api";
import type { CommentsPage, ProjectComment } from "@/types";

/** GET /api/v1/projects/:projectId/comments - public, newest first */
export const listComments = (projectId: string, page = 1, limit = 10) =>
  apiFetch<CommentsPage>(
    `/projects/${projectId}/comments?page=${page}&limit=${limit}`,
  );

/** POST /api/v1/projects/:projectId/comments - logged-in users */
export const createComment = (projectId: string, content: string) =>
  apiFetch<ProjectComment>(`/projects/${projectId}/comments`, {
    method: "POST",
    body: { content },
  });

/** PATCH /api/v1/projects/:projectId/comments/:commentId - the author only */
export const updateComment = (
  projectId: string,
  commentId: string,
  content: string,
) =>
  apiFetch<ProjectComment>(`/projects/${projectId}/comments/${commentId}`, {
    method: "PATCH",
    body: { content },
  });

/** DELETE /api/v1/projects/:projectId/comments/:commentId - author, admin or super admin */
export const deleteComment = (projectId: string, commentId: string) =>
  apiFetch<null>(`/projects/${projectId}/comments/${commentId}`, {
    method: "DELETE",
  });
