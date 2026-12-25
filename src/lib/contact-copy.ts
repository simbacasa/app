export const contactCopy = {
  en: {
    sharedBy: "Shared by",
    detailsUnavailable: "Contact details aren't available yet.",
    getInTouch: "Get in touch",
    postedBy: "Posted by",
    anonymous: "a member",
    unavailable: "Contact unavailable",
    missingUsername: "This member hasn’t added a Telegram username yet.",
    openError: "Couldn’t open Telegram just now. Try again.",
    contact: (name: string) => name ? `Say hello to ${name}` : "Say hello",
  },
  de: {
    sharedBy: "Angeboten von",
    detailsUnavailable: "Kontaktdaten sind noch nicht verfügbar.",
    getInTouch: "Kontakt aufnehmen",
    postedBy: "Gepostet von",
    anonymous: "einem Mitglied",
    unavailable: "Kontakt nicht verfügbar",
    missingUsername: "Dieses Mitglied hat noch keinen Telegram-Nutzernamen hinzugefügt.",
    openError: "Telegram lässt sich gerade nicht öffnen. Versuch es noch einmal.",
    contact: (name: string) => name ? `${name} kontaktieren` : "Mitglied kontaktieren",
  },
};

const telegramPostMessages = {
  en: {
    offer: "I came across your home on SimbaCasa and would love to hear more about it. Is it still available?",
    search: "I came across your search on SimbaCasa and might have a place for you. Are you still looking?",
  },
  de: {
    offer: "Ich habe dein Zuhause auf SimbaCasa entdeckt und würde gern mehr darüber erfahren. Ist es noch verfügbar?",
    search: "Ich habe dein Gesuch auf SimbaCasa entdeckt und hätte vielleicht ein passendes Zuhause für dich. Suchst du noch?",
  },
};

export function telegramPostContactUrl({ chatUrl, kind, recipientName, postUrl, locale }: {
  chatUrl: string;
  kind: "offer" | "search";
  recipientName?: string | null;
  postUrl: string;
  locale: keyof typeof telegramPostMessages;
}) {
  const name = recipientName?.trim().split(/\s+/)[0];
  const greeting = name ? `Hey ${name}!` : "Hey!";
  const draft = `${greeting} ${telegramPostMessages[locale][kind]}\n${postUrl}`;
  const chat = new URL(chatUrl);
  // Telegram on iOS expects percent-encoded spaces in the draft query.
  chat.search = `${chat.search ? `${chat.search}&` : "?"}text=${encodeURIComponent(draft)}`;
  return chat.href;
}
