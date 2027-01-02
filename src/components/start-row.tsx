import type { ReactNode } from "react";
import Image from "next/image";

const icon = "size-8 object-contain sm:size-10";
const pictures = {
  offer: { src: "/landing/welcome-house.png", width: 40, height: 40, className: icon },
  search: { src: "/icons/navigation/explore.png", width: 40, height: 40, className: icon },
  // Fills the largest frame at two screen pixels per drawn pixel. Smaller frames cut off its edges, so it stays sharp.
  stay: { src: "/landing/guest-book.png", width: 128, height: 96, className: "h-24 w-32 max-w-none" },
};

/** Something a member hasn't added yet, laid out like a post or a draft: a framed pixel picture, a question and one button. */
export function StartRow({ picture, question, children }: { picture: keyof typeof pictures; question: string; children: ReactNode }) {
  const { className, ...image } = pictures[picture];
  return <div className="grid grid-cols-[var(--post-photo,clamp(6rem,30vw,8rem))_minmax(0,1fr)] items-center gap-x-3 sm:gap-x-4">
    <span className="flex aspect-[4/3] w-full items-center justify-center overflow-hidden border border-line-strong">
      <Image {...image} alt="" unoptimized className={`shrink-0 [image-rendering:pixelated] ${className}`} />
    </span>
    <div className="flex min-w-0 flex-col items-start gap-2">
      <p className="text-sm text-ink-muted">{question}</p>
      {children}
    </div>
  </div>;
}
