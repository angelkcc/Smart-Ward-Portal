"use client";

import { useState } from "react";
import { SlotPicker } from "@/components/appointments/SlotPicker";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Feedback";
import { TextArea } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { useI18n } from "@/context/I18nContext";
import { errorText, formatSlotDate, formatSlotTime } from "@/lib/schedule";
import { rescheduleAppointment } from "@/services/schedule.service";
import type { Appointment } from "@/types";

function RescheduleForm({
  appointment,
  onDone,
  onCancel,
}: {
  appointment: Appointment;
  onDone: () => void;
  onCancel: () => void;
}) {
  const { t, language } = useI18n();
  const toast = useToast();
  const [date, setDate] = useState("");
  const [slotId, setSlotId] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [refresh, setRefresh] = useState(0);

  async function save() {
    if (!slotId) return setError(t("err.slot"));
    if (reason.trim().length < 3) return setError(t("resched.reasonError"));
    setSaving(true);
    setError("");
    try {
      await rescheduleAppointment(appointment._id, { slot_id: slotId, reason: reason.trim() });
      toast.success(t("resched.done"));
      onDone();
    } catch (err) {
      setError(errorText(err, t));
      setSlotId("");
      setRefresh((n) => n + 1);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
        <p className="font-semibold text-slate-900">
          {appointment.full_name} · {t(`svc.${appointment.service}`)}
        </p>
        <p className="mt-1 text-slate-600">
          {t("resched.current")}: {formatSlotDate(appointment.preferred_date, language)},{" "}
          {formatSlotTime(appointment.preferred_time, language)}
        </p>
      </div>

      <SlotPicker
        service={appointment.service}
        date={date}
        onDateChange={setDate}
        selected={slotId}
        onSelect={(slot) => setSlotId(slot?._id ?? "")}
        refresh={refresh}
        currentSlotId={appointment.slot}
      />

      <TextArea
        label={t("resched.reasonLabel")}
        required
        maxLength={500}
        rows={3}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      />

      {error && <Alert tone="error">{error}</Alert>}

      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="secondary" onClick={onCancel} disabled={saving}>
          {t("sched.cancel")}
        </Button>
        <Button onClick={save} loading={saving}>
          {t("resched.save")}
        </Button>
      </div>
    </div>
  );
}

export function RescheduleDialog({
  appointment,
  onDone,
  onClose,
}: {
  appointment: Appointment | null;
  onDone: () => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  return (
    <Modal open={Boolean(appointment)} title={t("resched.title")} onClose={onClose} wide>
      {appointment && <RescheduleForm appointment={appointment} onDone={onDone} onCancel={onClose} />}
    </Modal>
  );
}
