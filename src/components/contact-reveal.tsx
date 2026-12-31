"use client";

import { homeSharingGuideHref } from "@/lib/home-sharing-guide";
import { contactCopy, telegramPostContactUrl } from "@/lib/contact-copy";
import { contactGateHref, searchContactGateHref } from "@/lib/member-gate";
import { RetroError } from "@/components/v6/retro-error";
import { TelegramIcon } from "@/components/v6/telegram-icon";
import { useState, type MouseEvent, type ReactNode } from "react";
import Link from "next/link";
import type { RevealedContact } from "@/lib/contact";

type ContactSource = { listingId: number; kind?: "offer" | "search" } | { memberId: string; kind: "profile" };

export function ContactReveal(props: ContactSource & {
  contactName?: string | null;
  actionLabel?: string;
  overview?: boolean;
  fullWidth?: boolean;
  locale?: keyof typeof contactCopy;
  supportingText?: string;
  welcomeStyle?: boolean;
  available?: boolean;
  /** A second button that stands next to this one, such as "Save". */
  beside?: ReactNode;
  signedIn: boolean;
  member: boolean;
  onboardingAccepted: boolean;
  idCheckStatus: "none" | "submitted" | "verified" | "rejected";
}) {
  const { contactName, overview, fullWidth, locale = "en", supportingText, welcomeStyle, available = true, beside,
    signedIn, member, onboardingAccepted, idCheckStatus } = props;
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [missingContact, setMissingContact] = useState(false);
  const copy = contactCopy[locale];
  const buttonLabel = props.actionLabel ?? (welcomeStyle ? copy.getInTouch : copy.contact(contactName?.trim().split(/\s+/)[0] ?? ""));
  const destination = props.kind === "profile" ? `/members/${encodeURIComponent(props.memberId)}`
    : props.kind === "search" ? `/requests/${props.listingId}` : `/listing/${props.listingId}`;
  const next = new URLSearchParams({ next: destination });
  const buttonClass = `btn ${welcomeStyle ? "home-welcome-action !min-h-12" : "min-h-11"} max-w-full whitespace-normal text-center [overflow-wrap:anywhere] ${overview
    ? "btn-secondary px-2 py-1 text-sm leading-tight" : `btn-primary ${fullWidth && !beside ? "w-full" : ""}`}`;
  const buttonRow = beside ? "flex flex-wrap items-center justify-center gap-2" : "contents";
  const gate = !signedIn
    ? props.kind === "profile" ? `/sign-in?${next}`
      : props.kind === "search" ? searchContactGateHref(props.listingId) : contactGateHref(props.listingId)
    : !member || !onboardingAccepted ? `/join?${next}`
      : idCheckStatus !== "verified" ? `/verify?${next}` : null;

  if (welcomeStyle && (!available || missingContact)) return <>
    <p className="text-sm text-ink-muted">{copy.detailsUnavailable}</p>{beside && <div className="flex justify-center [&>*]:mt-3">{beside}</div>}
  </>;

  if (!available) return fullWidth ? (
    <div className="space-y-1 border border-line bg-surface px-3 py-2 text-sm">
      <p className="font-semibold text-petrol">{copy.unavailable}</p>
      <p className="text-ink-muted">{copy.missingUsername}</p>
    </div>
  ) : <p className="text-sm text-ink-muted">{copy.missingUsername}</p>;

  if (gate && signedIn) {
    const localized = locale === "de" ? `${destination}?lang=de` : destination;
    return <div className={buttonRow}><Link href={`/join?${new URLSearchParams({ next: localized, ...(locale === "de" ? { lang: "de" } : {}) })}`}
      data-verification-contact={localized} prefetch={false} className={buttonClass}>{buttonLabel}</Link>{beside}</div>;
  }

  if (gate) {
    const message = !signedIn ? "Members say hello on Telegram."
      : !member || !onboardingAccepted ? "Finish setting up your account to message other members."
        : idCheckStatus === "submitted" ? "Your ID check is pending. We’ll let you know on Telegram when it’s reviewed."
          : "Verify your ID for free to message this member.";
    const gateLabel = !signedIn ? "Sign in to say hello" : !member || !onboardingAccepted ? "Continue setup"
      : idCheckStatus === "submitted" ? "View verification status" : "Verify your ID";
    return <div className="space-y-2">
      {!overview && <p className="text-sm text-ink-muted">{message}</p>}
      <Link href={gate} className={buttonClass}>{gateLabel}</Link>
    </div>;
  }

  const icon = <TelegramIcon className={overview || welcomeStyle ? "shrink-0 text-petrol" : "shrink-0 text-gold"} />;

  async function openContact(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    if (loading) return;

    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api${destination.replace(/^\/listing\//, "/listings/")}/contact`, { method: "POST" });
      if (response.status === 409) {
        if (welcomeStyle) setMissingContact(true);
        else setError(copy.missingUsername);
        return;
      }

      const body = await response.json() as { error?: string } & Partial<RevealedContact>;
      if (!response.ok) {
        setError(body.error ?? copy.openError);
        return;
      }

      const channel = body.channels?.find(({ method }) => method === "telegram");
      if (!channel) {
        if (welcomeStyle) setMissingContact(true);
        else setError(copy.missingUsername);
        return;
      }

      // Navigate in this tab after the authorised lookup, without relying on a popup.
      const chatUrl = props.kind === "profile" ? channel.url : telegramPostContactUrl({
        chatUrl: channel.url,
        kind: props.kind ?? "offer",
        recipientName: body.hostName,
        postUrl: new URL(destination, window.location.origin).href,
        locale,
      });
      window.location.assign(chatUrl);
    } catch {
      setError(copy.openError);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-w-0 space-y-2">
      <div className={buttonRow}>
        <button type="button" onClick={openContact} disabled={loading} aria-busy={loading}
          className={`relative z-10 ${buttonClass}`}>
          {icon}{buttonLabel}
        </button>
        {beside}
      </div>
      {supportingText && <p className={`text-sm text-ink-soft ${fullWidth ? "text-center italic" : ""}`}>{supportingText}</p>}
      {welcomeStyle && !overview && (
        <Link className="v6-link block py-1 text-xs text-ink-muted"
          href={`${homeSharingGuideHref(locale)}#when-something-doesnt-feel-right`}>
          {locale === "de" ? "Hinweise zur Kontaktaufnahme" : "Tips before getting in touch"}
        </Link>
      )}
      {error && <RetroError>{error}</RetroError>}
    </div>
  );
}
