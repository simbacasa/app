import { backOnline, membershipNoticeCopy, type MembershipNotice, type NoticeDetails } from "../telegram-membership-copy";
import { communityEmailLanguage } from "./language";
import type { EmailDesign, EmailLanguage, EmailScenario } from "./render";

const publishingScenarios: Partial<Record<MembershipNotice, EmailScenario>> = {
  ending: "membership-ending",
  ended: "membership-ended-posts",
  graceReminder: "posts-grace",
  hidden: "posts-paused",
  reactivated: "membership-reactivated",
  restored: "posts-restored",
  recovered: "renewal-recovered",
  continued: "membership-continued",
  founding: "launch-ending",
  transition: "launch-ended",
  combinedOffer: "reactivated-combined-offer",
  combinedSearch: "reactivated-combined-search",
};

export function publishingEmailScenario(kind: MembershipNotice) {
  return publishingScenarios[kind];
}

export function publishingEmailPayload(kind: MembershipNotice, details: NoticeDetails | undefined,
  siteUrl: (path: string) => string, delayedRestoration = false, receipt?: string) {
  const scenario = publishingEmailScenario(kind);
  const variant = (locale: EmailLanguage) => {
    const de = locale === "de";
    const copy = membershipNoticeCopy(kind, de, details);
    const action = new URL(siteUrl(copy.path));
    if (de) action.searchParams.set("lang", "de");
    return { subject: copy.heading, text: `${publishingEmailBody(kind, de, details, delayedRestoration)}${receipt ? `\n\n${receipt}` : ""}\n\n${action.href}`,
      actionUrl: action.href };
  };
  const locale = communityEmailLanguage;
  const selected = variant(locale);
  const design: EmailDesign | undefined = scenario ? {
    scenario, locale, actionUrl: selected.actionUrl,
  } : undefined;
  return { subject: selected.subject, text: selected.text, design };
}

/** Email has its own editorial copy. Telegram wording stays in telegram-membership-copy. */
export function publishingEmailBody(kind: MembershipNotice, de: boolean, details: NoticeDetails = {}, delayedRestoration = false) {
  const count = details.count ?? 0;
  const format = (value?: string) => value && new Intl.DateTimeFormat(de ? "de-DE" : "en-GB", {
    dateStyle: "long", timeZone: "Europe/Berlin",
  }).format(new Date(value));
  const end = format(details.end);
  const grace = format(details.grace);
  const community = de ? "Du bleibst Teil unserer Community." : "You’re still part of the SimbaCasa community.";
  const posts = de
    ? (count === 1 ? "Einer deiner Beiträge bleibt" : count > 1 ? `${count} deiner Beiträge bleiben` : "Deine Beiträge bleiben")
    : (count === 1 ? "One of your posts stays" : count > 1 ? `${count} of your posts stay` : "Your posts stay");
  const visible = grace ? `${posts} ${de ? "bis zum" : "online until"} ${grace}${de ? " online" : ""}.` : "";
  const renew = details.unpaid
    ? (de ? "Deine Zahlung ist noch offen. Prüfe bis dahin bitte deine Zahlungsdaten." : "Your payment hasn’t gone through yet. Please check your payment details before then.")
    : (de ? "Mit einer neuen Mitgliedschaft bleiben sie auch danach sichtbar." : "Renew your membership to keep your posts up after that.");
  const activation = de ? "Deine Mitgliedschaft ist wieder aktiv." : "Your membership is active again.";
  const join = (...parts: string[]) => parts.filter(Boolean).join(" ");
  switch (kind) {
    case "ending": return join(end ? (de ? `Deine Mitgliedschaft endet am ${end}.` : `Your membership ends on ${end}.`) : "", visible, community);
    case "ended": return join(de ? "Für neue Beiträge brauchst du eine aktive Mitgliedschaft." : "New posts need an active membership.", visible, community);
    case "graceReminder": return join(visible, renew, community);
    case "hidden": return join(
      de ? (count === 1 ? "Wir haben einen deiner Beiträge ausgeblendet. Er bleibt gespeichert." : `Wir haben ${count} deiner Beiträge ausgeblendet. Sie bleiben gespeichert.`)
        : (count === 1 ? "We’ve hidden one of your posts and saved it for you." : `We’ve hidden ${count} of your posts and saved them for you.`),
      de ? `Mit einer aktiven Mitgliedschaft ${count === 1 ? "kann er" : "können sie"} wieder online gehen, wenn die Termine noch passen.`
        : `${count === 1 ? "It" : "They"} can go back online when you renew your membership, as long as the dates still work.`,
      community);
    case "reactivated": return join(activation, de ? "Du kannst wieder ein Zuhause anbieten oder eine Suche veröffentlichen." : "You can share a home or post a search again.");
    case "restored": return join(delayedRestoration ? "" : activation, de
      ? (count === 1 ? "Einer deiner Beiträge ist wieder online." : `${count} deiner Beiträge sind wieder online.`)
      : (count === 1 ? "One of your posts is back online." : `${count} of your posts are back online.`));
    case "recovered": return (de ? "Deine Zahlung ist eingegangen und deine Mitgliedschaft läuft weiter." : "Your payment went through and your membership continues.") + backOnline(de, count);
    case "combinedOffer": return join(activation, de ? "Dein Wohnangebot ist jetzt auf dem NoticeGlobe." : "Your home offer is now on the NoticeGlobe.") + (details.title ? `\n\n${details.title}` : "");
    case "combinedSearch": return join(activation, de ? "Deine Wohnungssuche ist jetzt auf dem NoticeGlobe." : "Your home search is now on the NoticeGlobe.");
    default: return membershipNoticeCopy(kind, de, details).body;
  }
}
