/**
 * Neighbourhoods offered on the request form, for the few cities with the
 * most posts in the group (12 months to Oct 2026). Everywhere else a search
 * is just the city. Used for search preferences and optional Explore filters.
 *
 * Keyed by the city's English name and country code, as the city search returns
 * them. Each has its middle (latitude, longitude) for the map on a home, so
 * nothing is looked up when someone opens one. © OpenStreetMap contributors.
 */
const CITY_AREAS: Record<string, Record<string, readonly [lat: number, lng: number]>> = {
  "Berlin|DE": {
    "Mitte": [52.5179, 13.4041], "Kreuzberg": [52.4976, 13.4119], "Neukölln": [52.4811, 13.4354],
    "Friedrichshain": [52.5122, 13.4503], "Prenzlauer Berg": [52.5398, 13.4286],
    "Wedding": [52.5489, 13.3482], "Moabit": [52.5301, 13.3425], "Schöneberg": [52.4822, 13.3552],
    "Charlottenburg": [52.5157, 13.3097], "Wilmersdorf": [52.4871, 13.3203],
    "Treptow": [52.4926, 13.4599], "Tempelhof": [52.4633, 13.3864],
    "Lichtenberg": [52.5197, 13.495], "Pankow": [52.5672, 13.4063], "Steglitz": [52.4573, 13.3223],
  },
  "Barcelona|ES": {
    "Ciutat Vella": [41.382, 2.1804], "El Born": [41.3848, 2.1829], "El Raval": [41.3798, 2.1687],
    "Gòtic": [41.3838, 2.1745], "Barceloneta": [41.3807, 2.1899], "Eixample": [41.3937, 2.1637],
    "Sant Antoni": [41.3784, 2.1618], "Gràcia": [41.4066, 2.1583], "Poble-sec": [41.3728, 2.162],
    "Sants": [41.3753, 2.1349], "Les Corts": [41.3868, 2.1343],
    "Sarrià-Sant Gervasi": [41.4023, 2.1305], "Horta-Guinardó": [41.4259, 2.1533],
    "Sant Andreu": [41.4372, 2.1955], "Poblenou": [41.4005, 2.2017],
    "Sant Martí": [41.4084, 2.2032],
  },
  "Lisbon|PT": {
    "Alfama": [38.7118, -9.1284], "Baixa": [38.7108, -9.1371], "Chiado": [38.7103, -9.1405],
    "Bairro Alto": [38.7135, -9.1454], "Príncipe Real": [38.7163, -9.1487],
    "Santos": [38.7073, -9.1574], "Estrela": [38.7108, -9.1597],
    "Campo de Ourique": [38.7182, -9.1651], "Alcântara": [38.7039, -9.1824],
    "Belém": [38.6978, -9.2094], "Graça": [38.7183, -9.1295], "Mouraria": [38.715, -9.1348],
    "Arroios": [38.7261, -9.1392], "Avenidas Novas": [38.7366, -9.1541],
    "Alvalade": [38.7539, -9.1492], "Marvila": [38.7483, -9.1118],
    "Parque das Nações": [38.7639, -9.0954],
  },
  "Paris|FR": {
    "1st": [48.862, 2.3359], "2nd": [48.8677, 2.3411], "3rd": [48.8625, 2.3593],
    "4th": [48.8541, 2.3569], "5th": [48.8454, 2.3514], "6th": [48.8495, 2.3306],
    "7th": [48.8549, 2.3116], "8th": [48.8733, 2.3111], "9th": [48.8771, 2.3379],
    "10th": [48.876, 2.3624], "11th": [48.8601, 2.3815], "12th": [48.8415, 2.3884],
    "13th": [48.8303, 2.3657], "14th": [48.8297, 2.323], "15th": [48.8417, 2.2938],
    "16th": [48.8575, 2.281], "17th": [48.8874, 2.305], "18th": [48.8919, 2.3487],
    "19th": [48.8871, 2.3878], "20th": [48.8625, 2.3967],
  },
  "Amsterdam|NL": {
    "Centrum": [52.3682, 4.9007], "Jordaan": [52.3754, 4.8811], "De Pijp": [52.3533, 4.897],
    "Oud-West": [52.3648, 4.868], "Oud-Zuid": [52.3501, 4.8644], "Oost": [52.3518, 4.9306],
    "Indische Buurt": [52.3622, 4.9396], "De Baarsjes": [52.3689, 4.8564],
    "Westerpark": [52.3864, 4.876], "Bos en Lommer": [52.3785, 4.8487], "Noord": [52.4026, 4.9353],
    "Nieuw-West": [52.3584, 4.8062], "Rivierenbuurt": [52.346, 4.9032], "IJburg": [52.355, 4.9972],
    "Zuidoost": [52.3148, 4.9602],
  },
  "London|GB": {
    "Camden": [51.5393, -0.1428], "Islington": [51.5384, -0.0999], "Hackney": [51.5432, -0.0494],
    "Shoreditch": [51.5267, -0.0799], "Tower Hamlets": [51.5146, -0.0352],
    "Stratford": [51.5407, 0.0016], "Walthamstow": [51.5845, -0.0188],
    "Haringey": [51.5879, -0.1063], "Westminster": [51.5004, -0.1265],
    "Kensington & Chelsea": [51.5038, -0.1893], "Hammersmith & Fulham": [51.4983, -0.2164],
    "Brixton": [51.4634, -0.1148], "Clapham": [51.4614, -0.1386], "Peckham": [51.4734, -0.0699],
    "Southwark": [51.5057, -0.0996], "Greenwich": [51.4821, -0.0045],
    "Lewisham": [51.4624, -0.0102],
  },
  "New York|US": {
    "Manhattan": [40.758, -73.9855], "Brooklyn": [40.6526, -73.9497], "Queens": [40.7135, -73.8283],
    "The Bronx": [40.8467, -73.8786], "Staten Island": [40.5835, -74.1496],
    "East Village": [40.7293, -73.9874], "Lower East Side": [40.7159, -73.9868],
    "Harlem": [40.8079, -73.9455], "Upper West Side": [40.787, -73.9754],
    "Upper East Side": [40.7755, -73.955], "Williamsburg": [40.7146, -73.9535],
    "Greenpoint": [40.7237, -73.951], "Bushwick": [40.6943, -73.9187],
    "Bed-Stuy": [40.6834, -73.9412], "Crown Heights": [40.6675, -73.9436],
    "Park Slope": [40.6701, -73.986], "Astoria": [40.772, -73.9303],
    "Long Island City": [40.7455, -73.9485],
  },
};

function cityAreas(city: string, country: string) {
  const key = `${city.trim().toLowerCase()}|${country.toLowerCase()}`;
  const match = Object.keys(CITY_AREAS).find((candidate) => candidate.toLowerCase() === key);
  return match ? CITY_AREAS[match] : {};
}

/** The neighbourhoods we offer for a city, or none. */
export function areasFor(city: string, country: string): readonly string[] {
  return Object.keys(cityAreas(city, country));
}

/** One of those neighbourhoods and its middle, or null for any other text. */
export function findArea(city: string, country: string, name: string | null) {
  const wanted = name?.trim().toLowerCase();
  const area = Object.entries(cityAreas(city, country)).find(([candidate]) => candidate.toLowerCase() === wanted);
  return area ? { name: area[0], lat: area[1][0], lng: area[1][1] } : null;
}

/** Anmeldung (registering your address) is a German thing. */
export function hasAnmeldung(country: string | null | undefined): boolean {
  return !country || country.toUpperCase() === "DE";
}

/** Preserve curated spellings and keep manually entered neighbourhoods city-scoped. */
export function normaliseNeighbourhoods(values: readonly string[], options: readonly string[]): string[] {
  const names = new Map<string, string>();
  for (const value of values) {
    const name = value.trim().replace(/ +/g, " ");
    if (name.length > 60 || !/^[\p{L}\p{M}\p{N} &.'’()\/-]+$/u.test(name)) continue;
    const key = name.toLowerCase();
    if (!names.has(key)) names.set(key, options.find(option => option.toLowerCase() === key) ?? name);
  }
  return [...names.values()];
}
