/** The places someone would swap to, kept as one text: "Lisbon, Portugal or anywhere warm". */
export const splitSwapPlaces = (text: string) => text.split(" or ").filter(place => place.trim());
export const joinSwapPlaces = (places: readonly string[], or = "or") => places.join(` ${or} `);
