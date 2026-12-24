export type MembershipNotice =
  "paid" | "cancelled" | "failed" | "ending" | "ended" | "graceReminder" | "hidden" | "reactivated" | "restored"
  | "founding" | "cutoff" | "protected" | "transition" | "combinedOffer" | "combinedSearch" | "feedback";

export type NoticeDetails = { id?: number; title?: string; end?: string; grace?: string; count?: number };

export function membershipNoticeCopy(kind: MembershipNotice, de: boolean, d: NoticeDetails = {}) {
  const format = (value?: string) => value ? new Intl.DateTimeFormat(de ? "de-DE" : "en-GB", {
    dateStyle: "long", timeZone: "Europe/Berlin",
  }).format(new Date(value)) : "";
  const end = format(d.end);
  const grace = format(d.grace);
  const posts = de ? "Meine Beiträge" : "My posts";
  const membership = de ? "Meine Mitgliedschaft" : "My membership";
  const application = de ? "Meine Bewerbung" : "My application";
  const explore = de ? "Mitgliedschaft entdecken" : "Explore membership";
  const byKind: Record<MembershipNotice, [string, string, string, string]> = {
    paid: [de ? "Danke für deinen Beitrag! 🦁" : "Thanks for your roar! 🦁",
      de ? "Deine Mitgliedschaft ist aktiv. Du kannst jetzt ein Zuhause anbieten oder eine Suche veröffentlichen."
        : "Your membership is active. You're ready to share a home or post a search.", membership, "/profile/membership"],
    cancelled: [de ? "Bis bald! 🦁" : "See you around! 🦁",
      de ? `Deine Mitgliedschaft endet am ${end}. Du bleibst Teil unserer Community und kannst jederzeit zurückkommen.${grace ? ` Deine betroffenen Beiträge bleiben bis zum ${grace} online.` : ""}`
        : `Your membership will end on ${end}. You're still part of the community, and you can come back whenever you like.${grace ? ` Your affected paid posts will stay online until ${grace}.` : ""}`, membership, "/profile/membership"],
    failed: [de ? "Ein kleiner Schluckauf." : "A little hiccup.",
      de ? "Die Zahlung für deine Mitgliedschaft ist fehlgeschlagen. Hier kannst du deine Zahlungsdaten prüfen. Dein verifizierter Community-Zugang bleibt bestehen."
        : "Your membership payment didn't go through. You can check your payment details here. Your verified community access continues.", membership, "/profile/membership"],
    ending: [de ? "Ein kurzer Hinweis." : "A little heads-up.",
      de ? `Deine Mitgliedschaft endet am ${end}. Deine betroffenen Beiträge bleiben bis zum ${grace} online. Dein verifizierter Community-Zugang bleibt bestehen.`
        : `Your membership ends on ${end}. Your affected paid posts will stay online until ${grace}. Your verified community access continues.`, membership, "/profile/membership"],
    ended: [de ? "Deine Mitgliedschaft ist beendet." : "Your membership has ended.",
      de ? `Für neue Beiträge brauchst du eine aktive Mitgliedschaft.${d.count ? ` Deine betroffenen Beiträge bleiben bis zum ${grace} online.` : ""} Dein verifizierter Community-Zugang bleibt bestehen. 🦁`
        : `New posts need an active membership.${d.count ? ` Your affected posts stay online until ${grace}.` : ""} Your verified community access continues. 🦁`, membership, "/profile/membership"],
    graceReminder: [de ? "Deine Beiträge sind noch online." : "Your posts are still online.",
      de ? `Deine betroffenen Beiträge bleiben bis zum ${grace} sichtbar. Du kannst deine Jahresmitgliedschaft vorher wieder aktivieren. Dein verifizierter Community-Zugang bleibt bestehen.`
        : `Your affected posts stay visible until ${grace}. You can reactivate your annual membership before then. Your verified community access continues.`, membership, "/profile/membership"],
    hidden: [de ? "Deine Beiträge machen eine kleine Pause." : "Your posts are taking a little break.",
      de ? `Wir haben ${d.count} deiner Beiträge pausiert. Sie bleiben gespeichert und können wieder online gehen, sobald deine Mitgliedschaft aktiv ist und die Termine noch passen. Dein verifizierter Community-Zugang bleibt bestehen.`
        : (d.count === 1
          ? "We've paused 1 of your posts. It's saved and can go back online when your membership is active and the dates are still valid. Your verified community access continues."
          : `We've paused ${d.count} of your posts. They're saved and can go back online when your membership is active and the dates are still valid.`), posts, "/my-listings"],
    reactivated: [de ? "Willkommen zurück! 🦁" : "Welcome back! 🦁",
      de ? "Deine Mitgliedschaft zum Veröffentlichen ist wieder aktiv. Dein verifizierter Community-Zugang besteht weiter." : "Your publishing membership is active again. Your verified community access continues.", membership, "/profile/membership"],
    restored: [de ? "Willkommen zurück! 🦁" : "Welcome back! 🦁",
      de ? (d.count === 1 ? "Deine Mitgliedschaft ist wieder aktiv und einer deiner Beiträge ist wieder online. Dein verifizierter Community-Zugang besteht weiter."
        : `Deine Mitgliedschaft ist wieder aktiv und ${d.count} deiner Beiträge sind wieder online. Dein verifizierter Community-Zugang besteht weiter.`)
        : (d.count === 1 ? "Your membership is active again and one of your posts is back online. Your verified community access continues."
          : `Your membership is active again and your ${d.count} posts are back online. Your verified community access continues.`), posts, "/my-listings"],
    founding: [de ? "Ein neues Kapitel für SimbaCasa ☀️" : "A new chapter for SimbaCasa ☀️",
      de ? `Danke, dass du in unseren ersten sechs Wochen dabei warst! Ab dem ${end} brauchst du für neue Beiträge eine Jahresmitgliedschaft ab 20 €. Deine bereits veröffentlichten Launch-Beiträge bleiben kostenlos. Du kannst weiterhin stöbern und als verifiziertes Mitglied Kontakt aufnehmen.`
        : `Thanks for being part of our first six weeks! From ${end}, new posts will need an annual membership from €20. The posts you've already published during our launch stay free. You can still browse and connect without a membership.`, explore, "/membership"],
    cutoff: [de ? `Unsere kostenlose Startphase endet am ${end}.` : `Our free launch ends on ${end}.`,
      de ? "Reiche bis dahin deine vollständige Bewerbung ein. Dann entfällt dein Beitrittsbeitrag auch bei einer späteren Zusage."
        : "Submit your completed application before then and your joining contribution stays free, even if we approve you later.", application, "/join"],
    protected: [de ? "Dein kostenloser Beitritt ist gesichert." : "Your free joining eligibility is protected.",
      de ? "Deine vollständige Bewerbung ist rechtzeitig eingegangen. Auch bei einer späteren Zusage fällt kein Beitrittsbeitrag an."
        : "We received your completed application in time. Your joining contribution stays free even if we approve you later.", application, "/join"],
    transition: [de ? "Auf das nächste Kapitel! ☀️" : "Here's to the next chapter! ☀️",
      de ? "Unsere kostenlose Startphase ist vorbei. Danke, dass du dabei warst."
        : "Our free launch has come to an end. Thanks for being part of it.", de ? "Wie es weitergeht" : "What's next", "/membership"],
    combinedOffer: [de ? "Danke für deinen Beitrag! 🦁" : "Thanks for your roar! 🦁",
      (de ? "Deine Mitgliedschaft ist aktiv und dein Zuhause ist am Schwarzen Brett!" : "Your membership is active and your home is on the Noticeboard!")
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
