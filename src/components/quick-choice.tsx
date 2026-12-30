import type { ReactNode } from "react";

/** A house for homes on offer, a magnifying glass for people looking, as on My Posts. */
export const postKindIcon = { offer: "/landing/welcome-house.png", search: "/icons/navigation/explore.png" } as const;

export const quickChoiceClass = "grid min-h-[7.625rem] min-[360px]:min-h-[6.75rem] min-[380px]:min-h-[5.25rem] w-full grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-3 border border-petrol/35 bg-paper px-3 py-2 text-left text-petrol no-underline hover:bg-petrol-tint focus-visible:outline-2 focus-visible:outline-offset-2";

export function QuickChoices({ children }: { children: ReactNode }) {
  return <div className="grid auto-rows-fr gap-2">{children}</div>;
}

export function QuickChoiceContent({ icon, title, description }: { icon: string; title: string; description: string }) {
  return <>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img alt="" src={icon} width={40} height={40} className="size-10 object-contain [image-rendering:pixelated]" />
    <span className="min-w-0">
      <span className="display block text-xl leading-tight">{title}</span>
      <span className="mt-0.5 block font-sans text-sm leading-snug">{description}</span>
    </span>
    <span aria-hidden="true" className="font-retro text-xl">›</span>
  </>;
}
