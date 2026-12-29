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
