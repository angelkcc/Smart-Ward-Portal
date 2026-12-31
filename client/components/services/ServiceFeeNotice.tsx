"use client";

import { Icon } from "@/components/ui/Icon";
import { useFetch } from "@/hooks/useFetch";
import { formatNpr } from "@/lib/esewa";
import { listServices } from "@/services/service.service";
import type { AppointmentService } from "@/types";

/** One line that tells the citizen what a service costs (the amounts are set by the ward admin). */
export function ServiceFeeNotice({ service }: { service: AppointmentService }) {
  const { data, loading, error } = useFetch(listServices);

  if (loading || error || !data) return null;
  const config = data.services.find((item) => item.service === service);
  if (!config) return null;

  let text: string;
  if (config.is_free) {
    text = "This service is free of charge.";
  } else if (config.cash_fee <= 0 && config.online_fee <= 0) {
    text = "The fee for this service will be confirmed at the ward office.";
  } else if (config.esewa_available && config.online_fee !== config.cash_fee) {
    text = `Service fee: ${formatNpr(config.cash_fee)} in cash at the office, or ${formatNpr(config.online_fee)} online with eSewa.`;
  } else {
    text = `Service fee: ${formatNpr(config.cash_fee || config.online_fee)}.`;
  }

  return (
    <p className="mt-3 inline-flex items-start gap-2 rounded-lg bg-teal-50 px-3 py-2 text-sm font-medium text-teal-900 ring-1 ring-inset ring-teal-200">
      <Icon name="wallet" className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{text}</span>
    </p>
  );
}
