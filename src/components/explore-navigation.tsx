import Link from "next/link";

export type ExploreTab = "places" | "people";

/** ?tab=people opens People; anything else is Places. */
export function exploreTab(raw: unknown): ExploreTab {
  return raw === "people" ? "people" : "places";
}

/**
 * Explore's two tabs: homes on offer and people looking for one. Switching
 * keeps everything typed so far (place, dates, budget), so a host and a
 * seeker read the same search from either side.
 */
export function ExploreTabs({ active, params }: {
  active: ExploreTab; params: Record<string, string | string[] | undefined>;
}) {
  const hrefFor = (tab: ExploreTab) => {
    const q = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (typeof value === "string" && key !== "tab" && key !== "swap") q.set(key, value);
    }
    if (tab === "people") q.set("tab", "people");
    const s = q.toString();
    return s ? `/search?${s}` : "/search";
  };
  const tabs: [ExploreTab, string][] = [["places", "Places"], ["people", "People"]];
  return (
    <nav aria-label="Explore" className="mb-5 inline-flex border border-petrol-deep shadow-[3px_3px_0_var(--color-line-strong)]">
      {tabs.map(([tab, label], i) => (
        <Link key={tab} href={hrefFor(tab)} aria-current={active === tab ? "page" : undefined}
              className={`inline-flex min-h-11 min-w-28 items-center justify-center px-5 text-[0.9375rem] font-medium ${i > 0 ? "border-l border-petrol-deep" : ""} ${
                active === tab
                  ? "bg-petrol text-white shadow-[inset_2px_2px_0_rgb(0_0_0/0.25)]"
                  : "bg-[#FFFCF6] text-petrol shadow-[inset_-2px_-2px_0_var(--color-line-strong)] hover:bg-white"}`}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
