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
