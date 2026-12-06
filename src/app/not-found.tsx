import Link from "next/link";
import { PixelLion } from "@/components/brand/pixel-lion";

export const metadata = { title: "Wrong door · SimbaCasa" };

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <PixelLion size={81} reveal className="mx-auto text-gold" />
      <p className="retro mt-6 text-retro text-petrol">ERROR 404 · PAGE NOT FOUND</p>
      <h1 className="v3-title mt-3 text-[clamp(2.25rem,1.6rem+2.6vw,3.25rem)]">Wrong door. It happens.</h1>
      <p className="mt-4 text-body text-ink-muted">
        This page doesn&apos;t exist, or the home it pointed to has been taken down.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/" className="btn btn-primary">Back home</Link>
        <Link href="/#find" className="btn btn-secondary">Find a home</Link>
      </div>
    </div>
  );
}
