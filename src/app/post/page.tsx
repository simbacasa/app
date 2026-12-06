import Link from "next/link";
import { PostKind } from "@/components/post-kind";

export const metadata = { title: "Post · SimbaCasa" };

/**
 * Offers and searches are about half and half in the group, so "Post" asks
 * which one rather than favouring either. Two doors, the same size.
 */
export default function PostPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:py-16">
      <h1 className="v3-title text-[clamp(2.25rem,1.6rem+2.6vw,3.25rem)]">What would you like to share?</h1>
      <p className="mt-3 text-ink-muted max-w-md">
        Everyone posts the same way and is verified the same way. You can do both.
      </p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <Choice href="/new" kind="offer" title="I have a home to share"
                text="A room or a flat, for a few nights or a few months." cta="Share a home" />
        <Choice href="/requests/new" kind="search" title="I'm looking for a home"
                text="Introduce yourself and say what you need. You'll see what fits right away, and hosts can find you."
                cta="Introduce yourself" />
      </div>
    </div>
  );
}

function Choice({ href, kind, title, text, cta }: {
  href: string; kind: "offer" | "search"; title: string; text: string; cta: string;
}) {
  return (
    <Link href={href} className="card p-6 flex flex-col hover:border-ink-muted transition-colors group">
      <PostKind kind={kind} />
      <p className="mt-3 text-title font-semibold tracking-[-0.01em]">{title}</p>
      <p className="mt-1.5 text-sm text-ink-muted flex-1">{text}</p>
      <p className="mt-6 text-sm text-petrol font-semibold">
        {cta} <span aria-hidden className="inline-block transition-transform group-hover:translate-x-0.5">→</span>
      </p>
    </Link>
  );
}
