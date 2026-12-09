import Link from "next/link";

export const metadata = { title: "Wrong door · SimbaCasa" };

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-5 py-16 sm:py-24">
      <p className="v6-edition">Page not found</p>
      <h1 className="v6-h1 mt-3">Wrong door. It happens.</h1>
      <p className="mt-4 text-body text-ink-muted">
        This page doesn&apos;t exist, or the home it pointed to has been taken down.
      </p>
      <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2">
        <Link href="/" className="btn btn-primary">Back home</Link>
        <Link href="/explore" className="v6-link inline-flex min-h-11 items-center">Find a home</Link>
      </div>
    </div>
  );
}
