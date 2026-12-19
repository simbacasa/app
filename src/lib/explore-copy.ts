export const explorePublishingCopy = {
  en: {
    search: "Post your search",
    offer: "Share a home",
    shortSearch: "Post your search",
    shortOffer: "Share a home",
    filters: "Filters",
    newestSort: "Newest",
    bestMatch: "Best match",
    resultsCount: (tab: "homes" | "people", count: number) => tab === "homes"
      ? count === 0 ? "0 homes found" : `${count} ${count === 1 ? "home" : "homes"}`
      : count === 0 ? "0 home searches found" : `${count} ${count === 1 ? "home search" : "home searches"}`,
    emptyTitle: (tab: "homes" | "people", place: string) => tab === "homes"
      ? place ? `No homes in ${place} yet.` : "No homes up here yet."
      : place ? `No home searches in ${place} yet.` : "Nobody’s looking here right now.",
    emptyTitleBar: "Empty here",
    noMatches: (tab: "homes" | "people", place: string) => tab === "homes"
      ? `No homes match your filters in ${place}.` : `No home searches match your filters in ${place}.`,
    findHome: "Find a home",
    findGuest: "Find someone looking for a home",
    noHomeTitle: "Can’t find what you’re looking for?",
    noHomeBody: "Post your search so members with a suitable home can find you.",
    noGuestTitle: "Still looking for someone to share your home with?",
    noGuestBody: "Share your home so people looking for a place like yours can find it.",
    allLocations: "All locations",
    searchIntro: "Start with the basics. You can review your details before you post.",
    offerIntro: "Have a home or room to share? Start with the basics. Photos and the address come next.",
    searchTitle: "Let the right home find you.",
    searchBody: "Post your search so members with a suitable home can find you. You can also see which homes best fit your dates and budget.",
    offerTitle: "No home up yet",
    offerBody: "Share a home to see who’s looking, ranked by how well their search fits your offer.",
    manualSearch: "Or add dates and budget",
    manualOffer: "Or add your dates and price",
    newest: "Meanwhile, here’s everything, newest first.",
  },
  de: {
    search: "Öffentliches Wohnungsgesuch erstellen",
    offer: "Wohnraum anbieten",
    shortSearch: "Öffentliches Wohnungsgesuch erstellen",
    shortOffer: "Wohnraum teilen",
    filters: "Filter",
    newestSort: "Neueste",
    bestMatch: "Beste Treffer",
    resultsCount: (tab: "homes" | "people", count: number) => tab === "homes"
      ? count === 0 ? "Keine Angebote gefunden" : `${count} ${count === 1 ? "Angebot" : "Angebote"}`
      : count === 0 ? "Keine Gesuche gefunden" : `${count} ${count === 1 ? "Gesuch" : "Gesuche"}`,
    emptyTitle: (tab: "homes" | "people", place: string) => tab === "homes"
      ? place ? `Noch keine Angebote in ${place}.` : "Hier gibt es noch keine Angebote."
      : place ? `Noch keine Gesuche in ${place}.` : "Hier sucht gerade niemand.",
    emptyTitleBar: "Noch leer",
    noMatches: (tab: "homes" | "people", place: string) => tab === "homes"
      ? `Keine passenden Angebote in ${place}.` : `Keine passenden Gesuche in ${place}.`,
    findHome: "Wohnraum finden",
    findGuest: "Wohnungssuchende finden",
    noHomeTitle: "Noch nichts Passendes gefunden?",
    noHomeBody: "Erstelle ein öffentliches Wohnungsgesuch, damit dich Menschen mit einem passenden Angebot finden können.",
    noGuestTitle: "Noch niemanden gefunden, mit dem du dein Zuhause teilen möchtest?",
    noGuestBody: "Biete dein Zuhause an, damit Menschen, die so einen Ort suchen, es finden können.",
    allLocations: "Alle Orte",
    searchIntro: "Fang mit den wichtigsten Angaben an. Vor dem Veröffentlichen kannst du alles noch einmal prüfen.",
    offerIntro: "Hast du ein Zimmer oder eine Wohnung frei? Fang mit den wichtigsten Angaben an. Fotos und Adresse kommen danach.",
    searchTitle: "Lass dein neues Zuhause dich finden.",
    searchBody: "Erstelle ein öffentliches Wohnungsgesuch, damit andere Mitglieder dich finden können. Du siehst auch, welche Angebote am besten zu deinem Zeitraum und Budget passen.",
    offerTitle: "Noch kein Wohnungsangebot",
    offerBody: "Biete deinen Wohnraum an und sieh, welche Gesuche am besten zu deinem Angebot passen.",
    manualSearch: "Oder Zeitraum und Budget angeben",
    manualOffer: "Oder Zeitraum und Preis angeben",
    newest: "Hier siehst du erst einmal die neuesten Beiträge.",
  },
} as const;
