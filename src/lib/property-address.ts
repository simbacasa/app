/**
 * Address patterns.
 *
 * Patterns can't tell "Weserstraße 58" from "during 3 months" in running text, so running text
 * only gets the two rules that ordinary sentences don't match. Exact addresses written into a
 * post are found by the address check when the post is saved (address-check.ts).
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
  return [LABELLED_ADDRESS, COORDINATES, NUMBER_THEN_STREET, STREET_THEN_NUMBER].some((pattern) => placeText.search(pattern) >= 0);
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
