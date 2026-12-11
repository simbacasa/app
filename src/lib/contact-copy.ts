export const contactCopy = {
  en: {
    sharedBy: "Shared by",
    postedBy: "Posted by",
    anonymous: "a member",
    unavailable: "Contact unavailable",
    contact: (name: string) => name ? `Contact ${name}` : "Contact member",
  },
  de: {
    sharedBy: "Angeboten von",
    postedBy: "Gepostet von",
    anonymous: "einem Mitglied",
    unavailable: "Kontakt nicht verfügbar",
    contact: (name: string) => name ? `${name} kontaktieren` : "Mitglied kontaktieren",
  },
};
