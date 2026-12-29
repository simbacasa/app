/**
 * Draws the pictures in our emails into public/brand/email.
 * Usage: node scripts/email-scenes/draw.mjs (needs Playwright with Chromium, which is not a dependency of this app)
 */
import { createRequire } from "node:module";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { build } from "esbuild";
import sharp from "sharp";

const { chromium } = createRequire(import.meta.url)("playwright");
const here = import.meta.dirname, brand = join(here, "../../public/brand");
/** Three times the drawn size stays sharp on phones. */
const scale = 3;

const { outputFiles: [bundle] } = await build({ entryPoints: [join(here, "scenes.ts")], bundle: true, write: false, format: "iife", globalName: "email" });
const dataUrl = async path => `data:image/png;base64,${(await readFile(path)).toString("base64")}`;
const sources = { lion: await dataUrl(join(brand, "publishing/lion-sprites.png")), pin: await dataUrl(join(brand, "publishing/pushpin.png")) };
for (const name of ["street", "berlin", "sofa", "room", "desk", "letterbox"]) sources[name] = await dataUrl(join(here, `${name}.png`));

const browser = await chromium.launch();
const page = await browser.newPage();
await page.addScriptTag({ content: bundle.text });
const drawn = await page.evaluate(async sources => {
  const images = {};
  for (const [name, src] of Object.entries(sources)) { images[name] = Object.assign(new Image(), { src }); await images[name].decode(); }
  return Object.entries(email.scenes).map(([name, draw]) => {
    const canvas = Object.assign(document.createElement("canvas"), { width: email.width, height: email.height });
    const context = canvas.getContext("2d");
    context.imageSmoothingEnabled = false;
    draw(context, images);
    return [name, canvas.toDataURL().split(",")[1]];
  });
}, sources);
await browser.close();

const save = async (name, png) => {
  const { width, height } = await sharp(png).metadata();
  await writeFile(join(brand, "email", `scene-${name}.png`),
    await sharp(png).flatten().resize(width * scale, height * scale, { kernel: "nearest" }).png({ palette: true, dither: 0 }).toBuffer());
};
for (const [name, png] of drawn) await save(name, Buffer.from(png, "base64"));

// The pictures from joining, at the same size.
for (const name of ["email", "waiting", "invitation", "application"]) await save(name, await readFile(join(brand, `application-journey/${name}-poster.png`)));
await save("key", await readFile(join(brand, "activation/berlin-key-poster.png")));
await save("photo-booth", await readFile(join(here, "photo-booth.png")));
