import Image from "next/image";

/** The tiles at the end of My Posts, drawn like the bottom menu: a pixel picture with its name below. */
const pictures = {
  offer: "/landing/welcome-house.png",
  search: "/icons/navigation/explore.png",
  stay: "/landing/community-key.png",
  handover: "/icons/listing-information/document.png",
};

export const nextStepTile = "btn btn-secondary !flex h-full w-full flex-col !items-center !justify-start gap-1 !px-2 !py-3 text-center !whitespace-normal";

export function NextStep({ picture, label, question }: { picture: keyof typeof pictures; label: string; question: string }) {
  return <>
    <Image src={pictures[picture]} alt="" width={40} height={40} unoptimized className="size-10 object-contain [image-rendering:pixelated]" />
    <span className="!leading-4">{label}</span>
    <span className="font-sans text-xs font-normal leading-snug text-ink-muted">{question}</span>
  </>;
}
