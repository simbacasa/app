export const mastheadAtmospheres = ["morning", "daytime", "evening", "night"] as const;
export type MastheadAtmosphere = typeof mastheadAtmospheres[number];

export function isMastheadAtmosphere(value: string | null): value is MastheadAtmosphere {
  return mastheadAtmospheres.some(atmosphere => atmosphere === value);
}
