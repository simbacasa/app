import { PixelLion } from "@/components/brand/pixel-lion";

/** Loading state: the pixel lion arriving row by row, like a 90s modem. */
export default function Loading() {
  return (
    <div role="status" className="mx-auto grid max-w-xl place-items-center px-4 py-28 text-center">
      <PixelLion size={64} reveal className="text-gold" />
      <p className="retro mt-5 text-[1.375rem] text-petrol">LOADING…</p>
      <span className="sr-only">Loading the page</span>
    </div>
  );
}
