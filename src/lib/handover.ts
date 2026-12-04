// Handover checklist shown on a tracker card once it's Sold (v0.7.0).

export const HANDOVER_ITEMS = [
  { id: "agreement", label: "Agree the price, what's included and the payment method in writing" },
  { id: "payment", label: "Receive payment (through escrow or a method you both trust)" },
  { id: "repo", label: "Transfer the GitHub repo (Settings → Transfer ownership) or add the buyer as admin" },
  { id: "secrets", label: "Rotate every key and secret the code used, and hand over fresh ones" },
  { id: "accounts", label: "Hand over the domain and third-party accounts (hosting, analytics, app stores)" },
  { id: "license", label: "Confirm copyright transfer or license terms in writing" },
  { id: "access", label: "Remove your own access once the buyer confirms everything works" },
  { id: "unpublish", label: "Unpublish the listing" },
] as const;

export type HandoverId = (typeof HANDOVER_ITEMS)[number]["id"];

export function isHandoverId(v: unknown): v is HandoverId {
  return typeof v === "string" && HANDOVER_ITEMS.some((i) => i.id === v);
}

export function toggleHandover(done: string[], id: HandoverId): string[] {
  const set = new Set(done.filter(isHandoverId));
  if (set.has(id)) set.delete(id);
  else set.add(id);
  return HANDOVER_ITEMS.map((i) => i.id).filter((x) => set.has(x));
}
