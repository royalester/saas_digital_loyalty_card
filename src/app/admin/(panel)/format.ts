export const date = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeZone: "Asia/Manila" });
export const dateTime = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" });
export const stateLabel = { trial: "Trial", active: "Paying", grace: "Grace period", free: "Free" } as const;
/** Admin log actions in plain words. */
export const actionLabel: Record<string, string> = {
  "payment.approved": "Approved a payment", "payment.rejected": "Rejected a payment", "plan.set": "Changed the plan", "shop.suspended": "Paused the shop",
  "shop.resumed": "Resumed the shop", "staff.unlocked": "Unlocked a staff PIN", "device.disconnected": "Disconnected a phone", "owner.disabled": "Disabled an owner account",
  "owner.enabled": "Enabled an owner account", "customer.lookup": "Looked up a customer", "settings.payment": "Changed payment details",
};
export const why = (d: unknown) => {
  const x = d as { reason?: string; note?: string; phone?: string; found?: boolean };
  return [x.phone && `${x.phone}${x.found === false ? " (not found)" : ""}`, x.reason ?? x.note].filter(Boolean).join(": ");
};
