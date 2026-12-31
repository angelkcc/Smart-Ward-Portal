"use client";

import { useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Alert, ErrorState, LoadingBlock } from "@/components/ui/Feedback";
import { CheckboxField, TextField } from "@/components/ui/Field";
import { Card, PageHeader } from "@/components/ui/Layout";
import { useToast } from "@/components/ui/Toast";
import { useFetch } from "@/hooks/useFetch";
import { toApiError } from "@/lib/api";
import { serviceLabel } from "@/lib/appointment";
import { formatDate } from "@/lib/format";
import { listServices, updateService } from "@/services/service.service";
import type { ServiceConfig } from "@/types";

const REASON_TEXT = {
  FREE_SERVICE: "Free service",
  DISABLED: "eSewa is switched off",
  NO_ONLINE_FEE: "Enter an online fee above 0",
  GATEWAY_NOT_CONFIGURED: "eSewa is not set up on the server",
} as const;

/** The editable fees of ONE service. */
function ServiceCard({
  config,
  onSaved,
}: {
  config: ServiceConfig;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [isFree, setIsFree] = useState(config.is_free);
  const [cashFee, setCashFee] = useState(String(config.cash_fee));
  const [onlineFee, setOnlineFee] = useState(String(config.online_fee));
  const [esewaEnabled, setEsewaEnabled] = useState(config.esewa_enabled);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const dirty =
    isFree !== config.is_free ||
    Number(cashFee) !== config.cash_fee ||
    Number(onlineFee) !== config.online_fee ||
    esewaEnabled !== config.esewa_enabled ||
    config.source !== "database"; // a service that was never saved can be saved as it is

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cash = Number(cashFee);
    const online = Number(onlineFee);

    if (!isFree) {
      if (
        cashFee.trim() === "" ||
        onlineFee.trim() === "" ||
        !Number.isFinite(cash) ||
        !Number.isFinite(online) ||
        cash < 0 ||
        online < 0
      ) {
        setError("Fees must be numbers of 0 or more.");
        return;
      }
      if (cash > 1_000_000 || online > 1_000_000) {
        setError("A fee cannot be more than NPR 1,000,000.");
        return;
      }
      if (esewaEnabled && online <= 0) {
        setError("Enter an online fee greater than 0 to enable eSewa.");
        return;
      }
    }

    setError("");
    setSaving(true);
    try {
      await updateService(config.service, {
        is_free: isFree,
        cash_fee: isFree ? 0 : cash,
        online_fee: isFree ? 0 : online,
        esewa_enabled: isFree ? false : esewaEnabled,
      });
      toast.success(`${serviceLabel(config.service)} saved.`);
      onSaved();
    } catch (err) {
      setError(toApiError(err).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="text-lg font-bold text-slate-900">
          {serviceLabel(config.service)}
        </h2>
        {config.source === "database" ? (
          <Badge tone="green">
            Saved{config.updated_at ? ` · ${formatDate(config.updated_at)}` : ""}
          </Badge>
        ) : (
          <Badge tone="amber">Not saved yet</Badge>
        )}
      </div>

      {config.source !== "database" && (
        <p className="text-sm text-slate-600">
          {config.source === "environment"
            ? "Currently using the FEE settings from the server environment. Press Save to store these values in the portal."
            : "No fee has been set. Citizens can book and pay in cash; the ward office confirms the fee."}
        </p>
      )}

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {error && <Alert tone="error">{error}</Alert>}

        <CheckboxField
          label="Free service"
          hint="No fee is charged and no payment step is shown."
          checked={isFree}
          onChange={(e) => setIsFree(e.target.checked)}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Cash fee at office (NPR)"
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            value={isFree ? "0" : cashFee}
            disabled={isFree}
            onChange={(e) => setCashFee(e.target.value)}
            hint="Paid at the ward office. Confirmed by an admin."
          />
          <TextField
            label="Online fee via eSewa (NPR)"
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            value={isFree ? "0" : onlineFee}
            disabled={isFree}
            onChange={(e) => setOnlineFee(e.target.value)}
            hint="Charged when the citizen pays online."
          />
        </div>

        <CheckboxField
          label="Enable eSewa online payment"
          hint="Citizens can pay online only when this is on and the online fee is above 0."
          checked={isFree ? false : esewaEnabled}
          disabled={isFree}
          onChange={(e) => setEsewaEnabled(e.target.checked)}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
          <p className="text-sm text-slate-600">
            Online payment for citizens:{" "}
            {config.esewa_available ? (
              <Badge tone="green">Available</Badge>
            ) : (
              <Badge tone="slate">
                Unavailable
                {config.esewa_unavailable_reason
                  ? ` · ${REASON_TEXT[config.esewa_unavailable_reason]}`
                  : ""}
              </Badge>
            )}
          </p>
          <Button type="submit" loading={saving} disabled={!dirty}>
            Save
          </Button>
        </div>
      </form>
    </Card>
  );
}

export function ServicesAdmin() {
  const { data, error, loading, reload } = useFetch(listServices);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Service fees"
        description="Set the fee of each ward service, mark free services, and choose whether citizens can pay online with eSewa."
      />

      {loading ? (
        <LoadingBlock label="Loading services…" />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : data ? (
        <>
          {!data.esewa_gateway_configured && (
            <Alert tone="warning" title="eSewa is not set up on the server">
              Citizens cannot pay online yet, even if you enable eSewa below. The
              server needs the ESEWA_PRODUCT_CODE, ESEWA_SECRET_KEY and
              CLIENT_URL settings. Cash payments work normally.
            </Alert>
          )}
          <div className="grid gap-6 xl:grid-cols-2">
            {data.services.map((config) => (
              // key includes updated_at so the form resets to the saved values after saving
              <ServiceCard
                key={`${config.service}-${config.updated_at}-${config.source}`}
                config={config}
                onSaved={reload}
              />
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
