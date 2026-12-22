export const safety = {
  en: {
    trust: "Trust goes both ways.",
    safeguards: [
      "SimbaCasa reviews applications before approving members.",
      "Members need to verify their identity before contacting another member through SimbaCasa.",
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
    viewing: "Whether you’re hosting or visiting, agree a time in daylight if possible and tell someone you trust where you’ll be. You can ask someone to come with you. If you feel uncomfortable, end the viewing.",
    report: "Reporting a concern",
    how: "Use “Report this listing” on a post or “Report this member” on a profile. For other concerns, contact us below. Our team reviews reports against the House Rules and can hide posts or restrict accounts when needed.",
    fraud: "If you’ve transferred money and suspect fraud, contact your bank straight away. Keep messages, screenshots and payment receipts, and report the incident to your local police.",
    sources: ["German Police advice on rental fraud", "German Police advice on preserving evidence", "Propertymark guidance for viewings"],
  },
  de: {
    trust: "Vertrauen beruht auf Gegenseitigkeit.",
    safeguards: [
      "SimbaCasa prüft Bewerbungen, bevor Mitglieder freigeschaltet werden.",
      "Bevor Mitglieder über SimbaCasa andere Mitglieder kontaktieren, müssen sie ihre Identität bestätigen.",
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
    viewing: "Ob du eine Besichtigung anbietest oder selbst zu einer gehst: Verabredet euch möglichst bei Tageslicht und sag einer vertrauten Person, wo du bist. Du kannst jemanden mitbringen. Wenn du dich unwohl fühlst, beende die Besichtigung.",
    report: "Einen Verdacht melden",
    how: "Nutze „Beitrag melden“ im Beitrag oder die Meldefunktion auf dem Mitgliedsprofil. Bei anderen Anliegen kannst du uns direkt kontaktieren. Unser Team prüft Meldungen anhand der Hausregeln und kann bei Bedarf Beiträge ausblenden oder Konten einschränken.",
    fraud: "Wenn du bereits Geld überwiesen hast und Betrug vermutest, kontaktiere sofort deine Bank. Sichere Nachrichten, Screenshots und Zahlungsbelege und melde den Vorfall der örtlichen Polizei.",
    sources: ["Polizeiliche Hinweise zu Betrug bei der Wohnungssuche", "Polizeiliche Hinweise zur Beweissicherung", "Hinweise von Propertymark zur Wohnungsbesichtigung"],
  },
} as const;

export const safetySources = [
  "https://www.polizei-beratung.de/aktuelles/detailansicht/vorsicht-vor-betrug-bei-der-wohnungssuche/",
  "https://www.polizei-beratung.de/themen-und-tipps/sicher-handeln/weitere-informationen/",
  "https://www.propertymark.co.uk/professional-standards/consumer-guides/tenants/rental-property-viewings.html",
] as const;
