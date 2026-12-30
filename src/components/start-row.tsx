import type { ReactNode } from "react";
import Image from "next/image";

const pictures = {
  offer: "/landing/welcome-house.png",
  search: "/icons/navigation/explore.png",
  stay: "/landing/community-key.png",
};

/** Something a member hasn't added yet, laid out like a post or a draft: a framed pixel picture, a question and one button. */
export function StartRow({ picture, question, children }: { picture: keyof typeof pictures; question: string; children: ReactNode }) {
  return <div className="grid grid-cols-[var(--post-photo,clamp(6rem,30vw,8rem))_minmax(0,1fr)] items-center gap-x-3 sm:gap-x-4">
    <span className="grid aspect-[4/3] w-full place-items-center border border-line-strong">
      <Image src={pictures[picture]} alt="" width={40} height={40} unoptimized className="size-8 object-contain sm:size-10 [image-rendering:pixelated]" />
    </span>
    <div className="flex min-w-0 flex-col items-start gap-2">
      <p className="text-sm text-ink-muted">{question}</p>
      {children}
    </div>
  </div>;
}
