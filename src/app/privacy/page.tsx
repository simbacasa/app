import Link from "next/link";
import { IdPhotoPrivacy } from "@/components/id-photo-privacy";
import { HistoryBack } from "@/components/v6/history-back";

export const metadata = { title: "Privacy · SimbaCasa" };

const germanSections = [
  ["account", "Dein Konto und Profil", [
    "Bei der Anmeldung verwenden wir die Konto-ID, den Namen, den Benutzernamen und das Profilfoto, die Telegram bereitstellt. Über Telegram melden wir dich an, prüfen deine Community-Mitgliedschaft und senden dir Kontoinformationen. Bei einer Einladung speichern wir, wer dich eingeladen hat.",
    "Unser Team prüft deine Antwort und einen gegebenenfalls bei der Anmeldung angegebenen Social-Media-Link. Diese Angaben bleiben vom Mitgliederprofil getrennt. Freigeschaltete, angemeldete Mitglieder können deinen Anzeigenamen und die Profilinhalte sehen, die du im Profil ergänzt. Du kannst diese Angaben dort ändern.",
  ]],
  ["id-photos", "So gehen wir mit deinen Ausweisfotos um", [
    "Wir verwenden dein Ausweisfoto und Selfie zur Identitätsprüfung und speichern beide privat. Nur SimbaCasa-Admins können sie zur Prüfung öffnen. Wir protokollieren, wer sie wann geöffnet hat.",
    "Wir löschen beide Fotos nach der Prüfung oder bei der Kontolöschung. Das Prüfergebnis, den Zeitpunkt, die prüfende Person und das Zugriffsprotokoll speichern wir getrennt von den Fotos.",
  ]],
  ["posts", "Wohnungsangebote, Gesuche und Kontakt", [
    "Zum Veröffentlichen und Abgleichen von Angeboten verwenden wir Beitragsdaten, Fotos, Adressen und Koordinaten. Angebote und Gesuche sind nur nach der Anmeldung mit Telegram sichtbar. Angemeldete Personen sehen den Beitrag und eine ungefähre Lage. Nur freigeschaltete Mitglieder sehen den Namen und das Profilfoto der Person hinter dem Beitrag.",
    "Wenn der Bot einen Beitrag auf Telegram teilt, enthält er einen Link und ausgewählte Angaben wie Ort, Zeitraum und Preis oder Budget. Verifizierte Mitglieder können den Telegram-Benutzernamen anderer Mitglieder für einen Beitrag abrufen. Wir protokollieren, wer wann einen Kontakt abruft.",
    "Wir speichern Angaben zu Aufenthalten, etwa wann eine Unterkunft vergeben wurde und welches Mitglied dort übernachtet hat. Vertrauliches Feedback zu Aufenthalten ist für unser Admin-Team zugänglich.",
  ]],
  ["telegram", "Nachrichten vom SimbaCasa-Bot", [
    "Der Bot informiert dich auf Telegram über deine Anmeldung, deine Identitätsprüfung, deine Beiträge und dein Konto. Beim Anmelden musst du Nachrichten vom Bot zulassen. Er sendet keine Werbung und liest keine anderen Chats oder Gruppennachrichten. Beim Prüfen der Erreichbarkeit kann der Bot kurz als tippend angezeigt werden.",
    "Wenn du den Bot blockierst, bitten wir dich bei der nächsten Anmeldung, Nachrichten wieder zuzulassen.",
  ]],
  ["services", "Dienste, die wir nutzen", [
    "Vercel hostet die Website in Frankfurt. Neon speichert die App-Daten in Frankfurt auf Amazon Web Services. Cloudflare R2 speichert Bilder und Ausweisfotos in Europa. Telegram verarbeitet Anmeldungen und Bot-Nachrichten nach seiner eigenen Datenschutzerklärung. Cookies halten dich angemeldet.",
    "Bei der Adress- und Ortssuche verwenden wir Photon von Komoot mit OpenStreetMap-Daten. Die Kartenkacheln kommen von OpenFreeMap.",
  ]],
  ["payments", "Mitgliedschaft und Zahlungen", [
    "Wenn du einen Jahresbeitrag zahlst, verarbeitet Stripe die Zahlung. SimbaCasa speichert die Kontakt-E-Mail, den Beitrag, den Status und Referenzen zu Zahlungen und Verlängerungen. Diese Angaben verwenden wir, um den Beitrag zuzuordnen, die Mitgliedschaft zu verwalten und Zahlungsinformationen zu senden.",
  ]],
  ["retention", "Wie lange wir Daten speichern", [
    "Wir behalten Konto, Profil und Beiträge, solange dein Konto besteht. Angebote mit abgelaufenen Daten archivieren wir und entfernen die zugehörigen Telegram-Beiträge. Kontaktabrufe, Aufenthalte, Bewertungen und vertrauliches Feedback speichern wir bis zur Kontolöschung.",
    "Meldungen über andere Mitglieder bleiben als Moderationsunterlagen ohne deinen Namen erhalten. Wenn ein externer Dienst bei der Kontolöschung vorübergehend nicht erreichbar ist, versuchen wir die Bereinigung erneut.",
  ]],
  ["rights", "Deine Möglichkeiten und Rechte", [
    "Du kannst dein Profil bearbeiten oder dein Konto im Profil löschen. Damit entfernen wir das Konto sowie seine Angebote und Gesuche aus der Suche. Zugehörige Fotos und Bot-Beiträge entfernen wir anschließend. SimbaCasa richtet sich an Personen ab 18 Jahren.",
    "Nach der DSGVO kannst du Auskunft und Berichtigung verlangen. Je nach Umständen kannst du auch Löschung, Einschränkung oder Datenübertragbarkeit verlangen oder der Verarbeitung widersprechen. Du kannst dich bei einer Datenschutzaufsichtsbehörde beschweren.",
  ]],
] as const;

export default async function PrivacyPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const de = (await searchParams).lang === "de";
  if (de) return (
    <div lang="de" className="mx-auto max-w-prose px-4 pt-4 pb-12 prose-sm">
      <div className="sticky top-0 z-10 mb-2 bg-background"><HistoryBack fallback="/" /></div>
      <h1 className="text-2xl font-medium tracking-tight">Datenschutzerklärung</h1>
      <Link className="v6-link mt-2 inline-block text-sm" href="/privacy" lang="en">Read in English</Link>
      <p className="mt-4 text-ink-soft leading-relaxed">Hier erfährst du, welche Daten SimbaCasa erhebt, wer sie sehen kann und was bei der Kontolöschung passiert.</p>
      {germanSections.map(([id, title, paragraphs]) => (
        <Section key={id} id={id} title={title}>{paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}</Section>
      ))}
    </div>
  );
  return (
    <div className="mx-auto max-w-prose px-4 pt-4 pb-12 prose-sm">
      <div className="sticky top-0 z-10 mb-2 bg-background"><HistoryBack fallback="/" /></div>
      <h1 className="text-2xl font-medium tracking-tight">Privacy</h1>
      <Link className="v6-link mt-2 inline-block text-sm" href="/privacy?lang=de" lang="de">Auf Deutsch lesen</Link>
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

      <Section id="payments" title="Membership and payments">
        <p>
          If you pay an monthly contribution, Stripe processes the payment. SimbaCasa records the contact email, contribution,
          status and references for payments and renewals. We use these details to record contributions, manage memberships
          and send payment information.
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
