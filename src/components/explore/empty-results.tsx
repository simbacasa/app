import { ExploreLink } from "./updates";
import { ExploreAllPlacesLink } from "./all-places-link";
import type { ReactNode } from "react";
import { MyPostsAnimation } from "@/app/my-posts/my-posts-animation";
import { PublishingQuickStart } from "@/components/publishing-quick-start";
import { explorePublishingCopy } from "@/lib/explore-copy";
import { exploreHref } from "@/lib/explore-href";

export function ExploreEmptyResults({ tab, city, locale, resetHref, prefill, illustration }: {
  tab: "homes" | "people";
  city: string;
  locale: "en" | "de";
  resetHref?: string;
  prefill: string;
  illustration: ReactNode;
}) {
  const de = locale === "de";
  const homes = tab === "homes";
  if (resetHref) return (
    <section className="mt-4 max-w-md space-y-3">
      <MyPostsAnimation kind="search" compact />
      <h2 className="explore-lit v6-h2 text-petrol">{de ? "Noch keine passenden Ergebnisse." : "Nothing matching your search just yet."}</h2>
      <div className="flex flex-wrap items-center gap-4">
        <ExploreLink href={resetHref} className="btn btn-secondary">{de ? "Filter zurücksetzen" : "Reset filters"}</ExploreLink>
        {/* Computers have this above the results. */}
        <div className="ml-1 md:hidden"><PublishingQuickStart kind={homes ? "search" : "offer"} locale={locale} prefill={prefill} accent className="explore-publish min-h-11 gap-1 px-4">
          <span aria-hidden="true">+</span>{explorePublishingCopy[locale][homes ? "search" : "offer"]}
        </PublishingQuickStart></div>
      </div>
    </section>
  );

  const title = homes
    ? (city ? (de ? `In ${city} werden noch keine Wohnungen angeboten.` : `No homes shared in ${city} yet.`)
      : (de ? "Es werden noch keine Wohnungen angeboten." : "No homes shared yet."))
    : (city ? (de ? `In ${city} sucht noch niemand ein Zuhause.` : `No home seekers in ${city} yet.`)
      : (de ? "Noch keine Wohnungsgesuche." : "No home seekers yet."));
  return (
    <section className="mt-4 max-w-md space-y-3">
      <h2 className="explore-lit v6-h2 text-petrol [overflow-wrap:anywhere]">{title}</h2>
      <p className="text-sm text-ink-muted">{homes
        ? (de ? "Erzähl der Community, wonach du suchst." : "Let the community know what you're looking for.")
        : (de ? "Du hast Platz für jemanden? Sag der Community Bescheid." : "Have a place to share? Let the community know.")}</p>
      <div className="flex flex-wrap gap-3">
        <PublishingQuickStart kind={homes ? "search" : "offer"} locale={locale} prefill={prefill} className="btn btn-primary">
          {homes ? (de ? "Wohnungsgesuch erstellen" : "Post your search") : (de ? "Dein Zuhause teilen" : "Post your home")}
        </PublishingQuickStart>
        {city && <ExploreAllPlacesLink href={exploreHref(tab, new URLSearchParams(de ? { lang: "de" } : {}))} className="btn btn-secondary">
          {homes ? (de ? "Alle Angebote ansehen" : "See all homes") : (de ? "Alle Gesuche ansehen" : "See all searches")}
        </ExploreAllPlacesLink>}
      </div>
      {illustration && <div className="max-w-sm">{illustration}</div>}
    </section>
  );
}
