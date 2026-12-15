"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import localFont from "next/font/local";
import Image from "next/image";
import publicationTitle from "./lettering/publication.png";
import connectionTitle from "./lettering/connection.png";
import welcomeTitle from "./lettering/welcome.png";
import { ApplicationTransmission } from "@/components/v6/application-transmission";
import { MembershipCelebration } from "@/components/v6/membership-celebration";
import { CompletionBanner, CompletionBody } from "@/components/v6/completion-banner";
import { TelevisionInterruption } from "@/components/v6/television-interruption";
import { TelevisionPattern } from "@/components/v6/television-pattern";
import { TelevisionLoading } from "@/components/v6/television-loading";
import { WindowTitleBar } from "@/components/v6/window-title-bar";
import { LoadingScreen } from "@/components/v6/loading-screen";
import { IdCheckForm } from "@/components/id-check-form";
import { RetroError } from "@/components/v6/retro-error";
import { explorePublishingCopy } from "@/lib/explore-copy";
import styles from "./review.module.css";

const cinema = localFont({ src: "./cinema.woff", preload: false });
const play = localFont({ src: "./play.woff", preload: false });
const signal = localFont({ src: "../../../components/v6/fonts/signal.woff", preload: false });

const catalogue = [
  ["offer", "Home offer published", "completion", "B", "The slab serifs suit the Noticeboard scene."],
  ["search", "Home search published", "completion", "B", "The same treatment pairs the two publication flows."],
  ["connection-host", "Home sharing confirmed · host", "completion", "B", "The weight holds against the warm landscape."],
  ["connection-guest", "Home sharing confirmed · guest", "completion", "B", "The headline reads comfortably above the two houses."],
  ["approval", "Community approval and ID verification", "completion", "B", "The stronger headline gives the welcome scene a clear focal point."],
  ["submitted", "Application transmission received", "tv", "B", "The even spacing reads quickly across both status lines."],
  ["awaiting", "Application awaiting review", "tv", "B", "The same status stays recognisable once the signal settles."],
  ["ai-offer", "AI processing · home offer", "tv", "B", "A short, chunky caption reads well while tuning."],
  ["ai-search", "AI processing · home search", "tv", "B", "The same caption keeps the two publishing paths consistent."],
  ["editor", "Publishing editor opening", "tv", "B", "The compact pixel letters suit a brief waiting state."],
  ["signal", "No signal · page not found", "tv", "B", "Monospace lettering makes the status and error code easy to scan."],
  ["error", "Temporary interruption", "tv", "B", "The shorter glyph advances help the long status fit."],
  ["offline", "Offline", "tv", "B", "Even spacing helps the connection status read at phone widths."],
  ["hq-error", "Technical error · HQ", "tv", "B", "Use the same caption treatment in every television screen."],
  ["identity", "Identity check · upload", "completion", "A", "Editorial type suits the instructions for a sensitive upload."],
  ["identity-rejected", "Identity check unsuccessful", "completion", "A", "Keep the current hierarchy on the retry path."],
  ["membership", "Membership payment confirmation", "completion", "A", "Keep the confirmation and date in the existing readable text."],
  ["cancellation", "Membership cancellation receipt", "completion", "A", "Keep a familiar heading on a legal acknowledgement."],
  ["withdrawal", "Contract withdrawal receipt", "completion", "A", "Keep the receipt hierarchy consistent with cancellation."],
  ["review-pending", "Home sharing experience awaiting publication", "completion", "A", "Prioritise the publication status and editing information."],
  ["review", "Home sharing experience submitted", "completion", "A", "The existing editorial heading fits the quiet confirmation."],
  ["opening", "Initial application loading", "completion", "A", "The current serif slogan pairs with the running lion and loading bar."],
] as const;

type Screen = (typeof catalogue)[number];
type Style = "A" | "B" | "C" | "D";
const variations: Style[] = ["A", "B", "C"];
const baseline = { A: "Current", B: "Cinematic pixel-serif", C: "Playful pixel lettering", D: "Cinematic masthead lettering" };
const television = { A: "Current", B: "Chunky pixel lettering", C: "Cinematic pixel-serif", D: "Cinematic masthead lettering" };

function Action({ children }: { children: ReactNode }) {
  return <button type="button" className="btn btn-primary">{children}</button>;
}

function MemberWindow({ title, children, padded = false }: { title: string; children: ReactNode; padded?: boolean }) {
  return <div className="member-window border border-petrol-deep bg-background text-ink shadow-[4px_4px_0_var(--color-petrol-deep)]">
    <div className="member-window-interior border-2 border-t-white border-l-white border-r-line-strong border-b-line-strong">
      <WindowTitleBar label={<h2 className="py-1">{title}</h2>} action={
        <button type="button" aria-label="Close dialog" className="btn btn-secondary retro-compact-control !p-0 !min-h-11 !min-w-11 !rounded-none"><svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" className="size-4 shrink-0"><path d="m5 5 10 10M15 5 5 15" /></svg></button>
      } />
      <div data-dialog-body className={padded ? "px-4 py-4 sm:px-5" : "p-0"}>{children}</div>
    </div>
  </div>;
}

function BannerCaption({ scene }: { scene: "publication" | "connection" | "welcome" }) {
  const artwork = { publication: publicationTitle, connection: connectionTitle, welcome: welcomeTitle }[scene];
  return <Image src={artwork} alt="" unoptimized className="inline-block h-[.85em] w-auto max-w-full object-contain align-baseline [image-rendering:pixelated]" />;
}

function Specimen({ id, animate, bannerLettering = false, redesign = false }: { id: Screen[0]; animate: boolean; bannerLettering?: boolean; redesign?: boolean }) {
  switch (id) {
    case "offer":
    case "search": {
      const offer = id === "offer";
      return <MemberWindow title={offer ? "Share your home" : explorePublishingCopy.en.search}>
        <CompletionBanner scene={id} play={animate} previewTitle={bannerLettering ? <BannerCaption scene="publication" /> : undefined} />
        <CompletionBody headline={offer ? "Your home is out there!" : "Your search is out there!"} actions={<>
          <Action>{offer ? "View your post" : "View your search"}</Action>
          <span className="v6-link inline-flex min-h-11 items-center">My Posts</span>
        </>}>
          <p>{offer ? "Your home is now on the SimbaCasa Noticeboard." : "The community can now see what kind of home you're looking for."}</p>
        </CompletionBody>
      </MemberWindow>;
    }
    case "connection-host":
    case "connection-guest": {
      const headline = id === "connection-host" ? "A home shared." : "A home found.";
      return <MemberWindow title={headline}>
        <CompletionBanner scene="connection" play={animate} previewTitle={bannerLettering ? <BannerCaption scene="connection" /> : undefined} />
        <CompletionBody headline={headline} actions={<>
          <Action>Back to your post</Action><span className="v6-link inline-flex min-h-11 items-center">My Posts</span>
        </>}><p>One more connection that makes the world feel a little more like home.</p></CompletionBody>
      </MemberWindow>;
    }
    case "approval":
      return <section className="special-window v6-moment shadow-[3px_3px_0_var(--color-line-strong)]">
        <WindowTitleBar label="Application approved" />
        <CompletionBanner scene="welcome" play={animate} previewTitle={bannerLettering ? <BannerCaption scene="welcome" /> : undefined} />
        <div className="px-5 py-6 sm:p-8">
          <h1 className="v6-h1">You’re in!</h1>
          <p className="mt-3 text-body text-ink-muted">Welcome to SimbaCasa. You can now message other members.</p>
          <button type="button" className="btn btn-primary mt-5">Explore SimbaCasa</button>
          <span className="v6-link mt-3 block">Explore Membership</span>
        </div>
      </section>;
    case "submitted":
    case "awaiting":
      return <ApplicationTransmission previewPlay={id === "submitted" && animate} />;
    case "ai-offer":
    case "ai-search":
    case "editor":
      return <MemberWindow title={id === "ai-search" ? explorePublishingCopy.en.search : "Share your home"} padded>
        <div className="grid content-center" style={{ blockSize: "var(--publishing-entry-height, 22rem)" }}>
          <TelevisionLoading caption={id === "editor" ? "Opening editor..." : undefined} />
        </div>
      </MemberWindow>;
    case "signal":
      return <TelevisionInterruption message="NO SIGNAL" code="ERROR 404" headline="Nothing on this channel."
        actions={<Action>Take me home ›</Action>}>Looks like you&apos;ve taken a little detour. Let&apos;s get you back home.</TelevisionInterruption>;
    case "offline":
      return <TelevisionInterruption message="CONNECTION LOST" headline="A little disconnected."
        actions={<Action>Try again</Action>}>Check your internet connection and give it another try.</TelevisionInterruption>;
    case "error":
    case "hq-error":
      return <TelevisionInterruption message="TECHNICAL DIFFICULTIES" special={id !== "hq-error"}
        headline={id === "error" ? "Temporarily off air." : "A little hiccup."}
        actions={<><Action>Try again</Action><span className="v6-link inline-flex min-h-11 items-center">Back to homepage</span></>}>
        Something didn&apos;t quite go to plan. Give it another try.
      </TelevisionInterruption>;
    case "identity":
    case "identity-rejected":
      return <div className="px-5 pt-6 pb-10 sm:pt-12">
        <h1 className="v6-h1">Identification</h1>
        <p className="mt-3 max-w-prose text-body text-ink-muted">Your ID photo and selfie stay private. Only SimbaCasa admins can see them to check your identity. We don’t share them with other members or publish them on your profile.</p>
        <div className="mt-4">
          {id === "identity-rejected" && <RetroError title="ID check unsuccessful" className="mb-4">
            The admins couldn&apos;t confirm your ID from the last photos. You can send new ones.
          </RetroError>}
          <IdCheckForm backHref="/explore" next="/" />
        </div>
      </div>;
    case "membership":
      if (redesign) return <MembershipCelebration locale="en" periodEnd={new Date("2027-01-14")} renewalAt={new Date("2027-01-14")} cents={1000} play={animate} />;
      return <div className="px-5 pt-4 pb-6 sm:px-8 sm:pt-6">
        <h1 className="v6-display text-petrol">Membership</h1>
        <p className="v6-h2 mt-4 text-petrol">A little from everyone, a better place for all.</p>
        <p role="status" className="mt-5 border-l-4 border-gold bg-gold-tint px-4 py-3 text-pretty text-ink">
          <span className={styles.status}>Thank you!</span> Your membership runs until <strong>14 January 2027</strong>.
        </p>
        <button type="button" className="btn btn-primary mt-5">Manage membership</button>
      </div>;
    case "cancellation":
    case "withdrawal": {
      const withdrawal = id === "withdrawal";
      const receipt = [
        withdrawal ? "Withdrawal" : "Ordinary cancellation",
        "Reference: preview-001", "Name: Demo Member", "Contract: preview-membership",
        "Email: demo@example.invalid", "Received: 2026-12-14T10:00:00.000Z",
        "We’ll check the contract details and effective date.",
      ].join("\n");
      return <MemberWindow title={withdrawal ? "Withdraw from contract" : "Cancel membership"} padded>
        <span className="v6-link mb-1 inline-flex min-h-11 items-center text-sm">Auf Deutsch lesen</span>
        <section role="status">
          <h2 className="v6-h2">Declaration received</h2>
          <p className="mt-3 whitespace-pre-wrap break-words">{receipt}</p>
          <button type="button" className="btn btn-secondary mt-4">Save your declaration</button>
        </section>
        <div className="mt-4"><button type="button" className="btn btn-secondary">‹ Back</button></div>
      </MemberWindow>;
    }
    case "review-pending":
    case "review":
      return <MemberWindow title="Your home-sharing experience" padded>
        <div className="space-y-3">
          <h1 className="v6-h2">Thanks for sharing your experience.</h1>
          <p>Your experience helps us build a community where everyone can feel a little more at home.</p>
          <p role="status">{id === "review" ? "Your experience has been published." : "Your experience is awaiting publication. You can edit it from My Posts until it is published."}</p>
          <Action>My Posts</Action>
        </div>
      </MemberWindow>;
    case "opening":
      return <LoadingScreen />;
  }
}

function fontFor(kind: Screen[2], variation: Style) {
  if (variation === "A" || variation === "D") return undefined;
  if (kind === "tv") return variation === "B" ? signal.style.fontFamily : cinema.style.fontFamily;
  return variation === "B" ? cinema.style.fontFamily : play.style.fontFamily;
}

const completionComparisons = new Set<Screen[0]>(["offer", "search", "connection-host", "connection-guest", "approval"]);

export function ScreenTypeReview({ screen, variation, selection }: { screen?: string; variation?: string; selection?: string }) {
  const [replay, setReplay] = useState(0);
  const screens = catalogue.filter(([id]) => (!screen || screen === id) && (selection !== "masthead" || completionComparisons.has(id)) && (selection !== "membership" || id === "membership"));
  return <main className={styles.review}>
    <h1>Completion and television typography</h1>
    <div className={styles.controls}>
      <a href="/brand-lab/screen-type?palette=pastel&selection=final">Selected screens</a>
      <a href="/brand-lab/screen-type?palette=pastel&selection=membership">Membership comparison</a>
      <button type="button" className="btn btn-secondary" onClick={() => setReplay(value => value + 1)}>Replay animations</button>
    </div>
    {selection === "glyphs" && <section data-specimen="german-glyphs" className={styles.section}>
      <header><h2>German character coverage</h2></header>
      <div className={styles.column}><TelevisionPattern message="Ä Ö Ü ä ö ü ß ẞ" code="ÜBERTRAGUNG EMPFANGEN" /></div>
    </section>}
    {screens.map(([id, title, kind, preferred, reason]) => {
      const selected: Style = kind === "tv" || id === "membership" ? "B" : "A";
      const available: Style[] = selection === "final" ? [selected] : selection === "masthead" ? ["A", "D"] : selection === "membership" ? ["A", "B"] : variations;
      const shown = available.filter(value => !variation || value === variation);
      if (selection === "glyphs") return null;
      return <section key={id} data-specimen={id} className={styles.section}>
        <header><h2>{title}</h2><p>{selection === "final" ? `Selected ${selected}.`
          : selection === "masthead" ? "A remains in use. D is for comparison." : `Preferred ${preferred}. ${reason}`}</p></header>
        <div className={styles.grid} data-layout={selection}>
          {shown.map(value => {
            const redesign = id === "membership" && value === "B" && (selection === "membership" || selection === "final");
            const font = redesign ? undefined : fontFor(kind, value);
            const originalTv = kind === "tv" && value === "A";
            return <div key={value} className={styles.column}>
              <h3>{value} · {redesign ? "Roaring Membership" : (kind === "tv" ? television : baseline)[value]}</h3>
              <div className={styles.specimen} data-type={originalTv ? "tv-original" : font ? kind : undefined} inert style={font ? { "--specimen-font": font } as CSSProperties : undefined}>
                <Specimen key={replay} id={id} animate={replay > 0} bannerLettering={value === "D"} redesign={redesign} />
              </div>
            </div>;
          })}
        </div>
      </section>;
    })}
  </main>;
}
