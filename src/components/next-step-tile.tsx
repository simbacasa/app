import type { ReactNode } from "react";
import Image from "next/image";

/** The tiles on My Posts and the own profile, drawn like the bottom menu: a pixel picture with its name below. */
const pictures = {
  offer: "/landing/welcome-house.png",
  search: "/icons/navigation/explore.png",
  stay: "/landing/community-key.png",
  handover: "/icons/listing-information/document.png",
};

/** One or two tiles side by side. A tile on its own lies flat, picture on the left. `beside`: a column of flat tiles on wide screens. */
export function NextSteps({ tiles, beside = false, className }: { tiles: ReactNode[]; beside?: boolean; className: string }) {
  const shown = tiles.filter(Boolean);
  if (!shown.length) return null;
  return <ul className={`grid gap-2 sm:max-w-md ${shown.length > 1 ? "grid-cols-2" : ""} ${beside ? "lg:mt-14 lg:grid-cols-1 lg:content-start lg:gap-3" : ""} ${className}`}>
    {shown.map((tile, index) => <li key={index} data-flat={shown.length === 1 || undefined} data-beside={beside || undefined} className="group/tile min-w-0">{tile}</li>)}
  </ul>;
}

export const nextStepTile = "btn btn-secondary !flex h-full w-full flex-col !items-center !justify-start gap-1 !px-2 !py-3 text-center !whitespace-normal "
  + "group-data-flat/tile:!flex-row group-data-flat/tile:!gap-4 group-data-flat/tile:!px-4 group-data-flat/tile:!text-left "
  + "lg:group-data-beside/tile:!flex-row lg:group-data-beside/tile:!gap-4 lg:group-data-beside/tile:!px-4 lg:group-data-beside/tile:!text-left";

export function NextStep({ picture, label, question }: { picture: keyof typeof pictures; label: string; question: string }) {
  return <>
    <Image src={pictures[picture]} alt="" width={40} height={40} unoptimized className="size-10 object-contain [image-rendering:pixelated]" />
    <span className="flex min-w-0 flex-col gap-1">
      <span className="!leading-4">{label}</span>
      <span className="font-sans text-xs font-normal leading-snug text-ink-muted">{question}</span>
    </span>
  </>;
}
