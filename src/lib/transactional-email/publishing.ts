import { membershipNoticeCopy, type MembershipNotice, type NoticeDetails } from "../telegram-membership-copy";
import { bilingualDelivery, communityLanguage, isContractualEmail } from "./language";
import type { EmailDesign, EmailLanguage, EmailScenario } from "./render";

const publishingScenarios: Partial<Record<MembershipNotice, EmailScenario>> = {
  ending: "membership-ending",
  ended: "membership-ended-posts",
  graceReminder: "posts-grace",
  hidden: "posts-paused",
  reactivated: "membership-reactivated",
  restored: "posts-restored",
  combinedOffer: "reactivated-combined-offer",
  combinedSearch: "reactivated-combined-search",
};

export function publishingEmailScenario(kind: MembershipNotice) {
  return publishingScenarios[kind];
}

export function publishingEmailPayload(kind: MembershipNotice, details: NoticeDetails | undefined,
  siteUrl: (path: string) => string, delayedRestoration = false) {
  const scenario = publishingEmailScenario(kind);
  const variant = (locale: EmailLanguage) => {
    const de = locale === "de";
    const copy = membershipNoticeCopy(kind, de, details);
    const action = new URL(siteUrl(copy.path));
    if (de) action.searchParams.set("lang", "de");
    return { subject: copy.heading, text: `${publishingEmailBody(kind, de, details, delayedRestoration)}\n\n${action.href}`,
      actionUrl: action.href };
  };
  const english = variant(communityLanguage);
  const design: EmailDesign | undefined = scenario ? {
    scenario, locale: communityLanguage, actionUrl: english.actionUrl,
    ...(isContractualEmail(scenario) ? { delivery: bilingualDelivery(variant) } : {}),
  } : undefined;
  return { subject: english.subject, text: english.text, design };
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
    ? (count === 1 ? "Einer deiner Beiträge bleibt" : count > 1 ? `${count} deiner Beiträge bleiben` : "Deine betroffenen Beiträge bleiben")
    : (count === 1 ? "One of your posts stays" : count > 1 ? `${count} of your posts stay` : "Your affected posts stay");
  const visible = grace ? `${posts} ${de ? "bis zum" : "online until"} ${grace}${de ? " online" : ""}.` : "";
  const reactivate = de ? "Du kannst deine Mitgliedschaft zum Veröffentlichen wieder aktivieren." : "You can reactivate your publishing membership.";
  const activation = de ? "Deine Mitgliedschaft zum Veröffentlichen ist wieder aktiv." : "Your publishing membership is active again.";
  const join = (...parts: string[]) => parts.filter(Boolean).join(" ");
  switch (kind) {
    case "ending": return join(end ? (de ? `Deine Mitgliedschaft zum Veröffentlichen endet am ${end}.` : `Your publishing membership ends on ${end}.`) : "", visible, community);
    case "ended": return join(de ? "Für neue Beiträge brauchst du eine aktive Mitgliedschaft zum Veröffentlichen." : "New posts require an active publishing membership.", visible, community);
    case "graceReminder": return join(visible, reactivate, community);
    case "hidden": return join(
      de ? (count === 1 ? "Wir haben einen deiner Beiträge pausiert. Er bleibt gespeichert." : `Wir haben ${count} deiner Beiträge pausiert. Sie bleiben gespeichert.`)
        : (count === 1 ? "We paused one of your posts. It’s saved." : `We paused ${count} of your posts. They’re saved.`),
      de ? "Mit einer aktiven Mitgliedschaft können sie wieder online gehen, sofern die Termine noch passen."
        : "With an active publishing membership, eligible posts can go back online if the dates still fit.",
      community);
    case "reactivated": return join(activation, de ? "Du kannst wieder ein Zuhause anbieten oder eine Suche veröffentlichen." : "You can share a home or post a search again.");
    case "restored": return join(delayedRestoration ? "" : activation, de
      ? (count === 1 ? "Einer deiner Beiträge ist wieder online." : `${count} deiner Beiträge sind wieder online.`)
      : (count === 1 ? "One of your posts is back online." : `${count} of your posts are back online.`));
    case "combinedOffer": return join(activation, de ? "Dein Wohnangebot ist jetzt auf dem NoticeGlobe." : "Your home offer is now on the NoticeGlobe.") + (details.title ? `\n\n${details.title}` : "");
    case "combinedSearch": return join(activation, de ? "Deine Wohnungssuche ist jetzt auf dem NoticeGlobe." : "Your home search is now on the NoticeGlobe.");
    default: return membershipNoticeCopy(kind, de, details).body;
  }
}
