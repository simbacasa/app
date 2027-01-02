const sprite = [
  ".....p.....",
  "....pyp....",
  "....pip....",
  "ppppiyppppp",
  ".pyiiiyyyyp",
  "..pyiyyyyp.",
  "...pyyyyp..",
  "..pyyoyyyp.",
  "..pypppyyp.",
  "..pp...pp..",
  "..p.....p..",
];

const palette: Record<string, string> = { p: "#175756", y: "#ecc466", i: "#fff0be", o: "#ce9e51" };
export const starPixels = sprite.flatMap((row, y) => Array.from(row).flatMap((key, x) =>
  palette[key] ? [{ x, y, colour: palette[key] }] : []));
