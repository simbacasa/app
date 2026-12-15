export const contactCopy = {
  en: {
    sharedBy: "Shared by",
    postedBy: "Posted by",
    anonymous: "a member",
    unavailable: "Contact unavailable",
    missingUsername: "This member hasn’t added a Telegram username yet.",
    contact: (name: string) => name ? `Say hello to ${name}` : "Say hello",
  },
  de: {
    sharedBy: "Angeboten von",
    postedBy: "Gepostet von",
    anonymous: "einem Mitglied",
    unavailable: "Kontakt nicht verfügbar",
    missingUsername: "Dieses Mitglied hat noch keinen Telegram-Nutzernamen hinzugefügt.",
    contact: (name: string) => name ? `${name} kontaktieren` : "Mitglied kontaktieren",
  },
};
