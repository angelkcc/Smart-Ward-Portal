"use client";

import { useEffect, useState } from "react";
import { Alert, LoadingBlock } from "@/components/ui/Feedback";
import { Button, ButtonLink } from "@/components/ui/Button";
import { TextArea } from "@/components/ui/Field";
import { Card } from "@/components/ui/Layout";
import { ConfirmDialog } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import { toApiError, type ApiError } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import {
  createComment,
  deleteComment,
  listComments,
  updateComment,
} from "@/services/comment.service";
import type { ProjectComment } from "@/types";

const MAX_LENGTH = 1000;
const PAGE_SIZE = 10;

/**
 * Comment section of one project.
 * - Anyone can read comments.
 * - Logged-in users can post (only while the project is ONGOING, `open`).
 * - The author can edit / delete their own comment.
 * - Admins and Super Admins can delete any comment (moderation).
 * The server checks every one of these rules again; the buttons below only decide what to SHOW.
 */
export function ProjectComments({
  projectId,
  open,
}: {
  projectId: string;
  open: boolean;
}) {
  const { t } = useI18n();
  const toast = useToast();
  const { user, isAdmin, loading: authLoading } = useAuth();

  const [comments, setComments] = useState<ProjectComment[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [draft, setDraft] = useState("");
  const [draftError, setDraftError] = useState<string | undefined>();
  const [posting, setPosting] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [editError, setEditError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);

  const [toDelete, setToDelete] = useState<ProjectComment | null>(null);
  const [deleting, setDeleting] = useState(false);

  // First page of comments.
  useEffect(() => {
    let cancelled = false;
    listComments(projectId, 1, PAGE_SIZE)
      .then((res) => {
        if (cancelled) return;
        setComments(res.comments);
        setTotal(res.total);
        setPage(res.page);
        setPages(res.pages);
        setError(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(toApiError(err));
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, reloadKey]);

  function retry() {
    setLoading(true);
    setError(null);
    setReloadKey((n) => n + 1);
  }

  async function loadMore() {
    setLoadingMore(true);
    try {
      const res = await listComments(projectId, page + 1, PAGE_SIZE);
      setComments((current) => {
        const known = new Set(current.map((c) => c._id));
        return [...current, ...res.comments.filter((c) => !known.has(c._id))];
      });
      setPage(res.page);
      setPages(res.pages);
      setTotal(res.total);
    } catch (err) {
      toast.error(toApiError(err).message);
    } finally {
      setLoadingMore(false);
    }
  }

  function validate(text: string): string | undefined {
    if (!text.trim()) return "Please write something before posting.";
    if (text.trim().length > MAX_LENGTH)
      return `Please keep your comment under ${MAX_LENGTH} characters.`;
    return undefined;
  }

  async function handlePost(event: React.FormEvent) {
    event.preventDefault();
    const problem = validate(draft);
    setDraftError(problem);
    if (problem) return;
    setPosting(true);
    try {
      const created = await createComment(projectId, draft.trim());
      setComments((current) => [created, ...current]);
      setTotal((n) => n + 1);
      setDraft("");
      toast.success(t("comments.posted"));
    } catch (err) {
      toast.error(toApiError(err).message);
    } finally {
      setPosting(false);
    }
  }

  function startEdit(comment: ProjectComment) {
    setEditingId(comment._id);
    setEditDraft(comment.content);
    setEditError(undefined);
  }

  async function handleSaveEdit(event: React.FormEvent) {
    event.preventDefault();
    if (!editingId) return;
    const problem = validate(editDraft);
    setEditError(problem);
    if (problem) return;
    setSaving(true);
    try {
      const updated = await updateComment(projectId, editingId, editDraft.trim());
      setComments((current) =>
        current.map((c) => (c._id === updated._id ? updated : c)),
      );
      setEditingId(null);
      toast.success(t("comments.updated"));
    } catch (err) {
      toast.error(toApiError(err).message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await deleteComment(projectId, toDelete._id);
      setComments((current) => current.filter((c) => c._id !== toDelete._id));
      setTotal((n) => Math.max(0, n - 1));
      toast.success(t("comments.deleted"));
    } catch (err) {
      toast.error(toApiError(err).message);
    } finally {
      setDeleting(false);
      setToDelete(null);
    }
  }

  const deletingOwn = toDelete?.author?._id === user?._id;

  return (
    <section aria-labelledby="comments-heading" className="mt-10 space-y-6">
      <div>
        <h2 id="comments-heading" className="text-2xl font-bold text-slate-900">
          {t("comments.title")}{" "}
          <span className="text-lg font-medium text-slate-500">
            ({total} {t("comments.count")})
          </span>
        </h2>
        <p className="mt-1 text-base text-slate-600">{t("comments.subtitle")}</p>
      </div>

      {/* Comment box */}
      {!open ? (
        <Alert tone="info">{t("comments.closed")}</Alert>
      ) : authLoading ? null : !user ? (
        <Card className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-base text-slate-700">{t("comments.loginPrompt")}</p>
          <ButtonLink href={`/login?next=${encodeURIComponent(`/projects/${projectId}`)}`}>
            {t("comments.login")}
          </ButtonLink>
        </Card>
      ) : (
        <Card>
          <form onSubmit={handlePost} noValidate className="space-y-3">
            <TextArea
              label={t("comments.label")}
              placeholder={t("comments.placeholder")}
              value={draft}
              maxLength={MAX_LENGTH}
              error={draftError}
              onChange={(e) => setDraft(e.target.value)}
              disabled={posting}
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm text-slate-500">
                {MAX_LENGTH - draft.length} {t("comments.charsLeft")}
              </span>
              <Button type="submit" loading={posting}>
                {posting ? t("comments.posting") : t("comments.submit")}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Comment list */}
      {loading ? (
        <LoadingBlock label={t("comments.loading")} />
      ) : error ? (
        <div className="space-y-3">
          <Alert tone="error">{t("comments.error")}</Alert>
          <Button variant="secondary" onClick={retry}>
            {t("comments.retry")}
          </Button>
        </div>
      ) : comments.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-base text-slate-600">
          {t("comments.empty")}
        </p>
      ) : (
        <ul className="space-y-4">
          {comments.map((comment) => {
            const isOwner = !!user && comment.author?._id === user._id;
            const canDelete = isOwner || isAdmin;
            const name = comment.author?.full_name ?? t("comments.unknownAuthor");
            return (
              <li key={comment._id}>
                <Card className="space-y-3 !p-5">
                  <div className="flex flex-wrap items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-base font-bold text-blue-900"
                    >
                      {name.charAt(0).toUpperCase()}
                    </span>
                    <div>
                      <p className="text-base font-semibold text-slate-900">
                        {name}
                        {isOwner && (
                          <span className="ml-2 text-sm font-normal text-teal-700">
                            ({t("comments.you")})
                          </span>
                        )}
                      </p>
                      <p className="text-sm text-slate-500">
                        {formatDateTime(comment.createdAt)}
                        {comment.is_edited && ` · ${t("comments.edited")}`}
                      </p>
                    </div>
                  </div>

                  {editingId === comment._id ? (
                    <form onSubmit={handleSaveEdit} noValidate className="space-y-3">
                      <TextArea
                        label={t("comments.label")}
                        value={editDraft}
                        maxLength={MAX_LENGTH}
                        error={editError}
                        onChange={(e) => setEditDraft(e.target.value)}
                        disabled={saving}
                      />
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="text-sm text-slate-500">
                          {MAX_LENGTH - editDraft.length} {t("comments.charsLeft")}
                        </span>
                        <div className="flex gap-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setEditingId(null)}
                            disabled={saving}
                          >
                            {t("comments.cancel")}
                          </Button>
                          <Button type="submit" size="sm" loading={saving}>
                            {saving ? t("comments.saving") : t("comments.save")}
                          </Button>
                        </div>
                      </div>
                    </form>
                  ) : (
                    // Plain text only: React escapes everything, so HTML typed by a user can never run.
                    <p className="whitespace-pre-line break-words text-base leading-7 text-slate-700">
                      {comment.content}
                    </p>
                  )}

                  {editingId !== comment._id && (isOwner || canDelete) && (
                    <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-3">
                      {isOwner && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => startEdit(comment)}
                        >
                          {t("comments.edit")}
                        </Button>
                      )}
                      {canDelete && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-700 hover:bg-red-50"
                          onClick={() => setToDelete(comment)}
                        >
                          {isOwner ? t("comments.delete") : t("comments.remove")}
                        </Button>
                      )}
                    </div>
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      {!loading && !error && page < pages && (
        <div className="flex justify-center">
          <Button variant="secondary" onClick={loadMore} loading={loadingMore}>
            {t("comments.loadMore")}
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title={t("comments.deleteTitle")}
        message={<p>{deletingOwn ? t("comments.deleteOwn") : t("comments.deleteMod")}</p>}
        confirmLabel={t("comments.deleteConfirm")}
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setToDelete(null)}
      />
    </section>
  );
}
