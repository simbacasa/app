import type { RequestStatus } from "@/lib/requests";

export function RequestStatusBadge({ status, de = false }: { status: RequestStatus; de?: boolean }) {
  // A search that is online needs no label.
  if (status === "open") return null;
  const styles: Record<string, [string, string]> = {
    hidden: [de ? "Ausgeblendet" : "Hidden", "bg-paper text-ink-soft border border-line"],
    paused: ["Paused", "bg-flexible-soft text-flexible"],
    found: ["Found a place", "bg-paper text-ink-soft border border-line"],
    closed: ["Closed", "bg-paper text-ink-soft border border-line"],
    expired: ["Dates have passed", "bg-flexible-soft text-flexible"],
  };
  const [label, cls] = styles[status] ?? [status, "bg-paper text-ink-soft"];
  return <span className={`badge action-meta shrink-0 ${cls}`}>{label}</span>;
}
