export const mastheadAtmospheres = ["morning", "daytime", "evening", "night"] as const;
export type MastheadAtmosphere = typeof mastheadAtmospheres[number];

export function isMastheadAtmosphere(value: string | null): value is MastheadAtmosphere {
  return mastheadAtmospheres.some(atmosphere => atmosphere === value);
}

const starts = [[6, "morning"], [11, "daytime"], [17, "evening"], [21, "night"]] as const;

export function localMastheadAtmosphere(hour: number): MastheadAtmosphere {
  return starts.reduce<MastheadAtmosphere>((current, [start, scene]) => hour >= start ? scene : current, "night");
}

// Runs in the document head so the same local-clock rules apply before paint.
export const mastheadBootstrap = `(function(){var hour=new Date().getHours();document.documentElement.dataset.homeAtmosphere=${JSON.stringify(starts)}.reduce(function(scene,entry){return hour>=entry[0]?entry[1]:scene},"night");})();`;
