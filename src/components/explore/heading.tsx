import Image from "next/image";
import { FloppyDisk, SavedCount } from "@/components/saved-posts";
import { ExploreLink } from "./updates";

export function ExploreHeading() {
  return <h1 className="mb-2 flex min-w-0 items-center gap-[10px]">
    <span className="sr-only">Explore</span>
    <Image src="/landing/explore-heading-icon.png" alt="" width={32} height={32} unoptimized
      className="size-[46px] shrink-0 [image-rendering:pixelated] sm:size-[54px]" />
    <Image src="/landing/explore-outlined.webp" alt="" width={279} height={70} unoptimized
      className="h-[30px] w-auto min-w-0 object-contain [image-rendering:pixelated] sm:h-[36px]" />
  </h1>;
}

export type ExploreTab = "homes" | "people" | "saved";

export function ExploreTabs({ current, hrefs, de }: { current: ExploreTab; hrefs: Record<ExploreTab, string>; de: boolean }) {
  const label = { homes: de ? "Wohnangebote" : "Home Offers", people: de ? "Wohnungssuchende" : "Home Seekers" };
  return <nav aria-label="What to explore" className="explore-tabs flex min-w-0 items-end gap-1.5">
    {(["homes", "people"] as const).map(tab => (
      <ExploreLink key={tab} href={hrefs[tab]} aria-current={current === tab ? "page" : undefined}
        data-post-accent={tab === "homes" ? "offer" : "search"}
        className="retro-tab justify-center whitespace-nowrap max-md:px-2 max-md:text-sm max-md:aria-[current=page]:min-h-11 max-md:aria-[current=page]:pt-0">
        {label[tab]}
      </ExploreLink>
    ))}
    {/* Smaller, so the two main choices stand out. Phones show only the number beside the disk, until it is open. */}
    <ExploreLink href={hrefs.saved} aria-current={current === "saved" ? "page" : undefined} title="Saved" className="explore-saved">
      <FloppyDisk saved={false} /><span><span className="explore-saved-word">Saved</span><SavedCount /></span>
    </ExploreLink>
  </nav>;
}
