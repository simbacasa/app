/** Remove labelled addresses, coordinate pairs and common numbered street formats. */
export function redactPropertyAddress(text: string): string {
  return text
    .replace(/(^|\n)[ \t]*(?:(?:exact |street |property |full )?address|(?:genaue |vollständige )?(?:wohn)?adresse|anschrift|straße(?: und hausnummer)?)\s*:[^\r\n]*/giu, "$1[address removed]")
    .replace(/(?<![\w.])-?\d{1,2}\.\d{4,}\s*[,;]\s*-?\d{1,3}\.\d{4,}(?![\w.])/g, "[coordinates removed]")
    .replace(/(?<![\p{L}\d])\d{1,5}[a-z]?\s+(?:[\p{L}\p{M}.'’\-]+\s+){1,6}(?:street|st\.|road|rd\.|avenue|ave\.|lane|ln\.|drive|dr\.|boulevard|blvd\.?|court|ct\.|way|place|pl\.|terrace|close|square)(?!\p{L})/giu, "[address removed]")
    .replace(/(?<![\p{L}\d])(?:[\p{L}\p{M}.'’\-]{2,}(?:straße|strasse|str\.|allee|weg|platz|gasse|ring|damm|ufer)|(?:rue|avenue|boulevard|via|viale|calle|carrer|rua|avenida|ulica)\s+(?:[\p{L}\p{M}.'’\-]+\s+){0,6}[\p{L}\p{M}.'’\-]+)\s*(?:,\s*)?\d{1,5}[a-z]?(?![\p{L}\d])/giu, "[address removed]");
}
