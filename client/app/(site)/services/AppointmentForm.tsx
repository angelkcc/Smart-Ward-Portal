"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { SlotPicker } from "@/components/appointments/SlotPicker";
import { StepProgress } from "@/components/appointments/StepProgress";
import { RequireAuth } from "@/components/layout/RequireAuth";
import { PaymentOptionCard } from "@/components/payment/PaymentOptionCard";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Feedback";
import { TextArea, TextField } from "@/components/ui/Field";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Card, PageHeader } from "@/components/ui/Layout";
import { useToast } from "@/components/ui/Toast";
import { useI18n } from "@/context/I18nContext";
import { SERVICE_GUIDES } from "@/content/serviceGuides";
import type { TranslationKey } from "@/i18n/dictionary";
import { toApiError } from "@/lib/api";
import { formatNpr } from "@/lib/esewa";
import { cn } from "@/lib/format";
import { APPOINTMENT_SERVICES, errorText, formatSlotDate, formatSlotTime } from "@/lib/schedule";
import { createAppointment } from "@/services/appointment.service";
import { listServices } from "@/services/service.service";
import type {
  AppointmentService,
  PaymentMethod,
  ServicesResponse,
  SlotAvailability,
} from "@/types";

/**
 * Where the fee settings stand. Each situation has its own state and its own message, so
 * "the server could not be reached" never looks like "no fee has been set".
 */
type OptionsState =
  | { status: "loading" }
  | { status: "ready"; data: ServicesResponse }
  | { status: "error" };

const SERVICE_ICONS: Record<AppointmentService, IconName> = {
  BIRTH_REGISTRATION: "users",
  DEATH_REGISTRATION: "document",
  MARRIAGE_REGISTRATION: "users",
  LAND_OWNERSHIP: "building",
  WARD_RECOMMENDATION: "clipboard",
  OTHER: "info",
};

const STEP_TITLES: [TranslationKey, TranslationKey | null][] = [
  ["book.serviceTitle", "book.serviceHelp"],
  ["book.detailsTitle", "book.detailsHelp"],
  ["book.scheduleTitle", "book.scheduleHelp"],
  ["book.paymentTitle", "book.paymentHelp"],
  ["book.reviewTitle", "book.reviewHelp"],
];

/** One block of the review step, with a button back to the step it came from. */
function ReviewBlock({
  title,
  editLabel,
  onEdit,
  children,
}: {
  title: string;
  editLabel: string;
  onEdit: () => void;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-slate-200 p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-bold uppercase tracking-wide text-slate-500">{title}</h3>
        <button
          type="button"
          onClick={onEdit}
          aria-label={`${editLabel}: ${title}`}
          className="flex items-center gap-1 text-sm font-semibold text-blue-900 underline-offset-4 hover:underline"
        >
          <Icon name="edit" className="h-4 w-4" />
          {editLabel}
        </button>
      </div>
      <div className="mt-2 space-y-1 break-words text-base text-slate-900">{children}</div>
    </section>
  );
}

function Form() {
  const router = useRouter();
  const toast = useToast();
  const { t, language } = useI18n();

  const [step, setStep] = useState(0);
  const [service, setService] = useState<AppointmentService | "">("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [reason, setReason] = useState("");
  const [date, setDate] = useState("");
  const [slot, setSlot] = useState<SlotAvailability | null>(null);
  const [slotRefresh, setSlotRefresh] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [error, setError] = useState("");
  const [attempted, setAttempted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [optionsState, setOptionsState] = useState<OptionsState>({ status: "loading" });
  const [optionsAttempt, setOptionsAttempt] = useState(0);

  const submittingRef = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // Move keyboard and screen-reader focus to the new step's heading.
  useEffect(() => {
    if (moved.current) headingRef.current?.focus();
  }, [step]);

  // Fees and payment settings come from the server (the browser never decides the amount).
  useEffect(() => {
    let cancelled = false;
    listServices()
      .then((data) => {
        if (!cancelled) setOptionsState({ status: "ready", data });
      })
      .catch(() => {
        if (!cancelled) setOptionsState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [optionsAttempt]);

  function retryOptions() {
    setOptionsState({ status: "loading" });
    setOptionsAttempt((n) => n + 1);
  }

  const config =
    service && optionsState.status === "ready"
      ? optionsState.data.services.find((item) => item.service === service)
      : undefined;
  const guide = SERVICE_GUIDES.find((item) => item.appointmentService === service);

  const isFree = config?.is_free ?? false;
  const cashFee = config?.cash_fee ?? 0;
  const onlineFee = config?.online_fee ?? 0;
  const esewaAvailable = Boolean(config?.esewa_available);
  // If the chosen service cannot be paid online, fall back to cash automatically.
  const effectiveMethod: PaymentMethod =
    paymentMethod === "ESEWA" && esewaAvailable ? "ESEWA" : "CASH";
  const noFeeSet = Boolean(config) && !isFree && cashFee <= 0 && onlineFee <= 0;
  const shownFee = effectiveMethod === "ESEWA" ? onlineFee : cashFee;
  const feeText = isFree
    ? t("book.free")
    : shownFee > 0
      ? formatNpr(shownFee)
      : t("book.feeUnset");

  // Why eSewa cannot be chosen (shown below the cards).
  let esewaNotice: TranslationKey | null = null;
  if (config && !esewaAvailable && !isFree) {
    if (noFeeSet) esewaNotice = "book.esewaNoFee";
    else if (config.esewa_unavailable_reason === "DISABLED") esewaNotice = "book.esewaDisabled";
    else if (config.esewa_unavailable_reason === "NO_ONLINE_FEE") esewaNotice = "book.esewaNoOnlineFee";
    else esewaNotice = "book.esewaDown";
  }

  // The problem with each field, if any
  const problems: Record<number, TranslationKey[]> = {
    0: service ? [] : ["err.service"],
    1: [
      ...(fullName.trim().length < 3 ? (["err.name"] as const) : []),
      ...(phone.trim().length < 7 ? (["err.phone"] as const) : []),
      ...(reason.trim().length < 5 ? (["err.reason"] as const) : []),
    ],
    2: slot ? [] : ["err.slot"],
  };
  const fieldError = (key: TranslationKey) =>
    attempted && problems[step]?.includes(key) ? t(key) : undefined;

  function go(next: number) {
    moved.current = true;
    setAttempted(false);
    setError("");
    setStep(next);
  }

  function next() {
    const problem = problems[step]?.[0];
    if (problem) {
      setAttempted(true);
      setError(t(problem));
      return;
    }
    go(step + 1);
  }

  function chooseService(value: AppointmentService) {
    if (value === service) return;
    setService(value);
    // Times belong to one service, so an earlier choice no longer applies.
    setDate("");
    setSlot(null);
    setError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step < 4) {
      next(); // the Enter key moves to the next step
      return;
    }
    if (submittingRef.current || !service || !slot) return;
    submittingRef.current = true;
    setSubmitting(true);
    setError("");

    try {
      const created = await createAppointment({
        full_name: fullName.trim(),
        phone_number: phone.trim(),
        service,
        slot_id: slot._id,
        reason: reason.trim(),
        payment_method: effectiveMethod,
      });
      toast.success(t("book.submitted"));
      // The confirmation page shows the reference number and, for eSewa, the Pay button.
      router.push(`/appointments/${created._id}?submitted=1`);
    } catch (err) {
      const message = errorText(err, t);
      if (toApiError(err).code?.startsWith("SLOT_")) {
        // The chosen time is gone: go back and show the current times.
        setSlot(null);
        setSlotRefresh((n) => n + 1);
        go(2);
      }
      setError(message);
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  const feeSummary = (
    <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
      <p className="text-sm font-bold text-blue-950">{t("book.fee")}</p>
      {optionsState.status === "loading" ? (
        <p className="mt-1 text-sm text-slate-600">{t("book.feeLoading")}</p>
      ) : optionsState.status === "error" ? (
        <div className="mt-1 text-sm text-slate-700">
          <p>{t("book.feeError")}</p>
          <button type="button" onClick={retryOptions} className="mt-1 font-semibold text-blue-900 underline underline-offset-4">
            {t("book.retry")}
          </button>
        </div>
      ) : isFree ? (
        <p className="mt-1 text-2xl font-bold text-green-800">{t("book.free")}</p>
      ) : noFeeSet ? (
        <p className="mt-1 text-lg font-semibold text-slate-600">{t("book.feeUnset")}</p>
      ) : (
        <dl className="mt-2 flex flex-wrap gap-8">
          <div>
            <dt className="text-sm text-slate-600">{t("book.feeCash")}</dt>
            <dd className="text-2xl font-bold text-blue-900">{cashFee > 0 ? formatNpr(cashFee) : "—"}</dd>
          </div>
          {esewaAvailable && (
            <div>
              <dt className="text-sm text-slate-600">{t("book.feeOnline")}</dt>
              <dd className="text-2xl font-bold text-blue-900">{formatNpr(onlineFee)}</dd>
            </div>
          )}
        </dl>
      )}
    </div>
  );

  const [title, help] = STEP_TITLES[step]!;

  return (
    <div className="space-y-6">
      <StepProgress current={step} onGo={(target) => !submitting && go(target)} />

      <Card className="hover:shadow-sm">
        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          <div>
            <p className="text-sm font-bold uppercase tracking-wider text-teal-700">
              {t("book.stepOf").replace("{n}", String(step + 1))}
            </p>
            <h2 ref={headingRef} tabIndex={-1} className="mt-1 text-2xl font-bold text-slate-900 outline-none">
              {t(title)}
            </h2>
            {help && <p className="mt-1 text-base text-slate-600">{t(help)}</p>}
          </div>

          {error && (
            <Alert tone="error" title={t("book.errorTitle")}>
              {error}
            </Alert>
          )}

          {step === 0 && (
            <>
              <fieldset>
                <legend className="sr-only">{t("book.serviceTitle")}</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {APPOINTMENT_SERVICES.map((item) => {
                    const checked = item === service;
                    return (
                      <label
                        key={item}
                        className={cn(
                          "flex cursor-pointer gap-3 rounded-xl border p-4 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-teal-600",
                          checked
                            ? "border-blue-800 bg-blue-50 ring-1 ring-blue-800"
                            : "border-slate-300 bg-white hover:border-blue-300 hover:bg-blue-50/50",
                        )}
                      >
                        <input type="radio" name="service" className="sr-only" checked={checked} onChange={() => chooseService(item)} />
                        <span
                          className={cn(
                            "flex h-11 w-11 shrink-0 items-center justify-center rounded-lg",
                            checked ? "bg-blue-900 text-white" : "bg-blue-50 text-blue-900",
                          )}
                        >
                          <Icon name={SERVICE_ICONS[item]} className="h-5 w-5" />
                        </span>
                        <span className="min-w-0">
                          <span className="block font-semibold text-slate-900">{t(`svc.${item}`)}</span>
                          <span className="mt-0.5 block text-sm leading-6 text-slate-600">{t(`svcdesc.${item}`)}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              {service && (
                <div className="space-y-4">
                  {feeSummary}
                  <section className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <Icon name="document" className="h-4 w-4 text-blue-900" />
                      {t("book.documents")}
                    </h3>
                    {guide ? (
                      <ul className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                        {guide.documents.map((document) => (
                          <li key={document.name} className="flex gap-2">
                            <Icon name="checkCircle" className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
                            <span>
                              <span className="font-medium text-slate-900">{document.name}</span>
                              {document.note && <span className="block text-slate-600">{document.note}</span>}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-3 text-sm text-slate-600">{t("book.documentsAsk")}</p>
                    )}
                    <Link href="/services" target="_blank" className="mt-3 inline-flex text-sm font-semibold text-blue-900 underline-offset-4 hover:underline">
                      {t("book.checklist")} →
                    </Link>
                  </section>
                </div>
              )}
            </>
          )}

          {step === 1 && (
            <div className="space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <TextField label={t("book.name")} required autoComplete="name" value={fullName} error={fieldError("err.name")} onChange={(e) => setFullName(e.target.value)} />
                <TextField label={t("book.phone")} required type="tel" autoComplete="tel" inputMode="tel" value={phone} error={fieldError("err.phone")} onChange={(e) => setPhone(e.target.value)} />
              </div>
              <TextArea label={t("book.reason")} required rows={4} value={reason} error={fieldError("err.reason")} hint={t("book.reasonHint")} onChange={(e) => setReason(e.target.value)} />
            </div>
          )}

          {step === 2 && service && (
            <SlotPicker
              service={service}
              date={date}
              onDateChange={setDate}
              selected={slot?._id ?? ""}
              onSelect={(value) => {
                setSlot(value);
                if (value) setError("");
              }}
              refresh={slotRefresh}
            />
          )}

          {step === 3 && (
            <div className="space-y-4">
              {feeSummary}
              {isFree ? (
                <Alert tone="success">{t("book.freeNote")}</Alert>
              ) : (
                <>
                  <fieldset>
                    <legend className="sr-only">{t("book.paymentTitle")}</legend>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <PaymentOptionCard
                        value="CASH"
                        checked={effectiveMethod === "CASH"}
                        icon="building"
                        title={t("book.cashTitle")}
                        description={cashFee > 0 ? t("book.cashDesc").replace("{amount}", formatNpr(cashFee)) : t("book.cashDescUnset")}
                        onSelect={() => setPaymentMethod("CASH")}
                      />
                      <PaymentOptionCard
                        value="ESEWA"
                        checked={effectiveMethod === "ESEWA"}
                        disabled={!esewaAvailable}
                        icon="wallet"
                        title={t("book.esewaTitle")}
                        description={esewaAvailable ? t("book.esewaDesc").replace("{amount}", formatNpr(onlineFee)) : t("book.esewaUnavailable")}
                        onSelect={() => setPaymentMethod("ESEWA")}
                      />
                    </div>
                  </fieldset>
                  {esewaNotice && <Alert tone="info">{t(esewaNotice)}</Alert>}
                  {effectiveMethod === "ESEWA" && <Alert tone="info">{t("book.esewaNext")}</Alert>}
                </>
              )}
            </div>
          )}

          {step === 4 && service && slot && (
            <div className="space-y-3">
              <ReviewBlock title={t("book.step1")} editLabel={t("book.edit")} onEdit={() => go(0)}>
                <p className="font-semibold">{t(`svc.${service}`)}</p>
              </ReviewBlock>
              <ReviewBlock title={t("book.detailsTitle")} editLabel={t("book.edit")} onEdit={() => go(1)}>
                <p className="font-semibold">{fullName.trim()}</p>
                <p>{phone.trim()}</p>
                <p className="whitespace-pre-wrap text-slate-600">{reason.trim()}</p>
              </ReviewBlock>
              <ReviewBlock title={t("book.dateTime")} editLabel={t("book.edit")} onEdit={() => go(2)}>
                <p className="font-semibold">
                  {formatSlotDate(date, language)}, {formatSlotTime(slot.time, language)}
                </p>
              </ReviewBlock>
              <ReviewBlock title={t("book.paymentTitle")} editLabel={t("book.edit")} onEdit={() => go(3)}>
                {!isFree && (
                  <p className="font-semibold">
                    {effectiveMethod === "ESEWA" ? t("book.esewaTitle") : t("book.cashTitle")}
                  </p>
                )}
                <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-2">
                  <span className="text-slate-600">{t("book.total")}</span>
                  <span className="text-2xl font-bold text-blue-900">{feeText}</span>
                </div>
              </ReviewBlock>
              <p className="text-sm text-slate-600">{t("book.notGuaranteed")}</p>
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:justify-between">
            {step > 0 ? (
              <Button key="back" variant="secondary" size="lg" disabled={submitting} onClick={() => go(step - 1)}>
                <Icon name="arrowLeft" className="h-5 w-5" />
                {t("book.back")}
              </Button>
            ) : (
              <ButtonLink key="mine" href="/appointments" variant="secondary" size="lg">
                {t("book.mine")}
              </ButtonLink>
            )}
            {/* Different keys: the "Next" button must never turn into the submit button under a click. */}
            {step < 4 ? (
              <Button key="next" size="lg" onClick={next}>
                {t("book.next")}
                <Icon name="arrowRight" className="h-5 w-5" />
              </Button>
            ) : (
              <Button key="submit" type="submit" size="lg" loading={submitting} className="whitespace-normal">
                {effectiveMethod === "ESEWA" ? t("book.submitPay") : t("book.submit")}
              </Button>
            )}
          </div>
        </form>
      </Card>
    </div>
  );
}

function Header() {
  const { t } = useI18n();
  return <PageHeader eyebrow={t("book.eyebrow")} title={t("book.title")} description={t("book.subtitle")} />;
}

export function AppointmentForm() {
  return (
    <>
      <Header />
      <RequireAuth>
        <Form />
      </RequireAuth>
    </>
  );
}
