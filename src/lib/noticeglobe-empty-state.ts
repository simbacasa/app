export function emptyNoticeGlobeCopy(de: boolean, city: string, tab: "home" | "search", both: boolean) {
  const title = both ? (de ? "Hier hat noch niemand gebrüllt." : "Not a roar here yet.")
    : tab === "home" ? (de ? "Hier wird noch kein Zuhause geteilt." : "No homes shared here yet.")
    : (de ? "Hier sucht noch niemand ein Zuhause." : "No home searches here yet.");
  const message = both ? (de ? `Beginne die erste Begegnung in ${city}.` : `Be the first to start a connection in ${city}.`)
    : tab === "home" ? (de ? `Teile als Erstes dein Zuhause in ${city}.` : `Be the first to share your home in ${city}.`)
    : (de ? `Veröffentliche das erste Wohnungsgesuch in ${city}.` : `Be the first to post your home search in ${city}.`);
  const actions = [
    ...(both || tab === "home" ? [{ kind: "offer" as const, label: de ? "Dein Zuhause teilen" : "Share your home" }] : []),
    ...(both || tab === "search" ? [{ kind: "search" as const, label: de ? "Dein Wohnungsgesuch aufgeben" : "Post your search" }] : []),
  ];
  return { title, message, actions };
}

export function noticeGlobePinKind(homes: boolean, searches: boolean) {
  return homes && searches ? "both" : homes ? "home" : searches ? "search" : "featured";
}
