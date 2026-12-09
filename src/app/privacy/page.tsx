import { IdPhotoPrivacy } from "@/components/id-photo-privacy";
import { HistoryBack } from "@/components/v6/history-back";

export const metadata = { title: "Privacy · SimbaCasa" };

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-prose px-4 pt-4 pb-12 prose-sm">
      <div className="sticky top-0 z-10 mb-2 bg-background"><HistoryBack fallback="/" /></div>
      <h1 className="text-2xl font-medium tracking-tight">Privacy</h1>
      <p className="mt-4 text-ink-soft leading-relaxed">
        Here’s what SimbaCasa collects, who can see it and what happens when you delete your account.
      </p>

      <Section title="Your account and profile">
        <p>
          When you sign in, we use the account ID, name, username and profile photo that Telegram provides.
          We use your Telegram account to sign you in, check community membership and send account updates.
          If you joined through an invite, we record who invited you.
        </p>
        <p>
          The SimbaCasa team uses your application answer and any social link you share during onboarding to review your application.
          These details stay separate from your member profile.
        </p>
        <p>
          Approved, signed-in members can see your member profile, including your display name and any photo, bio,
          social link or profile answers you choose to add. You can edit these in Profile.
        </p>
      </Section>

      <Section id="id-photos" title="How we handle your ID photos">
        <IdPhotoPrivacy />
      </Section>

      <Section title="Home offers, searches and contact">
        <p>
          To publish and match home offers, we use the listing details, photos, address and coordinates.
          Visitors see the listing basics, such as the area, an approximate map location, rates, dates and the first photo.
          Approved members can also see the host, full description and photo gallery.
        </p>
        <p>
          For home searches, visitors see basics such as the city, dates, number of guests and budget.
          Your name, profile photo, personal note, preferred areas and other search preferences are visible to approved members on the site.
        </p>
        <p>
          When the SimbaCasa bot shares a post in Telegram, it includes a link back to the site and selected post details,
          such as the area or city, dates and price or budget.
        </p>
        <p>
          Verified members can reveal the Telegram handle of a host or someone looking for a home. We record who reveals a
          contact and when. This limits bulk access and helps hosts identify who contacted them about a stay.
        </p>
        <p>
          We use stay details to record when a place was taken and who stayed there, when a member is selected.
          Private stay feedback is available to SimbaCasa admins so they can follow up when something went wrong.
        </p>
      </Section>

      <Section title="Services we use">
        <p>
          Vercel hosts the site and Postgres on Neon stores app data. Cloudflare stores photos.
          Telegram provides sign-in and delivers group posts and bot messages. We use cookies to keep you signed in.
        </p>
        <p>
          Address and city searches go to Photon by Komoot, which uses OpenStreetMap data to suggest matches.
          We use OpenFreeMap for map tiles.
        </p>
      </Section>

      <Section title="Your choices and rights">
        <p>
          You can edit your profile or delete your account from Profile. When you delete your account,
          we remove it from SimbaCasa and take its offers and searches out of discovery.
          We then remove associated photos and bot posts. If an external service is temporarily unavailable,
          we queue the cleanup and retry it.
        </p>
        <p>
          Under the GDPR, you can ask for access to your data or ask us to correct it.
          Depending on the circumstances, you may also be able to request erasure, restriction or portability,
          or object to processing. You can lodge a complaint with a data protection authority.
        </p>
      </Section>
    </div>
  );
}

function Section({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mt-8 scroll-mt-6">
      <h2 className="font-medium">{title}</h2>
      <div className="mt-2 space-y-3 text-ink-soft leading-relaxed">{children}</div>
    </section>
  );
}
