/**
 * Address patterns.
 *
 * The broad patterns can't tell "Weserstraße 58" from "during 3 months", so running text only gets
 * narrow ones: labelled address lines, coordinates and plainly written addresses. The address check
 * looks for the rest when the post is saved (address-check.ts).
 */

const LABELLED_ADDRESS = /(^|\n)[ \t]*(?:(?:exact |street |property |full )?address|(?:genaue |vollständige )?(?:wohn)?adresse|anschrift|straße(?: und hausnummer)?)\s*:[^\r\n]*/giu;
const COORDINATES = /(?<![\w.])-?\d{1,2}\.\d{4,}\s*[,;]\s*-?\d{1,3}\.\d{4,}(?![\w.])/g;
const NUMBER_THEN_STREET = /(?<![\p{L}\d])\d{1,5}[a-z]?\s+(?:[\p{L}\p{M}.'’\-]+\s+){1,6}(?:street|st\.|road|rd\.|avenue|ave\.|lane|ln\.|drive|dr\.|boulevard|blvd\.?|court|ct\.|way|place|pl\.|terrace|close|square)(?!\p{L})/giu;
const STREET_THEN_NUMBER = /(?<![\p{L}\d])(?:[\p{L}\p{M}.'’\-]{2,}(?:straße|strasse|str\.|allee|weg|platz|gasse|ring|damm|ufer)|(?:rue|avenue|boulevard|via|viale|calle|carrer|rua|avenida|ulica)\s+(?:[\p{L}\p{M}.'’\-]+\s+){0,6}[\p{L}\p{M}.'’\-]+)\s*(?:,\s*)?\d{1,5}[a-z]?(?![\p{L}\d])/giu;

/** For running text such as a description: removes a line labelled as the address, and map coordinates. */
export function redactAddressLabelsAndCoordinates(text: string): string {
  return text.replace(LABELLED_ADDRESS, "$1[address removed]").replace(COORDINATES, "[coordinates removed]");
}

/**
 * For short place text only, such as a location search or one part of a place label: whether it
 * looks like a street address. Too broad for running text, where it also matches "during 3 months".
 */
export function looksLikeAddress(placeText: string): boolean {
  return [LABELLED_ADDRESS, COORDINATES, NUMBER_THEN_STREET, STREET_THEN_NUMBER].some((pattern) => placeText.search(pattern) >= 0)
    || plainAddresses(placeText).length > 0;
}

// Capital letters matter in these: "Kottbusser Damm 5" is a street, "way 5" isn't.
const HOUSE_NUMBER = String.raw`\d{1,3}(?:\s?[-–/]\s?\d{1,3})?[a-zA-Z]?(?![\p{L}\d]|[.,:]\d|-\p{L})`;
const NAME = String.raw`\p{Lu}[\p{L}\p{M}.'’\-]*`;
const PLAIN_ADDRESSES = [
  // Weserstraße 58, Weserstr. 12, Sonnenallee 9a
  String.raw`[\p{L}\p{M}'’\-]{2,}(?:[Ss]traße|[Ss]trasse|[Ss]tr\.?)\s*${HOUSE_NUMBER}`,
  String.raw`\p{Lu}[\p{L}\p{M}'’\-]+(?:allee|gasse|damm|ufer|platz|weg)\s+${HOUSE_NUMBER}`,
  // Torgauer Straße 7, Kottbusser Damm 5
  String.raw`${NAME}\s+(?:Straße|Strasse|Str\.|Allee|Gasse|Damm|Ufer|Platz|Weg)\s+${HOUSE_NUMBER}`,
  // 221b Baker Street
  String.raw`\d{1,4}[a-zA-Z]?\s+(?:${NAME}\s+){1,3}(?:Street|Road|Rd\.?|Avenue|Ave\.?|Lane|Boulevard|Blvd\.?|St\.?(?!\.?\s+\p{Lu}))(?!\p{L})`,
  // 14 Rue de la Roquette
  String.raw`\d{1,4}[a-zA-Z]?,?\s+(?:[Rr]ue|[Aa]venue|[Bb]oulevard)\s+(?:(?:de|du|des|la|le|les)\s+){0,2}(?:d['’]|l['’])?${NAME}`,
  // Via Roma 12, Calle de Alcalá, 40
  String.raw`(?:[Rr]ue|Via|Viale|Piazza|[Cc]alle|[Cc]arrer|Plaza|[Rr]ua|[Aa]venida|[Uu]lica)\s+(?:(?:${NAME}|de|del|della|di|da|do|dos|das|la|las|los|el|els)\s+){0,3}\p{Lu}[\p{L}\p{M}'’\-]*,?\s+${HOUSE_NUMBER}`,
].map((pattern) => new RegExp(String.raw`(?<![\p{L}\p{M}\d'’\-]|\d[.,])(?:${pattern})`, "gu"));

// "Weserstraße 2 Zimmer" and "Alexanderplatz 5 minutes" give a count or a date, not a house number.
const COUNTED = String.raw`€|£|\$|%|\p{L}*min(?:s|uten?|utes?)?|k?m|qm|sqm|m²|met(?:er|re)[ns]?|h|hours?|std|stunden?|days?|tagen?|nights?|n[aä]chten?|nacht|weeks?|wochen?|months?|monaten?|monat|years?|jahren?|jahr|(?:bed)?rooms?|\p{L}*zimmern?|beds?|betten|bett|people|persons?|personen|guests?|g[aä]sten?|flatmates?|mitbewohner\p{L}*|stops?|stations?|stationen|haltestellen|euros?|eur|x|mal|times`;
const COUNT_AFTER = new RegExp(String.raw`^\s*(?:${COUNTED})(?![\p{L}\d])`, "iu");
const COUNT_INSIDE = new RegExp(String.raw`(?<![\p{L}\d])(?:${COUNTED}|near|in|on|at|from|to|by|off)(?![\p{L}\d])`, "iu");
const DATE_AFTER = /^\.?\s*(?:jan|feb|m[aä]r|apr|ma[iy]|jun|jul|aug|sep|o[ck]t|nov|de[cz])\p{L}*/iu;
const NOT_A_STREET = /^(?:(?:arbeits|schul|heim|fuß|fuss|geh|rad|um|aus|hin|rück)weg|(?:schlaf|park|stell|sitz|spiel|arbeits|sport|camping|zelt)platz|via\s+(?:[us]-bahn|bus|tram|line|airbnb|telegram|whatsapp|instagram))(?!\p{L})/iu;

/** Plainly written street addresses in running text, exactly as they appear. Leaves anything doubtful. */
export function plainAddresses(text: string): string[] {
  return PLAIN_ADDRESSES.flatMap((pattern) => [...text.matchAll(pattern)].flatMap((match) => {
    const [address] = match;
    const rest = text.slice(match.index + address.length);
    const numberFirst = /^\d/.test(address);
    const doubtful = NOT_A_STREET.test(address)
      || (numberFirst ? COUNT_INSIDE.test(address) : COUNT_AFTER.test(rest) || DATE_AFTER.test(rest));
    return doubtful ? [] : [address];
  }));
}

/**
 * Replaces each exact address excerpt wherever it occurs in the text, allowing any whitespace between
 * its words. Skips an excerpt that can't be an address: no number, or shorter than 4 or longer than
 * 200 characters.
 */
export function removeAddressExcerpts(text: string, excerpts: string[]): string {
  return excerpts
    .map((excerpt) => excerpt.trim())
    .filter((excerpt) => excerpt.length >= 4 && excerpt.length <= 200 && /\d/.test(excerpt))
    // Longest first, so "Weserstraße 58, 12045 Berlin" goes whole instead of leaving "12045 Berlin".
    .sort((a, b) => b.length - a.length)
    .reduce((result, excerpt) => result.replace(new RegExp(excerpt.split(/\s+/).map(escapeRegExp).join("\\s+"), "g"), "[address removed]"), text);
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
