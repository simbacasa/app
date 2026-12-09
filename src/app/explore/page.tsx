import Link from "next/link";
import { BackLink } from "@/components/v6/back-link";
import { WindowTitleBar } from "@/components/v6/window-title-bar";

export const metadata = { title: "Explore · SimbaCasa" };

const CHOICES = [
  { href: "/search", title: "A home", hint: "Rooms and flats members are sharing." },
  { href: "/search/people", title: "People to host", hint: "Members looking for a place, and when they need it." },
] as const;

/** The Explore button: one question, two doors. Open to everyone. */
export default function ExplorePage() {
  return (
    <div className="mx-auto max-w-md px-5 pt-4 pb-10 sm:pt-10">
      <div className="mb-4"><BackLink href="/" /></div>
      <section aria-labelledby="explore-title"
               className="border border-petrol-deep bg-[#FFFCF6] shadow-[4px_4px_0_var(--color-line-strong)]">
        <WindowTitleBar label="Explore" />
        <div className="px-5 py-6 sm:px-7">
          <h1 id="explore-title" className="v6-h2 text-petrol">What are you looking for?</h1>
          <div className="mt-5 space-y-3">
            {CHOICES.map(({ href, title, hint }) => (
              <Link key={href} href={href} className="btn btn-secondary !flex !w-full !p-4 !text-left items-start justify-between gap-3">
                <span>
                  <span className="block text-[1.0625rem] font-medium">{title}</span>
                  <span className="mt-1 block text-sm font-normal leading-relaxed text-ink-muted">{hint}</span>
                </span>
                <span aria-hidden className="mt-1 text-petrol">›</span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
