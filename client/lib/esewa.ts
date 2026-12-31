import type { EsewaFormPayload } from "@/types";

/**
 * Sends the browser to eSewa by POSTing a hidden form (the same method used in the
 * reference eSewa demo). The fields were already signed by OUR SERVER, so the secret
 * key never reaches the browser.
 */
export function submitEsewaForm({ action_url, fields }: EsewaFormPayload) {
  const form = document.createElement("form");
  form.method = "POST";
  form.action = action_url;
  form.style.display = "none";

  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.appendChild(input);
  }

  document.body.appendChild(form);
  form.submit();
}

/** "NPR 1,500" */
export const formatNpr = (amount: number) =>
  `NPR ${amount.toLocaleString("en-IN")}`;

// ---- remember which appointment the citizen was paying for ----
// eSewa sends a cancelled or failed payment back WITHOUT telling us which appointment it was,
// so we remember it in this browser tab (sessionStorage) before leaving for eSewa.
const PAYING_KEY = "ward-portal-paying-appointment";

export function rememberPayingAppointment(id: string) {
  try {
    sessionStorage.setItem(PAYING_KEY, id);
  } catch {
    // storage blocked: the failure page just links to "My appointments" instead
  }
}

export function readPayingAppointment(): string | null {
  try {
    return sessionStorage.getItem(PAYING_KEY);
  } catch {
    return null;
  }
}
