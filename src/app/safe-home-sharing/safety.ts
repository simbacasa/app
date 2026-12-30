export const safety = {
  en: {
    trust: "Trust goes both ways.",
    safeguards: [
      "SimbaCasa reviews applications before approving members.",
      "Every member verifies their identity before they can see posts or contact anyone.",
      "Public previews keep member details and exact addresses private. Share an address privately when arranging a viewing.",
    ],
    rules: "Read our House Rules",
    reportingLink: "How to report a concern",
    limitation: "An identity check helps you know who you’re speaking to. It doesn’t verify the home, the right to let it or the terms of a stay.",
    concern: "When something doesn’t feel right.",
    pause: "Take your time. If something feels off, you can pause or walk away.",
    warnings: [
      "A request to pay before you’ve checked the home.",
      "Pressure to decide or transfer money straight away.",
      "A price that looks too good to be true.",
      "Unnecessary requests for copies of identity documents.",
      "Unexpected links to pay or verify your identity.",
    ],
    report: "Reporting a concern",
    how: [
      "To report a post, use “Report this post” on it.",
      "To report a member, use “Report this member” on their profile.",
      "For other concerns, contact us below.",
    ],
    review: "Our team reviews reports against the House Rules and can hide posts or restrict accounts when needed.",
    fraudTitle: "If you’ve transferred money and suspect fraud",
    fraud: [
      "Contact your bank straight away.",
      "Keep messages, screenshots and payment receipts.",
      "Report the incident to your local police.",
    ],
    sources: ["German Police advice on rental fraud", "German Police advice on preserving evidence", "Propertymark guidance for viewings"],
  },
  de: {
    trust: "Vertrauen beruht auf Gegenseitigkeit.",
    safeguards: [
      "SimbaCasa prüft Bewerbungen, bevor Mitglieder freigeschaltet werden.",
      "Alle Mitglieder bestätigen ihre Identität, bevor sie Beiträge sehen oder andere kontaktieren können.",
      "In öffentlichen Beitragsvorschauen bleiben Mitgliedsdaten und genaue Adressen privat. Teile die genaue Adresse direkt mit der anderen Person, wenn ihr eine Besichtigung vereinbart.",
    ],
    rules: "Unsere Hausregeln lesen",
    reportingLink: "So meldest du einen Verdacht",
    limitation: "Die Identitätsprüfung hilft dir einzuschätzen, mit wem du sprichst. Sie bestätigt weder die Wohnung noch das Recht zur Vermietung oder die Bedingungen eines Aufenthalts.",
    concern: "Wenn sich etwas nicht richtig anfühlt.",
    pause: "Nimm dir Zeit. Wenn dir etwas merkwürdig vorkommt, kannst du jederzeit eine Pause machen oder absagen.",
    warnings: [
      "Du sollst zahlen, bevor du die Wohnung geprüft hast.",
      "Jemand drängt dich, dich sofort zu entscheiden oder Geld zu überweisen.",
      "Der Preis scheint zu gut, um wahr zu sein.",
      "Jemand verlangt unnötige Kopien von Ausweisdokumenten.",
      "Du erhältst unerwartete Links zur Zahlung oder Identitätsprüfung.",
    ],
    report: "Einen Verdacht melden",
    how: [
      "Nutze „Beitrag melden“ im Beitrag oder die Meldefunktion auf dem Mitgliedsprofil.",
      "Bei anderen Anliegen kannst du uns direkt kontaktieren.",
    ],
    review: "Unser Team prüft Meldungen anhand der Hausregeln und kann bei Bedarf Beiträge ausblenden oder Konten einschränken.",
    fraudTitle: "Wenn du bereits Geld überwiesen hast und Betrug vermutest",
    fraud: [
      "Kontaktiere sofort deine Bank.",
      "Sichere Nachrichten, Screenshots und Zahlungsbelege.",
      "Melde den Vorfall der örtlichen Polizei.",
    ],
    sources: ["Polizeiliche Hinweise zu Betrug bei der Wohnungssuche", "Polizeiliche Hinweise zur Beweissicherung", "Hinweise von Propertymark zur Wohnungsbesichtigung"],
  },
} as const;

export const safetySources = [
  "https://www.polizei-beratung.de/aktuelles/detailansicht/vorsicht-vor-betrug-bei-der-wohnungssuche/",
  "https://www.polizei-beratung.de/themen-und-tipps/sicher-handeln/weitere-informationen/",
  "https://www.propertymark.co.uk/professional-standards/consumer-guides/tenants/rental-property-viewings.html",
] as const;
