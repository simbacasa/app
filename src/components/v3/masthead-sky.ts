/** Match the banner to the visible top of the responsive, cover-cropped photo. */
export function matchMastheadSky(banner: HTMLElement) {
  const count = 17;
  const canvas = document.createElement("canvas");
  canvas.width = count;
  canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return;

  let photo: HTMLImageElement | null = null;
  let hero: HTMLElement | null = null;
  const resize = new ResizeObserver(sample);
  const added = new MutationObserver(connect);

  function sample() {
    if (!photo?.complete || !photo.naturalWidth || !context) return;
    const imageBox = photo.getBoundingClientRect();
    const bannerBox = banner.getBoundingClientRect();
    const scale = Math.max(imageBox.width / photo.naturalWidth, imageBox.height / photo.naturalHeight);
    if (!scale) return;

    const style = getComputedStyle(photo);
    const [horizontal, vertical] = style.objectPosition.split(" ").map(value => parseFloat(value) / 100);
    const left = (imageBox.width - photo.naturalWidth * scale) * horizontal;
    const top = (imageBox.height - photo.naturalHeight * scale) * vertical;
    const x = Math.max(0, (bannerBox.left - imageBox.left - left) / scale);
    const y = Math.max(0, (bannerBox.bottom - imageBox.top - top) / scale);
    const width = Math.min(photo.naturalWidth - x, bannerBox.width / scale);
    if (width <= 0 || y >= photo.naturalHeight) return;

    // Use the original daytime grade as the common base of both crossfades.
    context.filter = "saturate(0.78)";
    context.drawImage(photo, x, y, width, Math.min(1 / scale, photo.naturalHeight - y), 0, 0, count, 1);
    const pixels = context.getImageData(0, 0, count, 1).data;
    const stops = Array.from({ length: count }, (_, i) =>
      `rgb(${pixels[i * 4]} ${pixels[i * 4 + 1]} ${pixels[i * 4 + 2]}) ${i / (count - 1) * 100}%`);
    const sky = `linear-gradient(to right, ${stops.join(", ")})`;
    const edge = `${Math.max(0, bannerBox.bottom - imageBox.top)}px`;
    banner.style.setProperty("--masthead-photo-sky", sky);
    hero?.style.setProperty("--masthead-photo-sky", sky);
    hero?.style.setProperty("--home-sky-edge", edge);
  }

  function connect() {
    photo = document.querySelector(".landing-landscape img");
    if (!photo) return;
    hero = photo.closest(".landing-hero");
    added.disconnect();
    photo.addEventListener("load", sample);
    resize.observe(photo);
    resize.observe(banner);
    sample();
  }

  connect();
  if (!photo) added.observe(document.getElementById("app-scroll") ?? document.body, { childList: true, subtree: true });
  return () => {
    resize.disconnect();
    added.disconnect();
    photo?.removeEventListener("load", sample);
    banner.style.removeProperty("--masthead-photo-sky");
    hero?.style.removeProperty("--masthead-photo-sky");
    hero?.style.removeProperty("--home-sky-edge");
  };
}
