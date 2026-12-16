export const homeOfferConfirmationsCopy = {
  en: {
    explanation: "SimbaCasa is a community for sharing our own homes. Commercial holiday apartments and agency listings are not permitted.",
    personal: "I personally live in or use this home.",
    permission: "I am authorised to rent or sublet this home and comply with applicable local regulations.",
    required: "Confirm that you personally use the home and are authorised to rent it out.",
  },
  de: {
    explanation: "Bei SimbaCasa teilen wir unsere eigenen vier Wände. Gewerbliche Ferienwohnungen und Maklerangebote sind nicht erlaubt.",
    personal: "Ich wohne selbst in dieser Unterkunft oder nutze sie persönlich.",
    permission: "Ich darf diese Unterkunft vermieten oder untervermieten und halte mich an die geltenden Vorschriften vor Ort.",
    required: "Bestätige bitte, dass du die Unterkunft selbst nutzt und sie vermieten darfst.",
  },
};

export function hasHomeOfferConfirmations(value: unknown): boolean {
  return typeof value === "object" && value !== null &&
    "personalHome" in value && value.personalHome === true &&
    "authorisedToRent" in value && value.authorisedToRent === true;
}
