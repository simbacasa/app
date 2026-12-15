import Link from "next/link";
import { notFound } from "next/navigation";
import { HomeBanner } from "@/components/v3/home-banner";
import { mastheadAtmospheres } from "@/lib/masthead-atmosphere";

export default function MastheadPreview() {
  if (process.env.NODE_ENV !== "development") notFound();

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-4 py-4">
      <h1 className="v6-h1 text-petrol">One world. Four different lights.</h1>
      <p className="text-sm"><Link href="/?palette=pastel&lettering=cinematic" className="v6-link">Archived cinematic serif experiment</Link></p>
      {mastheadAtmospheres.map(atmosphere => (
        <section key={atmosphere}>
          <div className="mb-1 flex flex-wrap items-center justify-between gap-x-3">
            <h2 className="v6-h2 capitalize text-petrol">{atmosphere}</h2>
            <Link href={`/?palette=pastel&masthead=${atmosphere}`} className="v6-link inline-flex min-h-11 items-center">
              View {atmosphere} on the homepage
            </Link>
          </div>
          <HomeBanner previewAtmosphere={atmosphere} />
        </section>
      ))}
    </div>
  );
}
