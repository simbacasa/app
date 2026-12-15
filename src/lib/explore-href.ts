type Raw = Record<string, string | string[] | undefined>;

/** /explore for a tab with every other parameter kept (the search, filters, sort). */
export function exploreHref(tab: "homes" | "people", raw: Raw | URLSearchParams = {}): string {
  const q = new URLSearchParams();
  if (tab === "people") q.set("tab", "people");
  const entries = raw instanceof URLSearchParams ? [...raw.entries()] : Object.entries(raw);
  for (const [key, value] of entries) {
    if (key !== "tab" && (tab === "people" || key !== "guests") && typeof value === "string") q.set(key, value);
  }
  const s = q.toString();
  return s ? `/explore?${s}` : "/explore";
}
