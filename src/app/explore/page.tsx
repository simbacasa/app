import { HomeDoors } from "@/components/home-doors";
import { currentUser } from "@/lib/session";
import { BackLink } from "@/components/v6/back-link";
import { WindowTitleBar } from "@/components/v6/window-title-bar";

export const metadata = { title: "Explore · SimbaCasa" };

/** The Explore button: one question, two doors, each opening its pop-up. Open to everyone. */
export const dynamic = "force-dynamic";

export default async function ExplorePage() {
  const viewer = await currentUser().catch(() => null);
  return (
    <div className="mx-auto max-w-md px-5 pt-4 pb-10 sm:pt-10">
      <div className="mb-4"><BackLink href="/" /></div>
      <section aria-labelledby="explore-title"
               className="border border-petrol-deep bg-[#FFFCF6] shadow-[4px_4px_0_var(--color-line-strong)]">
        <WindowTitleBar label="Explore" />
        <div className="px-5 py-6 sm:px-7">
          <h1 id="explore-title" className="v6-h2 text-petrol">What are you looking for?</h1>
          <HomeDoors signedIn={!!viewer} choices className="mt-5 space-y-3" />
        </div>
      </section>
    </div>
  );
}
