import type { ReactNode } from "react";
import Image from "next/image";

/** The tiles on My Posts, drawn like the bottom menu: a pixel picture with its name below. */
const pictures = {
  offer: "/landing/welcome-house.png",
  search: "/icons/navigation/explore.png",
  stay: "/landing/community-key.png",
  handover: "/icons/listing-information/document.png",
};

/** One or two tiles side by side. A tile on its own lies flat, picture on the left. */
export function NextSteps({ tiles, className }: { tiles: ReactNode[]; className: string }) {
  const shown = tiles.filter(Boolean);
  if (!shown.length) return null;
  return <ul className={`grid gap-2 sm:max-w-md ${shown.length > 1 ? "grid-cols-2" : ""} ${className}`}>
    {shown.map((tile, index) => <li key={index} className="group/tile min-w-0">{tile}</li>)}
  </ul>;
}

export const nextStepTile = "btn btn-secondary !flex h-full w-full flex-col group-only/tile:!flex-row group-only/tile:!gap-4 group-only/tile:!px-4 group-only/tile:!text-left !items-center !justify-start gap-1 !px-2 !py-3 text-center !whitespace-normal";

export function NextStep({ picture, label, question }: { picture: keyof typeof pictures; label: string; question: string }) {
  return <>
    <Image src={pictures[picture]} alt="" width={40} height={40} unoptimized className="size-10 object-contain [image-rendering:pixelated]" />
    <span className="flex min-w-0 flex-col gap-1">
      <span className="!leading-4">{label}</span>
      <span className="font-sans text-xs font-normal leading-snug text-ink-muted">{question}</span>
    </span>
  </>;
}
