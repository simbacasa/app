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
          Home offers and searches are only shown to people signed in with Telegram.
          Anyone who isn’t signed in sees none of them.
        </p>
        <p>
          Signed-in people see the whole post: all photos, the description, notes, areas, dates and price or budget,
          and an approximate map location. They don’t see who posted it.
          Only approved members see the name and profile photo of the person behind a post.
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

      <Section title="Messages from the SimbaCasa bot">
        <p>
          We tell you about your application, your ID check, your posts and your account through the SimbaCasa bot on Telegram.
          That’s why we ask you to allow the bot to message you when you sign in, and why you can’t continue on SimbaCasa without it.
        </p>
        <p>
          The bot only sends messages about your SimbaCasa account and posts. It doesn’t send advertising, and it doesn’t read
          your other chats or the messages in our groups. To check that it can reach you, it may briefly show
          “typing…” in its chat with you, without sending anything.
        </p>
        <p>
          If you block the bot, we can’t reach you, and you’ll be asked to allow messages again the next time you sign in.
        </p>
      </Section>

      <Section title="Services we use">
        <p>
          Vercel hosts the site and Postgres on Neon stores app data. Cloudflare stores photos.
          Telegram provides sign-in and delivers group posts and bot messages. We use cookies to keep you signed in.
        </p>
        <p>
          Our database is in Frankfurt, Germany (Neon, on Amazon Web Services). Photos and ID photos are stored in Europe (Cloudflare R2).
          The site itself runs on Vercel, also in Frankfurt.
          Telegram processes sign-in and bot messages under its own privacy policy.
        </p>
        <p>
          Address and city searches go to Photon by Komoot, which uses OpenStreetMap data to suggest matches.
          We use OpenFreeMap for map tiles.
        </p>
      </Section>

      <Section title="How long we keep your data">
        <p>
          We keep your account, profile and posts while you have a SimbaCasa account. Offers whose dates have passed are archived,
          and we take their Telegram posts down.
        </p>
        <p>
          We delete ID photos as soon as an admin has reviewed them. The record of which contacts you revealed, your stays,
          reviews and private stay feedback are kept until you delete your account.
        </p>
        <p>
          When you delete your account, all of this is deleted with it. Reports about other members are kept as moderation records,
          without your name.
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
          SimbaCasa is for people aged 18 and over.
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
