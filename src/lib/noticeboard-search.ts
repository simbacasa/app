type Query = Record<string, string | string[] | undefined>;

export function selectedDistricts(value: Query[string] | null): string[] {
  return typeof value === "string"
    ? [...new Set(value.slice(0, 2048).split("|").map((district) => district.trim().slice(0, 80)).filter(Boolean))].slice(0, 24)
    : [];
}

export function noticeboardScope(raw: Query, locationNames?: readonly string[]) {
  const clean = (value: Query[string]) => typeof value === "string" ? value.trim().slice(0, 80) : "";
  const districts = selectedDistricts(raw.districts);
  const city = clean(raw.boardCity) || (districts.length ? clean(raw.city) : "");
  const country = clean(raw.boardCountry ?? raw.country).toUpperCase();
  const area = city ? clean(raw.boardArea) : "";
  return { city, area, districts: city ? (districts.length ? districts : area ? [area] : []) : [],
    country: city && /^[A-Z]{2}$/.test(country) ? country : "", locationNames };
}

export function noticeboardNeighbourhood(label: string): string {
  return label.split(",")[0].trim().toLowerCase();
}
