/**
 * The Terms and Conditions and the Privacy Notice, as drafted for legal review
 * on 12 Dec 2026 (SimbaCasa – AGB / Datenschutzerklärung, Entwurf).
 *
 * Each page shows the English text first, then the German. Bracketed fields
 * such as [PRIVACY EMAIL] are still open in the draft and must be filled in
 * before publication. Text of the form simbacasa.com/… is shown as a link.
 */

export type LegalBlock = string | { list: string[] };
export type LegalSection = { id: string; title: string; body: LegalBlock[] };
export type LegalDocument = { title: string; draftNote: string; sections: LegalSection[] };

export const LEGAL_DRAFT_DATE = "12 Dec 2026";

const operatorEn = "Space Time Studios UG (haftungsbeschränkt), c/o Boris Tankilewitsch, Mariannenplatz 21c, 10997 Berlin, Germany";
const operatorDe = "Space Time Studios UG (haftungsbeschränkt), c/o Boris Tankilewitsch, Mariannenplatz 21c, 10997 Berlin, Deutschland";
const serviceEmail = "hello@simbacasa.com";
const cancelUrl = "simbacasa.com/membership/cancel";
const withdrawUrl = "simbacasa.com/membership/withdraw";

export const termsDocuments: { en: LegalDocument; de: LegalDocument } = {
  en: {
    title: "Terms and Conditions",
    draftNote: "Draft pending legal review",
    sections: [
      { id: "operator", title: "1. Operator and service", body: [
        `SimbaCasa is operated by ${operatorEn}. Managing director Boris Tankilewitsch. Registered with Amtsgericht Charlottenburg, HRB 293058 B. Email ${serviceEmail}.`,
        "SimbaCasa operates an online noticeboard for home offers and searches, including home swaps. Members make their own arrangements directly. Rental and swap agreements are between the people involved. SimbaCasa does not collect rent or deposits or guarantee a home's availability, a match or performance of a member agreement.",
      ] },
      { id: "account", title: "2. Account and contact", body: [
        "SimbaCasa is for people aged 18 or over. Sign in with Telegram to apply to join the community. Once your application is approved and you complete account activation, including the identity check, you can browse and contact members without a paid publishing membership. Members are responsible for checking the home, listing details and permission to rent it out. See our Privacy Notice for who can see your information.",
        "After individual application approval and completion of the verification requirements, a one-time €5 joining contribution including the identity check activates your community account, unless you qualify for the six-week launch waiver. Verified community access carries no recurring charge.",
      ] },
      { id: "posting", title: "3. Posting and launch", body: [
        "Eligible members can post for free in the first six weeks from [LAUNCH DATE]. After that, you need valid publishing access to publish, relist or make substantial changes, including changes to photos or availability dates.",
        "Each eligible post published during the free launch keeps its own protection under normal listing rules. Maintaining or editing that protected post does not require membership. The protection cannot be transferred to a different post. Other eligible paid posts remain visible for seven days after paid access expires, then are hidden. The grace period does not allow new publishing. Recording a successful connection carries no charge.",
      ] },
      { id: "membership", title: "4. Annual publishing membership and payment", body: [
        "Happy Roar costs €20 per year and Mighty Roar costs €30 per year. Supporter Roar starts at €30 per year in whole euros. All amounts include applicable VAT and give the same publishing access. Before checkout we show the total, billing interval and cancellation conditions.",
        "Recurring membership runs until cancelled. Stripe charges the selected contribution annually in advance. If you choose a different contribution, it applies on your next billing date. Your billing date stays the same. Existing subscriptions keep their agreed billing interval and terms. Statutory rights remain in force.",
      ] },
      { id: "cancellation", title: "5. Failed payments and cancellation", body: [
        "If a renewal payment fails, we notify you. Verified community access continues. Existing eligible paid posts remain visible for seven days after paid access expires. New publishing requires a confirmed payment.",
        `You can cancel at any time with effect from the end of the current paid billing period in membership settings or through “Cancel membership” in the footer or at ${cancelUrl}. The statutory right to terminate for cause remains in force. Ordinary cancellation leaves verification and eligible live posts active.`,
      ] },
      { id: "withdrawal-information", title: "6. Consumer right of withdrawal", body: [
        `You have 14 days from the day the contract is concluded to withdraw without giving a reason. Tell ${operatorEn}, [PHONE], [WITHDRAWAL EMAIL] by a clear statement, such as a letter or email. You can also use “Withdraw from contract” in the footer or at ${withdrawUrl} or the model form below. Send the statement before the deadline to exercise your right in time.`,
        "For a valid withdrawal we refund all payments under the withdrawn contract without undue delay and within 14 days of receiving your statement. We use the same means of payment unless expressly agreed otherwise. We charge no refund fees or amount for use before withdrawal. Future charges under that contract stop. Posts published solely through the withdrawn membership are deactivated. They remain saved and can be republished with valid publishing access.",
        "Model withdrawal form",
        { list: [
          `To ${operatorEn}, [WITHDRAWAL EMAIL]`,
          "I/We (*) give notice that I/we (*) withdraw from my/our (*) contract for the following service: [membership/contract reference].",
          "Ordered on (*): [date].",
          "Name and address of consumer(s): [details].",
          "Date and signature (signature only for paper notices).",
          "(*) Delete as appropriate.",
        ] },
      ] },
      { id: "conduct", title: "7. Posts and conduct", body: [
        "Post genuine offers and searches with accurate prices, costs and dates. You must have the right to offer the home. Check required permissions and local rules, including subletting and short-term letting rules, before publishing. Only upload text and images you have permission to use. You allow us to store and display your post and images to run the service and count new posts in our daily city summary on Telegram.",
        "Use contact information only for the relevant post. Fraud, harassment, unlawful discrimination, misleading or duplicate posts and automated collection of member data are prohibited.",
      ] },
      { id: "moderation", title: "8. Reporting and moderation", body: [
        "Use [REPORTING URL] to report illegal content or breaches of these terms. Explain the issue and provide the link or another precise location if possible. We review reports and may hide or remove posts, restrict features or suspend accounts based on severity, repetition and urgency. Where practical we give members the opportunity to respond. We give affected members reasons and information about available remedies as required by law. For questions or challenges use [MODERATION CONTACT].",
      ] },
      { id: "statutory-rights", title: "9. Statutory rights", body: [
        "Statutory rules on service defects and liability apply. [INSERT CONSUMER DISPUTE RESOLUTION STATEMENT AFTER REVIEW.]",
      ] },
    ],
  },
  de: {
    title: "Allgemeine Geschäftsbedingungen",
    draftNote: "Entwurf zur rechtlichen Prüfung",
    sections: [
      { id: "de-anbieterin", title: "1. Anbieterin und Leistung", body: [
        `SimbaCasa wird von ${operatorDe}, betrieben. Geschäftsführer ist Boris Tankilewitsch. Handelsregister Amtsgericht Charlottenburg, HRB 293058 B. E-Mail ${serviceEmail}.`,
        "SimbaCasa betreibt ein digitales Schwarzes Brett für Wohnungsangebote und Wohnungsgesuche, einschließlich Wohnungstausch. Die Beteiligten treffen ihre Vereinbarungen direkt miteinander. Ein Miet- oder Tauschvertrag kommt zwischen den Beteiligten zustande. SimbaCasa nimmt keine Miete oder Kaution entgegen und garantiert weder die Verfügbarkeit einer Unterkunft noch das Zustandekommen oder die Erfüllung einer Vereinbarung.",
      ] },
      { id: "de-konto", title: "2. Konto und Kontakt", body: [
        "SimbaCasa richtet sich an Personen ab 18 Jahren. Melde dich über Telegram an, um dich für die Community zu bewerben. Wenn wir deine Bewerbung angenommen haben und dein Konto nach der Identitätsprüfung freigeschaltet ist, kannst du Beiträge ansehen und Mitglieder ohne kostenpflichtige Mitgliedschaft fürs Veröffentlichen kontaktieren. Die Berechtigung zur Vermietung, die Unterkunft und die Angaben zum Beitrag prüfen die Beteiligten selbst. Angaben zur Sichtbarkeit findest du in der Datenschutzerklärung.",
        "Nach der individuellen Zusage und der erforderlichen Verifizierung schaltet der einmalige Beitrittsbeitrag von 5 € inklusive Identitätsprüfung dein Konto frei. Für berechtigte Bewerbungen aus der sechswöchigen Startphase entfällt der Beitrag. Für den verifizierten Community-Zugang fallen keine laufenden Kosten an.",
      ] },
      { id: "de-veroeffentlichungen", title: "3. Veröffentlichungen und Startphase", body: [
        "In den ersten sechs Wochen ab [STARTDATUM] können berechtigte Mitglieder kostenlos veröffentlichen. Danach ist für neue Angebote und Gesuche, erneute Veröffentlichungen und wesentliche Änderungen, etwa an Fotos oder Verfügbarkeitszeiträumen, eine gültige Veröffentlichungsberechtigung erforderlich.",
        "Jeder berechtigte Beitrag aus der Startphase bleibt nach den allgemeinen Beitragsregeln geschützt. Für die Pflege oder Bearbeitung dieses Beitrags brauchst du keine Mitgliedschaft. Der Schutz lässt sich nicht auf einen anderen Beitrag übertragen. Andere berechtigte bezahlte Beiträge bleiben nach Ablauf der Mitgliedschaft sieben Tage sichtbar und werden dann ausgeblendet. Bestätigungen, begrenzte sachliche Korrekturen, Preis- und Budgetsenkungen sowie das Abschließen, Deaktivieren oder Löschen eines Beitrags bleiben kostenlos. Ein Beitrag nach erfolgreicher Wohnungsvermittlung ist freiwillig.",
      ] },
      { id: "mitgliedschaft", title: "4. Mitgliedschaft und Zahlung", body: [
        "Happy Roar kostet 20 € pro Jahr, Mighty Roar 30 € pro Jahr. Bei Supporter Roar wählst du einen vollen Eurobetrag ab 30 € pro Jahr. Alle Beträge enthalten die jeweils geltende Mehrwertsteuer und bieten dieselben Möglichkeiten. Vor dem Bezahlen zeigen wir Gesamtpreis, Abrechnungszeitraum und Kündigungsbedingungen.",
        "Die laufende Mitgliedschaft verlängert sich bis zur Kündigung jährlich. Stripe zieht den Jahresbeitrag im Voraus ein. Eine von dir veranlasste Beitragsänderung gilt ab dem nächsten Abrechnungstermin. Der Abrechnungstermin bleibt gleich. Bei bestehenden Mitgliedschaften gelten der vereinbarte Abrechnungszeitraum und die bisherigen Bedingungen weiter. Gesetzliche Rechte bleiben erhalten.",
      ] },
      { id: "de-kuendigung", title: "5. Fehlgeschlagene Zahlung und Kündigung", body: [
        "Wenn eine Verlängerungszahlung fehlschlägt, benachrichtigen wir dich. Der verifizierte Community-Zugang bleibt bestehen. Berechtigte bezahlte Beiträge bleiben nach Ende des bezahlten Zeitraums sieben Tage sichtbar. Neue Veröffentlichungen erfordern eine bestätigte Zahlung.",
        `Du kannst jederzeit zum Ende des laufenden bezahlten Abrechnungszeitraums kündigen. Nutze dafür die Mitgliedschaftseinstellungen oder die Schaltfläche „Verträge hier kündigen“ unter ${cancelUrl}. Das gesetzliche Recht zur außerordentlichen Kündigung bleibt bestehen. Deine Verifizierung und berechtigte laufende Beiträge bleiben bei einer gewöhnlichen Kündigung bestehen.`,
      ] },
      { id: "widerrufsbelehrung", title: "6. Widerrufsbelehrung für Verbraucherinnen und Verbraucher", body: [
        `Du hast das Recht, diesen Vertrag binnen 14 Tagen ohne Angabe von Gründen zu widerrufen. Die Frist beginnt mit dem Tag des Vertragsschlusses. Um dein Widerrufsrecht auszuüben, informiere ${operatorDe}, [TELEFON], [WIDERRUFS-E-MAIL], durch eine eindeutige Erklärung, etwa per Brief oder E-Mail. Du kannst auch „Vertrag widerrufen“ in der Fußzeile oder unter ${withdrawUrl} oder das folgende Musterformular verwenden. Zur Fristwahrung genügt es, die Erklärung vor Ablauf der Frist abzusenden.`,
        "Bei einem wirksamen Widerruf erstatten wir alle Zahlungen aus dem widerrufenen Vertrag unverzüglich und spätestens binnen 14 Tagen ab Eingang der Erklärung. Wir verwenden dasselbe Zahlungsmittel, es sei denn, wir haben mit dir ausdrücklich etwas anderes vereinbart. Es fallen keine Rückzahlungsentgelte an. Wir berechnen keinen Wertersatz für die bisherige Nutzung. Künftige Abbuchungen aus diesem Vertrag stellen wir ein. Beiträge, deren Veröffentlichung ausschließlich auf der widerrufenen Mitgliedschaft beruhte, werden deaktiviert. Sie bleiben gespeichert und können mit gültiger Berechtigung erneut veröffentlicht werden.",
        "Muster-Widerrufsformular",
        { list: [
          `An ${operatorDe}, [WIDERRUFS-E-MAIL]`,
          "Hiermit widerrufe(n) ich/wir (*) den von mir/uns (*) abgeschlossenen Vertrag über folgende Dienstleistung: [Mitgliedschaft/Vertragsreferenz].",
          "Bestellt am (*): [Datum]",
          "Name und Anschrift der Verbraucherinnen oder Verbraucher: [Angaben]",
          "Datum und Unterschrift (Unterschrift nur bei Mitteilung auf Papier).",
          "(*) Unzutreffendes streichen.",
        ] },
      ] },
      { id: "de-verhalten", title: "7. Beiträge und Verhalten", body: [
        "Veröffentliche echte Angebote und Gesuche mit zutreffenden Angaben zu Preisen, Kosten und Verfügbarkeit. Bei einem Angebot musst du zur Überlassung berechtigt sein. Kläre vorab erforderliche Zustimmungen und örtliche Vorgaben, etwa zur Untervermietung und Zweckentfremdung. Lade nur Texte und Bilder hoch, die du verwenden darfst. Du erlaubst uns, deine Beiträge und Bilder zur Bereitstellung des Dienstes zu speichern und anzuzeigen und neue Beiträge in unserer täglichen Telegram-Übersicht pro Stadt mitzuzählen.",
        "Nutze Kontaktdaten ausschließlich für den jeweiligen Beitrag. Betrug, Belästigung, rechtswidrige Diskriminierung, irreführende oder doppelte Beiträge und automatisiertes Sammeln von Mitgliederdaten sind untersagt.",
      ] },
      { id: "de-moderation", title: "8. Meldungen und Moderation", body: [
        "Über [MELDEWEG/URL] kannst du rechtswidrige Inhalte sowie Verstöße gegen diese Bedingungen melden. Beschreibe den Grund und gib möglichst den Link oder eine andere eindeutige Fundstelle an. Wir prüfen Meldungen und können je nach Schwere, Wiederholung und Dringlichkeit Beiträge ausblenden oder entfernen, Funktionen einschränken oder Konten sperren. Soweit möglich geben wir Gelegenheit zur Stellungnahme. Betroffene erhalten nach Maßgabe der gesetzlichen Vorgaben eine Begründung und Informationen zu verfügbaren Rechtsbehelfen. Rückfragen und Anfechtungen gehen an [MODERATIONS-KONTAKT].",
      ] },
      { id: "de-gesetzliche-rechte", title: "9. Gesetzliche Rechte", body: [
        "Für unsere Leistungen gelten die gesetzlichen Mängel- und Haftungsregeln. [VSBG-ANGABE ZUR VERBRAUCHERSCHLICHTUNG NACH PRÜFUNG EINFÜGEN.]",
      ] },
    ],
  },
};

export const privacyDocuments: { en: LegalDocument; de: LegalDocument } = {
  en: {
    title: "Privacy Notice",
    draftNote: "Draft pending legal review",
    sections: [
      { id: "controller", title: "1. Controller and contact", body: [
        `${operatorEn}. Managing director Boris Tankilewitsch. For privacy requests use [PRIVACY EMAIL]. [DATA PROTECTION OFFICER CONTACT IF APPOINTED.]`,
      ] },
      { id: "account", title: "2. Website, sign-in and profile", body: [
        "When you visit, we process your IP address, the time and page requested, and technical browser and log data to provide the site, troubleshoot and maintain security. Our lawful basis is our legitimate interest in operating a secure service (Article 6(1)(f) GDPR). We use cookies strictly necessary for sign-in and session management under section 25(2)(2) TDDDG.",
        "Telegram supplies your account ID and, where available, your name, username and profile photo. We use these for sign-in, community membership checks and account-related bot messages. To review your application, we record your answer and, where applicable, the member who invited you. If you choose to provide a social media or personal website link with your application, only authorised HQ reviewers can see it. We do not add it to your member profile. Approved, signed-in members can see your display name and profile information you choose to display. We process data needed to provide your account and take steps at your request before entering a contract (Article 6(1)(b)). Where admission checks prevent misuse, we rely on our legitimate interest in protecting the community (Article 6(1)(f)). You need Telegram sign-in and a reachable bot to use the account. Optional profile fields can be left blank.",
        "If you join through a personal invitation link, we record the relationship to the inviting member. Once your account is approved and the inviter is authorised to view your profile, their invitation history shows your display name, visible profile photo (if available) and that you have joined. They receive a one-time notification with your display name and a link to your profile. Pending or rejected applications and private contact details are not disclosed through this feature. The purpose is transparency about the use of personal invitation links and prevention of misuse. We rely on our legitimate interest in these purposes (Article 6(1)(f) GDPR). You may object to this processing as described in section 8.",
        "We collect an account email when you apply and use it to keep your account accessible independently of Telegram and to send essential account messages. A single-use confirmation link verifies ownership. The verification link expires after 30 minutes. We store the confirmed address and verification time privately and keep the billing email separate. We use account email to provide your account and take steps you request before entering a contract (Article 6(1)(b) GDPR). Your address is not visible to other members and is not added to a marketing list.",
      ] },
      { id: "id-photos", title: "3. Identity checks", body: [
        "To unlock contact access, the SimbaCasa team checks your identity manually. We use [PHOTOS AND ID FIELDS ACTUALLY REQUESTED]. Authorised admins can open the privately stored files for review. We log access and keep the result, time and reviewer separately. We remove photos after the review decision or account deletion. Pending checks, review records, access logs and backups follow [RETENTION PERIODS AND DELETION PROCESS]. We rely on our legitimate interest in preventing identity misuse and enabling safer contact (Article 6(1)(f)). [CONFIRM THE PRODUCTION WORKFLOW.]",
      ] },
      { id: "posts", title: "4. Posts, maps, contact and matching", body: [
        "We process descriptions, photos, prices, budgets, dates and locations to publish and match offers and searches. For offers, we ask for the city and, when available, an optional neighbourhood. We use approximate location data for discovery and matching. Visitors can discover cities on the NoticeGlobe. Signed-in applicants can also see city-level activity totals. Full posts are available to approved members who have completed account activation, including identity verification. Please share exact residential addresses privately when arranging a stay. Older property addresses are being phased out of our listing records. Billing and verification data are handled separately. The Telegram group receives daily city-level counts of newly published offers and searches.",
        "Approved members who have completed account activation can reveal the other person's Telegram handle for a post, where available. We log contact reveals to prevent misuse. If you mark a post as completed we may record stay details and the selected member. Admins can access private feedback and reports to follow up.",
        "We use rules such as location, dates and budget to match posts. We rely on Article 6(1)(b) for posts, searches and contact. We rely on our legitimate interest in protecting the community for abuse prevention, reports, moderation and private feedback (Article 6(1)(f)).",
        "If you use the optional AI draft tool, the submitted text is sent to Anthropic to extract post fields [CONFIRM PRODUCTION DATA FLOW AND RECIPIENT]. You can review the draft before publishing or use the manual form. We rely on Article 6(1)(b) for this step you request. Matching at launch uses rules.",
      ] },
      { id: "payments", title: "5. Payment and contract communications", body: [
        "When you buy a membership, Stripe processes payment and the contact, billing and payment information requested at checkout. We receive and store your contact email, contribution, status, contract and payment references and records of invoices, cancellations and withdrawals. We use them for billing, confirmation, payment updates and contract administration (Article 6(1)(b)) and to meet accounting and tax duties (Article 6(1)(c)). We do not process card or bank details you enter directly into Stripe. We send transactional emails through [CONFIRM PRODUCTION EMAIL PROVIDER]. If you request membership support, we record the request and when the team contacts you. Only authorised HQ staff can view the request. The contact form does not collect financial documents.",
      ] },
      { id: "recipients", title: "6. Recipients and processing outside the EEA", body: [
        "Authorised team members and providers needed to operate the service can receive data. They include Vercel (hosting), Neon on AWS (database), Cloudflare R2 (images and ID photos where applicable), Telegram (sign-in, group posts and bot), Stripe (payments), [EMAIL PROVIDER] and [ANTHROPIC CONTRACTING ENTITY] when you use optional drafting. We use Photon with OpenStreetMap data and OpenFreeMap for location search and maps. [CONFIRM WHO RECEIVES SEARCH QUERIES, COORDINATES AND IP ADDRESSES IN PRODUCTION.]",
        "Telegram also processes information under its own privacy policy. Stripe is a separate controller for certain processing to meet its own legal obligations [VERIFY ROLES]. [ADD CONTRACTING ENTITY, ROLE, RELEVANT DESTINATION COUNTRIES AND TRANSFER BASIS FOR EACH PROVIDER. FOR TRANSFERS OUTSIDE THE EEA IDENTIFY ADEQUACY DECISIONS OR SAFEGUARDS AND HOW TO OBTAIN A COPY.]",
      ] },
      { id: "retention", title: "7. Retention and deletion", body: [
        "We generally keep your account and profile until account deletion. Posts whose dates have passed may be archived. When you delete your account, we remove the account and posts from the service and arrange deletion of associated images and bot posts. Failed deletions by connected services may be retried. We retain records still needed to meet legal duties or establish, exercise or defend claims for the relevant period and use them for those purposes.",
        "Deleted accounts are no longer displayed in the visible invitation history.",
      ] },
      { id: "rights", title: "8. Your rights", body: [
        "You can request access and correction. Subject to the statutory conditions, you can request erasure, restriction and portability. You can object to processing based on legitimate interests on grounds relating to your particular situation. Where we rely on consent, you can withdraw it at any time with effect for the future. Contact [PRIVACY EMAIL]. You can complain to a supervisory authority, such as the Berlin Commissioner for Data Protection and Freedom of Information or the authority where you live or work. In Profile you can edit your details and request account deletion. [VERIFY WHETHER ARTICLE 22 AUTOMATED DECISION-MAKING APPLIES BEFORE PUBLICATION.]",
      ] },
      { id: "analytics", title: "9. Google Analytics 4", body: [
        "If you allow analytics, we use Google Analytics 4 from Google Ireland Limited to understand how people use SimbaCasa. We send views of selected public pages with a fixed title and a site URL stripped of query parameters and fragments. We also send predefined action names for invitation routes, starting and submitting an application, starting joining or annual membership checkout, choosing an annual contribution option, publishing an offer or search, reactivating a membership, scheduling a billing interval change, and recording a successful home connection.",
        "SimbaCasa sends the action name without form contents or individual details such as account or listing identifiers, email addresses, exact addresses, payment amounts or card details. The integration leaves the referring page blank. Google receives a random browser identifier and may process browser or device information, approximate location and timestamps. Google receives the IP address with the connection and says Analytics does not log or store individual IP addresses.",
        "We keep your choice in browser storage without a fixed expiry, until you change it or clear site data. After opt-in we also store a random browser identifier without a fixed expiry. Withdrawal removes that identifier and any accessible analytics cookies, while keeping your refusal so analytics stays off. The Google tag runs separately from SimbaCasa cookies.",
        "We rely on your consent under Article 6(1)(a) GDPR and § 25(1) TDDDG. You can withdraw consent at any time using Cookie settings in this section. This stops further collection. It does not affect the lawfulness of processing before withdrawal.",
        "Google may process data outside the EEA. Google’s data processing terms describe applicable transfer safeguards, including standard contractual clauses where required. See https://business.safety.google/adsprocessorterms/ and https://policies.google.com/privacy. [Verify accepted terms, international transfer safeguards and actual property retention before launch.] Proposed GA4 settings are two months for user- and event-level data, with user-data retention not reset by new activity. The live property settings have not been verified. This setting does not govern standard aggregated reports.",
      ] },
    ],
  },
  de: {
    title: "Datenschutzerklärung",
    draftNote: "Entwurf zur rechtlichen Prüfung",
    sections: [
      { id: "de-verantwortliche", title: "1. Verantwortliche und Kontakt", body: [
        `${operatorDe}. Geschäftsführer Boris Tankilewitsch. Datenschutzanfragen an [DATENSCHUTZ-E-MAIL]. [KONTAKT DES DATENSCHUTZBEAUFTRAGTEN, FALLS BENANNT.]`,
      ] },
      { id: "de-konto", title: "2. Website, Anmeldung und Profil", body: [
        "Beim Seitenaufruf verarbeiten wir IP-Adresse, Zeitpunkt, angeforderte Seite sowie technische Browser- und Protokolldaten zur Bereitstellung, Fehlerbehebung und Sicherheit. Grundlage ist unser berechtigtes Interesse an einem sicheren Betrieb (Art. 6 Abs. 1 lit. f DSGVO). Wir verwenden für Anmeldung und Sitzung technisch erforderliche Cookies. Der Zugriff auf dein Endgerät hierfür beruht auf § 25 Abs. 2 Nr. 2 TDDDG.",
        "Von Telegram erhalten wir deine Konto-ID sowie je nach Profil Name, Benutzername und Profilfoto. Wir verwenden sie zur Anmeldung, zur Prüfung der Telegram-Community-Mitgliedschaft und für kontobezogene Bot-Nachrichten. Für die Aufnahmeprüfung speichern wir deine Bewerbungsantwort und gegebenenfalls, von wem du eingeladen wurdest. Wenn du bei der Bewerbung einen Link zu einem Social-Media-Profil oder einer persönlichen Website angibst, sehen ihn nur die zuständigen Personen im HQ. Der Link wird nicht in dein Mitgliederprofil übernommen. Freigeschaltete, angemeldete Mitglieder können deinen Anzeigenamen und die Profilinformationen sehen, die du zur Anzeige hinterlegst. Wir verarbeiten die erforderlichen Daten zur Bereitstellung des Kontos und für vorvertragliche Maßnahmen auf deine Anfrage (Art. 6 Abs. 1 lit. b DSGVO). Soweit Aufnahmekontrollen der Missbrauchsprävention dienen, beruht dies auf unserem berechtigten Interesse am Schutz der Community (lit. f). Telegram-Anmeldung und die Erreichbarkeit über den Bot sind für die Kontonutzung erforderlich. Freiwillige Profilfelder kannst du leer lassen.",
        "Wenn du über einen persönlichen Einladungslink beitrittst, speichern wir die Zuordnung zum einladenden Mitglied. Sobald dein Konto freigeschaltet ist und das einladende Mitglied dein Profil sehen darf, zeigen wir ihm in seiner Einladungsübersicht deinen Anzeigenamen, dein sichtbares Profilfoto (falls vorhanden) und deinen Beitritt an. Es erhält einmalig eine Benachrichtigung mit deinem Anzeigenamen und einem Link zu deinem Profil. Offene oder abgelehnte Bewerbungen sowie private Kontaktdaten werden dabei nicht offengelegt. Zweck ist die Transparenz über die Nutzung persönlicher Einladungslinks und die Missbrauchsprävention. Rechtsgrundlage ist unser berechtigtes Interesse hieran (Art. 6 Abs. 1 lit. f DSGVO). Du kannst dieser Verarbeitung nach Maßgabe von Abschnitt 8 widersprechen.",
        "Bei der Bewerbung erheben wir deine Konto-E-Mail-Adresse. Damit kann dein Konto unabhängig von Telegram erreichbar bleiben. Wir nutzen die Adresse für notwendige Kontonachrichten. Ein einmaliger Bestätigungslink weist nach, dass dir die Adresse gehört. Der Link läuft nach 30 Minuten ab. Wir speichern die bestätigte Adresse und den Bestätigungszeitpunkt vertraulich und führen die Rechnungsadresse getrennt. Rechtsgrundlage sind die Bereitstellung des Kontos und vorvertragliche Maßnahmen auf deine Anfrage (Art. 6 Abs. 1 lit. b DSGVO). Andere Mitglieder sehen deine Adresse nicht. Wir nehmen sie nicht in einen Marketingverteiler auf.",
      ] },
      { id: "de-ausweisfotos", title: "3. Identitätsprüfung", body: [
        "Wenn du die Kontaktfunktion freischalten möchtest, prüft das SimbaCasa-Team deine Identität manuell. Dafür verwenden wir [TATSÄCHLICH ANGEFORDERTE FOTOS UND AUSWEISFELDER]. Berechtigte Admins können die privat gespeicherten Fotos für die Prüfung öffnen. Wir protokollieren den Zugriff und speichern Prüfergebnis, Zeitpunkt und prüfende Person getrennt. Die Fotos werden nach der Entscheidung oder bei Kontolöschung entfernt. Für unbearbeitete Anträge, Prüfvermerke, Zugriffsprotokolle und Sicherungskopien gelten [FRISTEN UND LÖSCHABLÄUFE]. Grundlage ist unser berechtigtes Interesse, Identitätsmissbrauch vorzubeugen und sichere Kontakte zu ermöglichen (Art. 6 Abs. 1 lit. f DSGVO). [DIESE PASSAGE GILT FÜR DEN BESTÄTIGTEN PRODUKTIONSABLAUF.]",
      ] },
      { id: "de-beitraege", title: "4. Beiträge, Karten, Kontakt und Matching", body: [
        "Für die Veröffentlichung und den Abgleich von Angeboten und Gesuchen verarbeiten wir Texte, Fotos, Preise, Budget, Zeiträume und Ortsangaben. Für Angebote fragen wir nach der Stadt und, falls verfügbar, optional nach dem Stadtteil. Für die Suche und den Abgleich nutzen wir ungefähre Ortsdaten. Gäste können auf dem NoticeGlobe Städte entdecken. Wer angemeldet ist und sich noch im Bewerbungsverfahren befindet, sieht zusätzlich, wie viele Angebote und Gesuche es pro Stadt gibt. Vollständige Beiträge sind Mitgliedern zugänglich, deren Bewerbung angenommen und deren Konto freigeschaltet wurde. Bitte teilt genaue Wohnadressen privat, wenn ihr einen Aufenthalt vereinbart. Ältere Wohnadressen entfernen wir schrittweise aus den Angebotsdaten. Zahlungs- und Verifizierungsdaten behandeln wir getrennt. In der Telegram-Gruppe teilen wir täglich die Anzahl neu veröffentlichter Angebote und Gesuche pro Stadt.",
        "Mitglieder mit freigeschaltetem Konto können zu einem Beitrag den Telegram-Benutzernamen der anderen Person abrufen, sofern verfügbar. Wir protokollieren Abrufe, um Missbrauch entgegenzuwirken. Wenn du einen Beitrag als erledigt markierst, können wir Angaben zum Aufenthalt und zum ausgewählten Mitglied speichern. Das Admin-Team kann vertrauliches Feedback und Meldungen zur Bearbeitung einsehen.",
        "Wir gleichen Beiträge anhand von Regeln wie Ort, Zeitraum und Budget ab. Grundlage für Beiträge, Suche und Kontakt ist Art. 6 Abs. 1 lit. b DSGVO. Für Missbrauchsprävention, Meldungen, Moderation und vertrauliches Feedback stützen wir uns auf unser berechtigtes Interesse am Schutz der Community (lit. f).",
        "Wenn du die optionale KI-Eingabe für einen Beitragsentwurf nutzt, wird der eingegebene Text zur Extraktion von Beitragsfeldern an Anthropic übermittelt [PRODUKTIONSDATENFLUSS UND EMPFÄNGER BESTÄTIGEN]. Du kannst den Entwurf vor Veröffentlichung prüfen oder das Formular verwenden. Grundlage für diesen von dir angeforderten Schritt ist Art. 6 Abs. 1 lit. b DSGVO. Das Matching zum Start verwendet Regeln.",
      ] },
      { id: "de-zahlungen", title: "5. Zahlungen und Vertragskommunikation", body: [
        "Beim Abschluss einer Mitgliedschaft verarbeitet Stripe die Zahlung und die im Checkout abgefragten Kontakt-, Abrechnungs- und Zahlungsdaten. Wir erhalten und speichern insbesondere die Kontakt-E-Mail, den Beitrag, Status, Vertrags- und Zahlungsreferenzen sowie Daten zu Rechnungen, Kündigungen und Widerrufen. Wir verwenden diese Angaben für Abrechnung, Vertragsbestätigung, Zahlungsinformationen und Vertragsverwaltung (Art. 6 Abs. 1 lit. b DSGVO) sowie für gesetzliche Buchführungs- und Steuerpflichten (lit. c). Karten- oder Kontodaten, die du direkt bei Stripe eingibst, verarbeiten wir nicht selbst. Transaktions-E-Mails versenden wir über [PRODUKTIVEN VERSANDDIENST BESTÄTIGEN]. Wenn du uns wegen des Mitgliedschaftsbeitrags um Kontakt bittest, speichern wir deine Anfrage und wann sich unser Team meldet. Nur berechtigte Mitarbeitende können deine Anfrage sehen. Das Kontaktformular erfasst keine Finanzunterlagen. Wenn du uns wegen des Mitgliedschaftsbeitrags um Kontakt bittest, speichern wir deine Anfrage und wann sich unser Team meldet. Nur berechtigte Mitarbeitende können deine Anfrage sehen. Das Kontaktformular erfasst keine Finanzunterlagen.",
      ] },
      { id: "de-empfaenger", title: "6. Empfänger und Verarbeitung außerhalb des EWR", body: [
        "Zugriff erhalten berechtigte Teammitglieder und die für den Dienst erforderlichen Anbieter. Dazu gehören Vercel (Hosting), Neon auf AWS (Datenbank), Cloudflare R2 (Bilder und gegebenenfalls Ausweisfotos), Telegram (Anmeldung, Gruppenbeiträge und Bot), Stripe (Zahlungen), [E-MAIL-DIENST] und bei Nutzung der optionalen Entwurfshilfe [ANTHROPIC-VERTRAGSPARTNER]. Für Ortssuche und Karten nutzen wir Photon mit OpenStreetMap-Daten und OpenFreeMap. [WER SUCHANFRAGEN, KOORDINATEN UND IP-ADRESSEN ERHÄLT, NACH PRODUKTIONSPRÜFUNG PRÄZISIEREN.]",
        "Telegram verarbeitet Daten auch nach seiner eigenen Datenschutzerklärung. Stripe verarbeitet bestimmte Daten in eigener Verantwortung, soweit es eigene rechtliche Pflichten erfüllt [ROLLEN BESTÄTIGEN]. [PRO ANBIETER VERTRAGSPARTNER, ROLLE, RELEVANTE EMPFÄNGERLÄNDER UND TRANSFERGRUNDLAGE ERGÄNZEN. BEI ÜBERMITTLUNGEN AUSSERHALB DES EWR ANGEMESSENHEITSBESCHLUSS ODER GARANTIEN NENNEN UND ERKLÄREN, WIE EINE KOPIE ERHÄLTLICH IST.]",
      ] },
      { id: "de-speicherdauer", title: "7. Speicherdauer und Kontolöschung", body: [
        "Konto und Profil speichern wir grundsätzlich bis zur Kontolöschung. Beiträge mit abgelaufenen Zeiträumen können archiviert werden. Bei Kontolöschung nehmen wir Konto und Beiträge aus dem Dienst und veranlassen die Entfernung zugehöriger Bilder und Bot-Beiträge. Fehlgeschlagene Löschungen bei eingebundenen Diensten können erneut angestoßen werden. Daten, die wir aufgrund gesetzlicher Pflichten oder zur Durchsetzung oder Abwehr von Ansprüchen weiterhin benötigen, speichern wir zweckgebunden bis zum Ende der jeweiligen Frist.",
        "Gelöschte Konten werden nicht mehr in der sichtbaren Einladungsübersicht angezeigt.",
      ] },
      { id: "de-rechte", title: "8. Deine Rechte", body: [
        "Du kannst Auskunft und Berichtigung verlangen. Unter den gesetzlichen Voraussetzungen hast du Anspruch auf Löschung, Einschränkung und Datenübertragbarkeit. Einer Verarbeitung auf Grundlage berechtigter Interessen kannst du aus Gründen, die sich aus deiner besonderen Situation ergeben, widersprechen. Eine Einwilligung kannst du, soweit wir uns darauf stützen, jederzeit mit Wirkung für die Zukunft widerrufen. Wende dich an [DATENSCHUTZ-E-MAIL]. Du kannst dich bei einer Datenschutzaufsicht beschweren, etwa bei der Berliner Beauftragten für Datenschutz und Informationsfreiheit oder bei der Behörde an deinem Wohn- oder Arbeitsort. Im Profil kannst du Angaben ändern und die Kontolöschung anstoßen. [EINSATZ AUTOMATISIERTER ENTSCHEIDUNGEN NACH ART. 22 DSGVO VOR VERÖFFENTLICHUNG PRÜFEN.]",
      ] },
      { id: "de-analytics", title: "9. Google Analytics 4", body: [
        "Wenn du zustimmst, nutzen wir Google Analytics 4 von Google Ireland Limited, um besser zu verstehen, wie SimbaCasa genutzt wird. Wir senden Aufrufe ausgewählter öffentlicher Seiten mit festem Titel und einer URL ohne Abfrageparameter oder Fragmente. Wir senden außerdem festgelegte Aktionsnamen für den Einladungsweg, den Beginn und das Absenden einer Bewerbung, den Start einer Zahlung für den Beitritt oder die Jahresmitgliedschaft, die Wahl einer Beitragsoption, das Veröffentlichen eines Angebots oder Gesuchs, die Reaktivierung einer Mitgliedschaft, einen geplanten Wechsel des Abrechnungsintervalls und das Melden einer erfolgreichen Wohnungsvermittlung.",
        "SimbaCasa sendet den Aktionsnamen ohne Formularinhalte oder Angaben wie Konto- oder Inseratskennungen, E-Mail-Adressen, genaue Adressen, Zahlungsbeträge oder Kartendaten. Das Feld für die verweisende Seite bleibt leer. Google erhält eine zufällige Browserkennung und kann Browser- und Gerätedaten, den ungefähren Standort und Zeitangaben verarbeiten. Bei der Verbindung erhält Google die IP-Adresse. Laut Google werden einzelne IP-Adressen in Analytics weder protokolliert noch gespeichert.",
        "Deine Auswahl bleibt ohne festes Ablaufdatum im Browserspeicher, bis du sie änderst oder die Website-Daten löschst. Nach der Zustimmung speichern wir auch eine zufällige Browserkennung ohne festes Ablaufdatum. Beim Widerruf löschen wir diese Kennung und alle erreichbaren Analytics-Cookies. Deine Ablehnung bleibt gespeichert, damit Analytics ausgeschaltet bleibt. Der Google-Tag läuft getrennt von SimbaCasa-Cookies.",
        "Rechtsgrundlagen sind deine Einwilligung nach Art. 6 Abs. 1 lit. a DSGVO und § 25 Abs. 1 TDDDG. Du kannst sie jederzeit über die Cookie-Einstellungen in diesem Abschnitt widerrufen. Dadurch endet die weitere Erfassung. Die Rechtmäßigkeit der vorherigen Verarbeitung bleibt unberührt.",
        "Google kann Daten außerhalb des EWR verarbeiten. Die Datenverarbeitungsbedingungen von Google beschreiben die einschlägigen Garantien, darunter erforderlichenfalls Standardvertragsklauseln. Siehe https://business.safety.google/adsprocessorterms/ und https://policies.google.com/privacy. [Akzeptierte Bedingungen, Garantien für Drittlandübermittlungen und tatsächliche Speicherdauer vor dem Start prüfen.] Für Nutzer- und Ereignisdaten sind zwei Monate vorgesehen. Neue Aktivitäten sollen die Frist für Nutzerdaten nicht neu starten. Die Einstellungen der verwendeten GA4-Property sind noch nicht geprüft. Für standardmäßig aggregierte Berichte gilt diese Frist nicht.",
      ] },
    ],
  },
};

export const legalNoticeDocuments: Record<"en" | "de", LegalDocument> = {
  en: {
    title: "Legal Notice",
    draftNote: termsDocuments.en.draftNote,
    sections: [{ id: "operator", title: "Operator and contact", body: termsDocuments.en.sections[0].body.slice(0, 1) }],
  },
  de: {
    title: "Impressum",
    draftNote: termsDocuments.de.draftNote,
    sections: [{ id: "anbieterin", title: "Anbieterin und Kontakt", body: termsDocuments.de.sections[0].body.slice(0, 1) }],
  },
};
