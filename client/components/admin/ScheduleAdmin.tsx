"use client";

import { useCallback, useState, type FormEvent, type ReactNode } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Alert, ErrorState, LoadingBlock } from "@/components/ui/Feedback";
import { CheckboxField, FilterSelect, SelectField, TextField } from "@/components/ui/Field";
import { Card, PageHeader } from "@/components/ui/Layout";
import { ConfirmDialog, Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { useI18n } from "@/context/I18nContext";
import { useFetch } from "@/hooks/useFetch";
import { appointmentReference } from "@/lib/appointment";
import { humanize } from "@/lib/format";
import {
  addDays,
  APPOINTMENT_SERVICES,
  errorText,
  formatSlotDate,
  formatSlotTime,
  nepalToday,
} from "@/lib/schedule";
import {
  createBlockedTime,
  createTimeSlot,
  deleteBlockedTime,
  deleteTimeSlot,
  generateTimeSlots,
  listBlockedTimes,
  listSlotAppointments,
  listTimeSlots,
  updateTimeSlot,
} from "@/services/schedule.service";
import type { AppointmentService, TimeSlot } from "@/types";

type Dialog = { type: "add" } | { type: "generate" } | { type: "block" } | { type: "edit"; slot: TimeSlot };

/** Shared shell of the dialog forms: error message, Cancel and Save, loading state. */
function DialogForm({
  submitLabel,
  onSubmit,
  onCancel,
  children,
}: {
  submitLabel: string;
  onSubmit: () => Promise<void>;
  onCancel: () => void;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      await onSubmit();
    } catch (err) {
      setError(errorText(err, t));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {children}
      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="secondary" onClick={onCancel} disabled={saving}>
          {t("sched.cancel")}
        </Button>
        <Button type="submit" loading={saving}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

function ServiceSelect({
  value,
  onChange,
  all = false,
}: {
  value: string;
  onChange: (value: AppointmentService | "") => void;
  all?: boolean;
}) {
  const { t } = useI18n();
  return (
    <SelectField
      label={t("sched.service")}
      required={!all}
      value={value}
      onChange={(e) => onChange(e.target.value as AppointmentService | "")}
    >
      {all && <option value="">{t("sched.allServices")}</option>}
      {APPOINTMENT_SERVICES.map((service) => (
        <option key={service} value={service}>
          {t(`svc.${service}`)}
        </option>
      ))}
    </SelectField>
  );
}

interface FormProps {
  service: AppointmentService;
  onDone: () => void;
  onCancel: () => void;
}

function SlotForm({ slot, service: initial, onDone, onCancel }: FormProps & { slot?: TimeSlot }) {
  const { t } = useI18n();
  const toast = useToast();
  const [service, setService] = useState<AppointmentService | "">(slot?.service ?? initial);
  const [date, setDate] = useState(slot?.date ?? "");
  const [time, setTime] = useState(slot?.time ?? "");
  const [capacity, setCapacity] = useState(String(slot?.capacity ?? 3));
  // The date and time of a slot that has bookings are changed by rescheduling those appointments.
  const locked = Boolean(slot && slot.booked_count > 0);

  async function save() {
    if (slot) {
      await updateTimeSlot(slot._id, {
        capacity: Number(capacity),
        ...(locked ? {} : { date, time }),
      });
    } else {
      await createTimeSlot({ service: service as AppointmentService, date, time, capacity: Number(capacity) });
    }
    toast.success(t("sched.saved"));
    onDone();
  }

  return (
    <DialogForm submitLabel={t("sched.save")} onSubmit={save} onCancel={onCancel}>
      {!slot && <ServiceSelect value={service} onChange={setService} />}
      <TextField label={t("sched.date")} type="date" required disabled={locked} min={nepalToday()} value={date} onChange={(e) => setDate(e.target.value)} />
      <TextField label={t("sched.time")} type="time" required disabled={locked} value={time} onChange={(e) => setTime(e.target.value)} />
      <TextField label={t("sched.capacity")} type="number" required min={Math.max(1, slot?.booked_count ?? 1)} max={500} value={capacity} onChange={(e) => setCapacity(e.target.value)} />
    </DialogForm>
  );
}

function GenerateForm({ service: initial, onDone, onCancel }: FormProps) {
  const { t } = useI18n();
  const toast = useToast();
  const [service, setService] = useState<AppointmentService | "">(initial);
  const [from, setFrom] = useState(nepalToday());
  const [to, setTo] = useState(addDays(nepalToday(), 27));
  const [weekdays, setWeekdays] = useState([0, 1, 2, 3, 4, 5]);
  const [start, setStart] = useState("10:00");
  const [end, setEnd] = useState("16:00");
  const [duration, setDuration] = useState("30");
  const [capacity, setCapacity] = useState("3");

  async function save() {
    const result = await generateTimeSlots({
      service: service as AppointmentService,
      date_from: from,
      date_to: to,
      weekdays,
      start_time: start,
      end_time: end,
      duration_minutes: Number(duration),
      capacity: Number(capacity),
    });
    toast.success(
      t("sched.generated").replace("{n}", String(result.created)).replace("{m}", String(result.skipped)),
    );
    onDone();
  }

  return (
    <DialogForm submitLabel={t("sched.create")} onSubmit={save} onCancel={onCancel}>
      <ServiceSelect value={service} onChange={setService} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label={t("sched.dateFrom")} type="date" required min={nepalToday()} value={from} onChange={(e) => setFrom(e.target.value)} />
        <TextField label={t("sched.dateTo")} type="date" required min={from} value={to} onChange={(e) => setTo(e.target.value)} />
      </div>
      <fieldset>
        <legend className="mb-2 text-base font-medium text-slate-800">{t("sched.weekdays")}</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {([0, 1, 2, 3, 4, 5, 6] as const).map((day) => (
            <CheckboxField
              key={day}
              label={t(`sched.day${day}`)}
              checked={weekdays.includes(day)}
              onChange={(e) =>
                setWeekdays((list) => (e.target.checked ? [...list, day] : list.filter((d) => d !== day)))
              }
            />
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label={t("sched.start")} type="time" required value={start} onChange={(e) => setStart(e.target.value)} />
        <TextField label={t("sched.end")} type="time" required value={end} onChange={(e) => setEnd(e.target.value)} />
        <TextField label={t("sched.duration")} type="number" required min={5} max={480} value={duration} onChange={(e) => setDuration(e.target.value)} />
        <TextField label={t("sched.capacity")} type="number" required min={1} max={500} value={capacity} onChange={(e) => setCapacity(e.target.value)} />
      </div>
      <p className="text-sm text-slate-600">{t("sched.generateHelp")}</p>
    </DialogForm>
  );
}

function BlockForm({ onDone, onCancel }: Omit<FormProps, "service">) {
  const { t } = useI18n();
  const toast = useToast();
  const [service, setService] = useState<AppointmentService | "">("");
  const [date, setDate] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [reason, setReason] = useState("");

  async function save() {
    const result = await createBlockedTime({
      service: service || null,
      date,
      start_time: start || undefined,
      end_time: end || undefined,
      reason: reason.trim() || undefined,
    });
    if (result.affected_appointments > 0) {
      toast.error(t("sched.affected").replace("{n}", String(result.affected_appointments)));
    } else {
      toast.success(t("sched.saved"));
    }
    onDone();
  }

  return (
    <DialogForm submitLabel={t("sched.save")} onSubmit={save} onCancel={onCancel}>
      <p className="text-sm text-slate-600">{t("sched.blockHelp")}</p>
      <ServiceSelect value={service} onChange={setService} all />
      <TextField label={t("sched.date")} type="date" required min={nepalToday()} value={date} onChange={(e) => setDate(e.target.value)} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label={t("sched.startTime")} type="time" value={start} onChange={(e) => setStart(e.target.value)} />
        <TextField label={t("sched.endTime")} type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
      </div>
      <TextField label={t("sched.reason")} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} />
    </DialogForm>
  );
}

function SlotAppointments({ id }: { id: string }) {
  const { t } = useI18n();
  const fetcher = useCallback(() => listSlotAppointments(id), [id]);
  const { data, error, loading, reload } = useFetch(fetcher);

  if (loading) return <LoadingBlock label={t("sched.loading")} />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data?.length) return <p className="text-sm text-slate-600">{t("sched.noAppointments")}</p>;

  return (
    <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-slate-50 text-sm">
      {data.map((item) => (
        <li key={item._id} className="flex flex-wrap justify-between gap-2 px-4 py-2">
          <span className="font-semibold text-slate-900">
            {item.full_name} · {item.phone_number}
          </span>
          <span className="text-slate-600">
            {appointmentReference(item._id)} · {humanize(item.status)}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function ScheduleAdmin() {
  const { t, language } = useI18n();
  const toast = useToast();

  const [service, setService] = useState<AppointmentService | "">("");
  const [from, setFrom] = useState(nepalToday);
  const [to, setTo] = useState(() => addDays(nepalToday(), 30));
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [removing, setRemoving] = useState<TimeSlot | null>(null);
  const [expanded, setExpanded] = useState("");
  const [busyId, setBusyId] = useState("");

  const fetchSchedule = useCallback(async () => {
    const [slots, blocks] = await Promise.all([listTimeSlots({ service, from, to }), listBlockedTimes()]);
    return { slots, blocks };
  }, [service, from, to]);
  const { data, error, loading, reload } = useFetch(fetchSchedule);

  const slots = data?.slots ?? [];
  const dates = [...new Set(slots.map((slot) => slot.date))];
  const formService: AppointmentService = service || "BIRTH_REGISTRATION";
  const close = () => setDialog(null);
  const done = () => {
    setDialog(null);
    reload();
  };

  async function run(id: string, action: () => Promise<unknown>, message: string) {
    setBusyId(id);
    try {
      await action();
      toast.success(message);
    } catch (err) {
      toast.error(errorText(err, t));
    } finally {
      setBusyId("");
      setRemoving(null);
      reload();
    }
  }

  return (
    <>
      <PageHeader
        title={t("sched.title")}
        description={t("sched.subtitle")}
        actions={
          <>
            <Button onClick={() => setDialog({ type: "add" })}>{t("sched.add")}</Button>
            <Button variant="accent" onClick={() => setDialog({ type: "generate" })}>
              {t("sched.generate")}
            </Button>
            <Button variant="secondary" onClick={() => setDialog({ type: "block" })}>
              {t("sched.block")}
            </Button>
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <FilterSelect label={t("sched.service")} value={service} onChange={(e) => setService(e.target.value as AppointmentService | "")}>
          <option value="">{t("sched.allServices")}</option>
          {APPOINTMENT_SERVICES.map((item) => (
            <option key={item} value={item}>
              {t(`svc.${item}`)}
            </option>
          ))}
        </FilterSelect>
        <TextField label={t("sched.from")} type="date" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} />
        <TextField label={t("sched.to")} type="date" min={from} value={to} onChange={(e) => e.target.value && setTo(e.target.value)} />
      </div>

      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && !data ? (
        <LoadingBlock label={t("sched.loading")} />
      ) : (
        <div className="space-y-6">
          {slots.length === 0 && <Alert tone="info">{t("sched.empty")}</Alert>}

          {dates.map((date) => (
            <Card key={date} className="space-y-1">
              <h2 className="mb-2 text-lg font-bold text-slate-900">{formatSlotDate(date, language)}</h2>
              <ul className="divide-y divide-slate-100">
                {slots
                  .filter((slot) => slot.date === date)
                  .map((slot) => (
                    <li key={slot._id} className="py-3">
                      <div className="flex flex-col gap-3 2xl:flex-row 2xl:items-center 2xl:justify-between">
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                          <span className="w-24 text-lg font-bold text-blue-900">{formatSlotTime(slot.time, language)}</span>
                          <span className="min-w-44 font-medium text-slate-900">{t(`svc.${slot.service}`)}</span>
                          <span className="text-sm text-slate-600">
                            {t("sched.capacityShort")} {slot.capacity} · {t("sched.booked")} {slot.booked_count} · {t("sched.remaining")}{" "}
                            {slot.remaining}
                          </span>
                          {slot.is_past ? (
                            <Badge>{t("sched.past")}</Badge>
                          ) : !slot.is_active ? (
                            <Badge tone="red">{t("sched.disabled")}</Badge>
                          ) : slot.is_blocked ? (
                            <Badge tone="orange">{t("sched.blocked")}</Badge>
                          ) : slot.remaining === 0 ? (
                            <Badge tone="amber">{t("sched.full")}</Badge>
                          ) : (
                            <Badge tone="green">{t("sched.active")}</Badge>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button size="sm" variant="ghost" aria-expanded={expanded === slot._id} onClick={() => setExpanded(expanded === slot._id ? "" : slot._id)}>
                            {t("sched.appointments")}
                          </Button>
                          {!slot.is_past && (
                            <>
                              <Button size="sm" variant="secondary" onClick={() => setDialog({ type: "edit", slot })}>
                                {t("sched.edit")}
                              </Button>
                              <Button
                                size="sm"
                                variant="secondary"
                                loading={busyId === slot._id}
                                onClick={() => run(slot._id, () => updateTimeSlot(slot._id, { is_active: !slot.is_active }), t("sched.saved"))}
                              >
                                {slot.is_active ? t("sched.disable") : t("sched.enable")}
                              </Button>
                            </>
                          )}
                          <Button size="sm" variant="danger" disabled={slot.booked_count > 0} title={slot.booked_count > 0 ? t("err.SLOT_IN_USE") : undefined} onClick={() => setRemoving(slot)}>
                            {t("sched.remove")}
                          </Button>
                        </div>
                      </div>
                      {expanded === slot._id && (
                        <div className="mt-3">
                          <SlotAppointments id={slot._id} />
                        </div>
                      )}
                    </li>
                  ))}
              </ul>
            </Card>
          ))}

          <Card>
            <h2 className="text-lg font-bold text-slate-900">{t("sched.blockedList")}</h2>
            {!data?.blocks.length ? (
              <p className="mt-2 text-sm text-slate-600">{t("sched.noBlocks")}</p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {data.blocks.map((block) => (
                  <li key={block._id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
                    <span className="text-slate-800">
                      <strong>{formatSlotDate(block.date, language)}</strong> ·{" "}
                      {block.start_time && block.end_time
                        ? `${formatSlotTime(block.start_time, language)} – ${formatSlotTime(block.end_time, language)}`
                        : t("sched.wholeDay")}{" "}
                      · {block.service ? t(`svc.${block.service}`) : t("sched.allServices")}
                      {block.reason && ` · ${block.reason}`}
                    </span>
                    <Button size="sm" variant="secondary" loading={busyId === block._id} onClick={() => run(block._id, () => deleteBlockedTime(block._id), t("sched.removed"))}>
                      {t("sched.remove")}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      <Modal
        open={Boolean(dialog)}
        title={
          dialog?.type === "generate"
            ? t("sched.generate")
            : dialog?.type === "block"
              ? t("sched.block")
              : dialog?.type === "edit"
                ? t("sched.editTitle")
                : t("sched.add")
        }
        onClose={close}
      >
        {dialog?.type === "add" && <SlotForm service={formService} onDone={done} onCancel={close} />}
        {dialog?.type === "edit" && <SlotForm slot={dialog.slot} service={dialog.slot.service} onDone={done} onCancel={close} />}
        {dialog?.type === "generate" && <GenerateForm service={formService} onDone={done} onCancel={close} />}
        {dialog?.type === "block" && <BlockForm onDone={done} onCancel={close} />}
      </Modal>

      <ConfirmDialog
        open={Boolean(removing)}
        title={t("sched.remove")}
        message={t("sched.removeConfirm")}
        confirmLabel={t("sched.remove")}
        cancelLabel={t("sched.cancel")}
        busy={Boolean(removing) && busyId === removing?._id}
        onConfirm={() => removing && run(removing._id, () => deleteTimeSlot(removing._id), t("sched.removed"))}
        onCancel={() => setRemoving(null)}
      />
    </>
  );
}
