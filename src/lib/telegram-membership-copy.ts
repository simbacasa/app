export type MembershipNotice =
  "paid" | "cancelled" | "failed" | "ending" | "ended" | "graceReminder" | "hidden" | "reactivated" | "restored"
  | "recovered" | "continued"
  | "founding" | "transition" | "combinedOffer" | "combinedSearch" | "feedback";

/** `unpaid`: the renewal payment failed, so the membership can still continue once it goes through. */
export type NoticeDetails = { id?: number; title?: string; end?: string; grace?: string; count?: number; unpaid?: boolean };

/** " One of your posts is back online.", or nothing when no post was paused. */
export function backOnline(de: boolean, count = 0) {
  if (!count) return "";
  if (de) return count === 1 ? " Einer deiner Beiträge ist wieder online." : ` ${count} deiner Beiträge sind wieder online.`;
  return count === 1 ? " One of your posts is back online." : ` ${count} of your posts are back online.`;
}

export function membershipNoticeCopy(kind: MembershipNotice, de: boolean, d: NoticeDetails = {}) {
  const format = (value?: string) => value ? new Intl.DateTimeFormat(de ? "de-DE" : "en-GB", {
    dateStyle: "long", timeZone: "Europe/Berlin",
  }).format(new Date(value)) : "";
  const end = format(d.end);
  const grace = format(d.grace);
  const posts = de ? "Meine Beiträge" : "My posts";
  const membership = de ? "Meine Mitgliedschaft" : "My membership";
  const explore = de ? "Mitgliedschaft entdecken" : "Explore membership";
  const byKind: Record<MembershipNotice, [string, string, string, string]> = {
    paid: [de ? "Danke für deinen Beitrag! 🦁" : "Thanks for your roar! 🦁",
      de ? "Deine Mitgliedschaft ist aktiv. Du kannst jetzt ein Zuhause anbieten oder eine Suche veröffentlichen."
        : "Your membership is active. You're ready to share a home or post a search.", membership, "/profile/membership"],
    cancelled: [de ? "Bis bald! 🦁" : "See you around! 🦁",
      de ? `Deine Mitgliedschaft endet am ${end}. Du bleibst Teil unserer Community und kannst jederzeit zurückkommen.${grace ? ` Deine bezahlten Beiträge bleiben bis zum ${grace} online.` : ""}`
        : `Your membership will end on ${end}. You're still part of the community, and you can come back whenever you like.${grace ? ` Your paid posts will stay online until ${grace}.` : ""}`, membership, "/profile/membership"],
    failed: [de ? "Ein kleiner Schluckauf." : "A little hiccup.",
      de ? "Die Zahlung für deine Mitgliedschaft ist fehlgeschlagen. Hier kannst du deine Zahlungsdaten prüfen. Du bleibst Teil unserer Community."
        : "Your membership payment didn't go through. You can check your payment details here. You're still part of the community.", membership, "/profile/membership"],
    ending: [de ? "Ein kurzer Hinweis." : "A little heads-up.",
      de ? `Deine Mitgliedschaft endet am ${end}. Deine bezahlten Beiträge bleiben bis zum ${grace} online. Du bleibst Teil unserer Community.`
        : `Your membership ends on ${end}. Your paid posts will stay online until ${grace}. You're still part of the community.`, membership, "/profile/membership"],
    ended: [de ? "Deine Mitgliedschaft ist beendet." : "Your membership has ended.",
      de ? `Für neue Beiträge brauchst du eine aktive Mitgliedschaft.${d.count ? ` Deine bezahlten Beiträge bleiben bis zum ${grace} online.` : ""} Du bleibst Teil unserer Community. 🦁`
        : `New posts need an active membership.${d.count ? ` Your paid posts stay online until ${grace}.` : ""} You're still part of the community. 🦁`, membership, "/profile/membership"],
    graceReminder: [de ? "Deine Beiträge sind noch online." : "Your posts are still online.",
      d.unpaid
        ? (de ? `Deine Zahlung ist noch offen. Deine Beiträge bleiben bis zum ${grace} online. Prüfe bis dahin bitte deine Zahlungsdaten.`
          : `Your payment hasn't gone through yet. Your posts stay online until ${grace}. Please check your payment details before then.`)
        : (de ? `Deine Beiträge bleiben bis zum ${grace} online. Mit einer neuen Mitgliedschaft bleiben sie auch danach sichtbar.`
          : `Your posts stay online until ${grace}. Renew your membership to keep them up after that.`), membership, "/profile/membership"],
    hidden: [de ? "Deine Beiträge machen eine kleine Pause." : "Your posts are taking a little break.",
      de ? `Wir haben ${d.count === 1 ? "einen" : d.count} deiner Beiträge pausiert und für dich gespeichert. ${d.unpaid ? "Sobald deine Zahlung eingegangen ist," : "Mit einer aktiven Mitgliedschaft"} ${d.count === 1 ? "kann er" : "können sie"} wieder online gehen, wenn die Termine noch passen.`
        : `We've paused ${d.count === 1 ? "one" : d.count} of your posts and saved ${d.count === 1 ? "it" : "them"} for you. ${d.count === 1 ? "It" : "They"} can go back online ${d.unpaid ? "once your payment goes through" : "when you renew your membership"}, as long as the dates still work.`, posts, "/my-listings"],
    reactivated: [de ? "Willkommen zurück! 🦁" : "Welcome back! 🦁",
      de ? "Deine Mitgliedschaft ist wieder aktiv. Du kannst wieder ein Zuhause anbieten oder eine Suche veröffentlichen." : "Your membership is active again. You can share a home or post a search.", membership, "/profile/membership"],
    restored: [de ? "Willkommen zurück! 🦁" : "Welcome back! 🦁",
      de ? (d.count === 1 ? "Deine Mitgliedschaft ist wieder aktiv und einer deiner Beiträge ist wieder online."
        : `Deine Mitgliedschaft ist wieder aktiv und ${d.count} deiner Beiträge sind wieder online.`)
        : (d.count === 1 ? "Your membership is active again and one of your posts is back online."
          : `Your membership is active again and your ${d.count} posts are back online.`), posts, "/my-listings"],
    recovered: [de ? "Alles wieder gut! 🦁" : "All sorted! 🦁",
      (de ? "Deine Zahlung ist eingegangen und deine Mitgliedschaft läuft weiter." : "Your payment went through and your membership continues.") + backOnline(de, d.count),
      membership, "/profile/membership"],
    continued: [de ? "Schön, dass du bleibst! 🦁" : "Glad you're staying! 🦁",
      de ? "Deine Kündigung ist zurückgenommen. Deine Mitgliedschaft läuft ganz normal weiter." : "Your cancellation is withdrawn. Your membership continues as before.", membership, "/profile/membership"],
    founding: [de ? "Ein neues Kapitel für SimbaCasa ☀️" : "A new chapter for SimbaCasa ☀️",
      de ? `Danke, dass du in unseren ersten sechs Wochen dabei warst! Ab dem ${end} brauchst du für neue Beiträge eine Jahresmitgliedschaft ab 20 €. Deine bereits veröffentlichten Launch-Beiträge bleiben kostenlos. Du kannst weiterhin stöbern und als verifiziertes Mitglied Kontakt aufnehmen.`
        : `Thanks for being part of our first six weeks! From ${end}, new posts will need an annual membership from €20. The posts you've already published during our launch stay free. You can still browse and connect without a membership.`, explore, "/membership"],
    transition: [de ? "Auf das nächste Kapitel! ☀️" : "Here's to the next chapter! ☀️",
      de ? "Die kostenlose Phase für neue Beiträge ist vorbei. Du kannst weiterhin stöbern und andere Mitglieder kontaktieren."
        : "The free publishing period has ended. You can still browse and contact members without a publishing membership.", de ? "Wie es weitergeht" : "What's next", "/membership"],
    combinedOffer: [de ? "Danke für deinen Beitrag! 🦁" : "Thanks for your roar! 🦁",
      (de ? "Deine Mitgliedschaft ist aktiv und dein Zuhause ist auf dem NoticeGlobe!" : "Your membership is active and your home is on the NoticeGlobe!")
        + (d.title ? `\n\n${d.title}` : ""), de ? "Meinen Beitrag ansehen" : "View my post", `/listing/${d.id}`],
    combinedSearch: [de ? "Danke für deinen Beitrag! 🦁" : "Thanks for your roar! 🦁",
      de ? "Deine Mitgliedschaft ist aktiv und deine Suche ist online!" : "Your membership is active and your search is out there!",
      de ? "Meine Suche ansehen" : "View my search", `/requests/${d.id}`],
    feedback: [de ? "Wie war dein Aufenthalt?" : "How was your stay?",
      de ? "Dein Feedback bleibt zwischen dir und dem SimbaCasa-Team." : "Your feedback stays between you and the SimbaCasa team.",
      de ? "Feedback geben" : "Share feedback", `/stays/${d.id}/feedback`],
  };
  const [heading, body, button, path] = byKind[kind];
  return { heading, body, button, path };
}
