import Link from "next/link";

const explorePages = [
  { href: "/search", label: "Find a home" },
  { href: "/requests", label: "Find someone to host" },
] as const;

export function ExploreNavigation({ active }: { active: (typeof explorePages)[number]["href"] }) {
  return (
    <nav aria-label="Explore" className="mb-6 grid grid-cols-2 gap-2">
      {explorePages.map(({ href, label }) => (
        <Link key={href} href={href} aria-current={active === href ? "page" : undefined}
              className={`btn px-2 text-center ${active === href ? "btn-primary" : "btn-secondary"}`}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
