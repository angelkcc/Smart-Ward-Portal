"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/ui/Feedback";
import { FilterSelect, SearchInput } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { Card, PageHeader } from "@/components/ui/Layout";
import { ConfirmDialog } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";
import type { TranslationKey } from "@/i18n/dictionary";
import { toApiError, type ApiError } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { listManagedUsers, updateUserRole } from "@/services/user.service";
import type { ManagedUser, ManagedUsersPage, Role } from "@/types";

const PAGE_SIZE = 10;
const ROLE_TONE = { CITIZEN: "slate", ADMIN: "blue", SUPER_ADMIN: "indigo" } as const;

/** What the Super Admin has asked for, waiting for the confirmation dialog. */
interface PendingChange {
  user: ManagedUser;
  to: "ADMIN" | "CITIZEN";
}

interface Result {
  key: string;
  data?: ManagedUsersPage;
  error?: ApiError;
}

export function UsersAdmin() {
  const { t } = useI18n();
  const toast = useToast();
  const { user: me } = useAuth();

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [role, setRole] = useState<Role | "">("");
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [pending, setPending] = useState<PendingChange | null>(null);
  const [saving, setSaving] = useState(false);

  // Wait until the person stops typing before searching (saves server requests).
  useEffect(() => {
    const id = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(id);
  }, [searchInput]);

  // One key describes "which list am I looking at". When it changes we fetch again.
  const key = `${search}|${role}|${page}|${reloadKey}`;
  useEffect(() => {
    let cancelled = false;
    listManagedUsers({ search, role, page, limit: PAGE_SIZE })
      .then((data) => {
        if (!cancelled) setResult({ key, data });
      })
      .catch((error: unknown) => {
        if (!cancelled) setResult({ key, error: toApiError(error) });
      });
    return () => {
      cancelled = true;
    };
  }, [key, search, role, page]);

  const loading = result?.key !== key;
  const error = !loading ? result?.error : undefined;
  const data = result?.data; // keep showing the previous list while the next one loads

  async function confirmChange() {
    if (!pending) return;
    setSaving(true);
    try {
      await updateUserRole(pending.user._id, pending.to);
      toast.success(
        pending.to === "ADMIN" ? t("users.promoted") : t("users.demoted"),
      );
      setReloadKey((n) => n + 1);
    } catch (err) {
      toast.error(toApiError(err).message);
    } finally {
      setSaving(false);
      setPending(null);
    }
  }

  const roleLabel = (r: Role) => t(`users.role.${r}` as TranslationKey);

  let body;
  if (!result) body = <LoadingBlock label={t("users.loading")} />;
  else if (error)
    body = <ErrorState error={error} onRetry={() => setReloadKey((n) => n + 1)} />;
  else if (!data || data.users.length === 0)
    body = <EmptyState icon="users" title={t("users.empty")} />;
  else
    body = (
      <Card className="overflow-hidden !p-0">
        <div className="overflow-x-auto" aria-busy={loading || undefined}>
          <table className="w-full min-w-[40rem] text-left text-base">
            <thead className="bg-slate-50 text-sm font-semibold text-slate-700">
              <tr>
                <th scope="col" className="px-4 py-3">{t("users.colName")}</th>
                <th scope="col" className="px-4 py-3">{t("users.colEmail")}</th>
                <th scope="col" className="px-4 py-3">{t("users.colRole")}</th>
                <th scope="col" className="px-4 py-3">{t("users.colRegistered")}</th>
                <th scope="col" className="px-4 py-3">{t("users.colActions")}</th>
              </tr>
            </thead>
            <tbody
              className={
                "divide-y divide-slate-200 " + (loading ? "opacity-60" : "")
              }
            >
              {data.users.map((u) => {
                const isMe = u._id === me?._id;
                return (
                  <tr key={u._id}>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {u.full_name}
                    </td>
                    <td className="px-4 py-3 text-slate-700 break-all">{u.email}</td>
                    <td className="px-4 py-3">
                      <Badge tone={ROLE_TONE[u.role]}>{roleLabel(u.role)}</Badge>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatDate(u.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      {u.role === "SUPER_ADMIN" || isMe ? (
                        <span className="text-sm text-slate-500">
                          {isMe ? t("users.you") + " · " : ""}
                          {t("users.protected")}
                        </span>
                      ) : u.role === "CITIZEN" ? (
                        <Button
                          size="sm"
                          onClick={() => setPending({ user: u, to: "ADMIN" })}
                        >
                          <Icon name="shield" className="h-4 w-4" />
                          {t("users.promote")}
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setPending({ user: u, to: "CITIZEN" })}
                        >
                          {t("users.demote")}
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-sm text-slate-600">
          <span>
            {data.total} {t("users.total")}
          </span>
          <div className="flex items-center gap-3">
            <Button
              size="sm"
              variant="secondary"
              disabled={data.page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              {t("users.prev")}
            </Button>
            <span>
              {t("users.page")} {data.page} / {data.pages}
            </span>
            <Button
              size="sm"
              variant="secondary"
              disabled={data.page >= data.pages || loading}
              onClick={() => setPage((p) => p + 1)}
            >
              {t("users.next")}
            </Button>
          </div>
        </div>
      </Card>
    );

  return (
    <div className="space-y-6">
      <PageHeader title={t("users.title")} description={t("users.subtitle")} />

      <div className="grid gap-4 sm:grid-cols-[1fr_14rem]">
        <SearchInput
          label={t("users.searchLabel")}
          placeholder={t("users.searchPlaceholder")}
          value={searchInput}
          maxLength={100}
          onChange={(e) => setSearchInput(e.target.value)}
        />
        <FilterSelect
          label={t("users.roleFilter")}
          value={role}
          onChange={(e) => {
            setRole(e.target.value as Role | "");
            setPage(1);
          }}
        >
          <option value="">{t("users.allRoles")}</option>
          <option value="CITIZEN">{roleLabel("CITIZEN")}</option>
          <option value="ADMIN">{roleLabel("ADMIN")}</option>
          <option value="SUPER_ADMIN">{roleLabel("SUPER_ADMIN")}</option>
        </FilterSelect>
      </div>

      {body}

      <ConfirmDialog
        open={pending !== null}
        title={
          pending?.to === "ADMIN" ? t("users.promoteTitle") : t("users.demoteTitle")
        }
        message={
          <div className="space-y-2">
            <p className="font-semibold text-slate-900">
              {pending?.user.full_name}{" "}
              <span className="font-normal text-slate-600">
                ({pending?.user.email})
              </span>
            </p>
            <p>
              {pending?.to === "ADMIN"
                ? t("users.promoteBody")
                : t("users.demoteBody")}
            </p>
          </div>
        }
        confirmLabel={
          pending?.to === "ADMIN"
            ? t("users.promoteConfirm")
            : t("users.demoteConfirm")
        }
        busy={saving}
        onConfirm={confirmChange}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}
