export const homeOfferConfirmationsCopy = {
  en: {
    explanation: "SimbaCasa is a community for sharing our own homes. Commercial holiday apartments and agency listings are not permitted.",
    declaration: "This is a home I personally use, and I'm allowed to rent or sublet it in line with local rules.",
    guide: "Not sure what applies to you? Take a look at our guide.",
    required: "Tick the box to confirm that you personally use this home and are allowed to rent or sublet it.",
  },
  de: {
    explanation: "Bei SimbaCasa teilen wir unsere eigenen vier Wände. Gewerbliche Ferienwohnungen und Maklerangebote sind nicht erlaubt.",
    declaration: "Ich nutze dieses Zuhause selbst und darf es nach den Regeln vor Ort vermieten oder untervermieten.",
    guide: "Unsicher, was für dich gilt? Schau in unseren Leitfaden.",
    required: "Setz bitte das Häkchen, um zu bestätigen, dass du dieses Zuhause selbst nutzt und es vermieten oder untervermieten darfst.",
  },
};

export function hasHomeOfferConfirmations(value: unknown): boolean {
  return typeof value === "object" && value !== null &&
    "personalHome" in value && value.personalHome === true &&
    "authorisedToRent" in value && value.authorisedToRent === true;
}
