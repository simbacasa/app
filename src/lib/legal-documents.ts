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

export const privacyDocuments: Record<"en" | "de", LegalDocument> = {
  en: {
    title: "Privacy Notice",
    draftNote: "For technical and legal review",
    sections: [
      { id: "controller", title: "1. Controller and contact", body: [
        "The controller is Space Time Studios UG (haftungsbeschränkt), c/o Boris Tankilewitsch, Mariannenplatz 21c, 10997 Berlin, Germany. Managing director: Boris Tankilewitsch. For privacy requests and to exercise your rights, contact hello@simbacasa.com.",
      ] },
      { id: "account", title: "2. Website, sign-in and profile", body: [
        "When you visit, we process your IP address, the time and page requested, and technical browser and log data to provide the website, troubleshoot problems and maintain security. Our lawful basis is our legitimate interest in a secure and reliable service (Article 6(1)(f) GDPR). Logs are kept only as long as needed for these purposes (see section 7). We use cookies and similar storage strictly necessary for sign-in, sessions and security under section 25(2)(2) TDDDG. The relevant personal data is processed under Article 6(1)(b) or (f) GDPR according to its purpose. Optional analytics requires your consent (see section 9).",
        "Telegram supplies your account ID and, where available, your name, username and profile photo. We use these for sign-in, Telegram group membership checks when relevant to an invitation and account-related bot messages. We may record who invited you, your application answer and a social media or website link you choose to provide for individual application review. The link and application answer are only accessible to authorised staff and are not displayed in your member profile.",
        "We collect your email address during application, verify it using a single-use link and store the verified address and verification time. We use it for account administration, admission and essential account messages. Other members cannot see it. We handle a separate billing email where applicable. Telegram sign-in does not replace email verification, identity verification or the admission decision. Applying does not by itself add your email to a marketing list.",
        "We process the necessary information to provide your account and take steps you request before entering a contract (Article 6(1)(b) GDPR). Where admission and abuse checks are necessary, we rely on our legitimate interest in protecting the community (Article 6(1)(f) GDPR). Normal admission and access require a valid invitation, Telegram sign-in, verified email, the necessary application and identity information, agreement to the terms and activation. Without the required information we cannot complete the relevant review or provide the corresponding access. Optional profile fields can be left blank.",
        "Only activated, authorised members can see your display name and profile information you choose to display. If you join through a personal invitation link, we record the relationship to the inviting member. Once your account is activated and they are authorised to view your profile, their invitation history may show your display name, visible profile photo and that you have joined. They may receive a one-time notification with your display name and profile link. Pending or rejected applications and private contact details are not disclosed through this feature. We rely on our legitimate interest in transparency about invitations and preventing misuse (Article 6(1)(f) GDPR). You may object as described in section 8.",
      ] },
      { id: "id-photos", title: "3. Identity checks", body: [
        "Identity verification is part of the application review. During the launch, the SimbaCasa team manually checks the identity evidence requested during the verification process, including the requested identity document photographs or a photograph linking you to that identity where needed. We use the evidence only for identity verification and never display it to other members. Only specifically authorised staff can open the privately stored files, and access is logged.",
        "Once we save the final decision, we remove the image references and start deleting the files. If deletion fails, we retry it. We keep the result, time and necessary review records.",
        "We rely on our legitimate interest in preventing identity misuse and enabling safer contact (Article 6(1)(f) GDPR). Admission is not decided solely by automation. If we later use an external identity verification provider, we will update this information before introducing it.",
      ] },
      { id: "posts", title: "4. Posts, maps, contact and matching", body: [
        "We process descriptions, photos, prices, budgets, dates and locations to publish and match offers and searches. For offers, we ask for the city and, where available, the neighbourhood. We use approximate geographic data for discovery, maps and matching. An exact home address is not required for publication and should not be entered; any older address data is subject to deletion or minimisation. Billing and identity verification data are processed separately.",
        "Signed-in applicants who have not yet been fully activated can see city information and aggregated activity counts in the restricted NoticeGlobe as applicable. Individual offers and searches, photos, prices, dates, member information and contact actions are only available to activated, authorised members. When we publish a Telegram activity summary, it contains city-level counts of new offers and searches and a website link, not individual listings, photos, prices, dates or contact details. During the transition, members may also post their own messages on Telegram; Telegram independently processes those messages.",
        "Activated, authorised members can reveal the other person's Telegram handle where available and get in touch via Telegram. We log contact reveals to prevent misuse. Arrangements for a stay and communication outside SimbaCasa take place directly between members. When you mark a post as completed, we may record information about the stay and the participating member to document the connection and listing status. Authorised staff can access private feedback, reports and the moderation information needed to address them.",
        "We use rules such as location, dates and budget to match posts. Enhanced AI matching and automated search alerts are not part of the launch. We rely on Article 6(1)(b) GDPR for posts, searches, contact and connection records. We rely on our legitimate interest in protecting the community for abuse prevention, reports, moderation and private feedback (Article 6(1)(f) GDPR).",
        "When you save a home offer or a search, we send its text to Anthropic to find exact addresses, such as a street name with a house number, and remove them before the post is published. Anthropic receives only the text, without your account details. The check cannot catch every address, so please leave yours out of the text. We rely on our legitimate interest in keeping exact addresses out of posts (Article 6(1)(f) GDPR).",
        "If you choose the optional AI draft tool, we process the entered text and send the content needed to prepare the draft to Anthropic. Before sending the text, we filter recognised contact details, lines labelled as an address and map coordinates, but the filter cannot catch every kind of personal information. We temporarily cache the extracted draft for retries. Please avoid entering identity document numbers, payment details, exact residential addresses or unnecessary personal information about other people. You can review or change the prepared draft and publish only after your own confirmation, or use the manual form. We rely on Article 6(1)(b) GDPR for this step you request. The draft tool does not decide admission or the outcome of a stay.",
      ] },
      { id: "payments", title: "5. Payment and contract communications", body: [
        "Stripe processes payments and the contact, billing and payment data collected at checkout. This covers the €5 one-time joining contribution, which is voluntary for anyone eligible for the launch waiver, and the optional recurring annual publishing membership. During the six-week launch period, eligible applicants can activate for free. When the waiver does not apply, the €5 joining contribution is required. We receive and store relevant billing or contact email, invoice details where collected, amount, currency, status, contract and payment references and records of invoices, cancellations, withdrawals and refunds. We process necessary data for payment, contract administration and confirmations (Article 6(1)(b) GDPR) and to meet accounting and tax duties (Article 6(1)(c) GDPR). We do not process card or bank details you enter directly into Stripe.",
        "We send essential application, verification, activation and payment or contract emails through Zoho's transactional email service and account-related bot notifications through Telegram. The recipient, message and technical delivery data necessary for delivery and troubleshooting are processed. If you request membership support or exercise a privacy right, we process your request and the correspondence necessary to respond. Depending on the enquiry, we rely on Article 6(1)(b), (c) or (f) GDPR (contract administration, legal duties or our legitimate interest in responding reliably to enquiries).",
      ] },
      { id: "recipients", title: "6. Recipients and processing outside the EEA", body: [
        "Authorised staff and the providers needed to operate the service receive data within their respective roles. They include Vercel (hosting and technical logs), Neon (database), Cloudflare R2 (image storage and identity evidence where applicable), Telegram (sign-in, group checks, bot messages and external contact), Stripe (payments), Zoho (transactional emails) and Anthropic (checking the text of posts for exact addresses, and drafting if you choose the AI draft tool). Location search and maps use Photon with OpenStreetMap data and OpenFreeMap; depending on their technical integration, the operators may receive search queries, approximate coordinates and connection data. With your consent we use Google Analytics 4 (section 9). Where there is a legitimate support, security or legal need, relevant information may also be disclosed to appointed advisers or competent authorities, provided there is a valid lawful basis.",
        "Telegram also processes data as an independent controller under its privacy policy. Stripe is an independent controller for certain payment processing and its own legal obligations. Where providers process personal data on our behalf, the arrangements required under Article 28 GDPR apply.",
        "Transfers outside the European Economic Area rely on the grounds applicable to each service. These may include an applicable adequacy decision (Article 45 GDPR) or appropriate safeguards, such as standard contractual clauses (Article 46 GDPR), supplemented where needed by further measures. You can request details of the applicable safeguards and a copy or access to them through hello@simbacasa.com.",
      ] },
      { id: "retention", title: "7. Retention and deletion", body: [
        "We keep your account and profile while you use the service and until account deletion. We use application and invitation records for admission, account administration and necessary follow-up.",
        "Posts become unavailable in discovery when they should no longer be visible, such as when completed or expired. Some listing and connection data may be retained when needed for restoration or documenting a connection. On account deletion, we revoke access, remove the account and posts from the service and arrange deletion of associated images. Deleted accounts no longer appear in the visible invitation history. Material already forwarded by third parties or messages outside SimbaCasa are beyond our control.",
        "We use application and invitation records for admission, account administration and necessary follow-up. We keep accounting and tax records in line with the rules applicable to each document. Where we need information for a specific legal claim, we restrict its use to that purpose.",
        "Ordinary account deletion does not automatically create a safety flag. At launch we do not match new applications against identifiers retained after account deletion for that purpose.",
      ] },
      { id: "rights", title: "8. Your rights", body: [
        "You can request access and correction. Subject to the statutory conditions, you can request erasure, restriction and portability. You can object to processing based on legitimate interests on grounds relating to your particular situation. You can withdraw consent at any time with effect for the future. For these and other privacy requests, contact hello@simbacasa.com.",
        "You have the right to complain to a supervisory authority, in particular in the place of your habitual residence, workplace or alleged infringement. Our local authority is the Berlin Commissioner for Data Protection and Freedom of Information (datenschutz-berlin.de). You can edit your details and request account deletion in Profile. Admission decisions are made by authorised people, not solely by automation. Rule-based search helps you find relevant posts; it does not determine the conclusion of a rental agreement.",
      ] },
      { id: "analytics", title: "9. Google Analytics 4", body: [
        "If you allow analytics, we use Google Analytics 4 from Google Ireland Limited to understand how people use SimbaCasa. The website sends views of selected pages with fixed titles and URLs stripped of query parameters and fragments. We may also send predefined event names, for example when viewing an invitation, starting or submitting an application, starting joining or membership checkout, choosing an annual contribution, publishing an offer or search, reactivating a membership or confirming a successful connection. Form contents, account or listing identifiers, email addresses, exact addresses, payment amounts and card details are not sent as event information. Google may process a random browser identifier, browser and device information, approximate location, connection data and timestamps.",
        "We rely on your consent for optional analytics (Article 6(1)(a) GDPR and section 25(1) TDDDG). You can use SimbaCasa without agreeing to analytics. Your choice is saved locally in your browser. If you opt in, a random browser identifier is stored. You can change or withdraw consent using Cookie settings in this Privacy Notice; withdrawal stops further analytics collection and takes effect for the future. It does not affect the lawfulness of processing before withdrawal. We retain your refusal so analytics stays off.",
        "Google may process data outside the EEA. Further information: Google's privacy policy and applicable Google data processing terms. https://policies.google.com/privacy and https://business.safety.google/adsprocessorterms/",
      ] },
    ],
  },
  de: {
    title: "Datenschutzerklärung",
    draftNote: "Zur technischen und rechtlichen Pr\u00fcfung",
    sections: [
      { id: "de-verantwortliche", title: "1. Verantwortliche und Kontakt", body: [
        "Verantwortlich ist die Space Time Studios UG (haftungsbeschränkt), c/o Boris Tankilewitsch, Mariannenplatz 21c, 10997 Berlin, Deutschland. Geschäftsführer: Boris Tankilewitsch. Datenschutzanfragen und Anfragen zur Ausübung deiner Rechte richtest du an hello@simbacasa.com.",
      ] },
      { id: "de-konto", title: "2. Website, Anmeldung und Profil", body: [
        "Beim Aufruf der Website verarbeiten wir IP-Adresse, Zeitpunkt, angeforderte Seite sowie technische Browser- und Protokolldaten zur Bereitstellung, Fehlerbehebung und Sicherheit. Rechtsgrundlage ist unser berechtigtes Interesse an einem sicheren und zuverlässigen Betrieb (Art. 6 Abs. 1 lit. f DSGVO). Protokolle werden nur so lange aufbewahrt, wie sie für diese Zwecke erforderlich sind (siehe Abschnitt 7). Technisch erforderliche Cookies und vergleichbare Speichertechniken für Anmeldung, Sitzungen und Sicherheitsfunktionen verwenden wir nach § 25 Abs. 2 Nr. 2 TDDDG; die Verarbeitung personenbezogener Daten erfolgt je nach Zweck nach Art. 6 Abs. 1 lit. b oder f DSGVO. Optionale Analyse erfolgt nur nach Einwilligung (siehe Abschnitt 9).",
        "Von Telegram erhalten wir deine Konto-ID sowie, soweit verfügbar, Namen, Benutzernamen und Profilfoto. Wir verwenden diese Angaben zur Anmeldung, zur Prüfung der Telegram-Gruppenmitgliedschaft bei entsprechenden Einladungen und für kontobezogene Bot-Nachrichten. Wir speichern gegebenenfalls den Einladungsbezug, deine Bewerbungsantwort und einen freiwillig angegebenen Social-Media- oder Website-Link zur individuellen Aufnahmeprüfung. Der Link und die Bewerbungsantwort sind nur für berechtigte Teammitglieder einsehbar, nicht im öffentlichen Mitgliedsprofil.",
        "Bei der Bewerbung erheben wir deine E-Mail-Adresse, bestätigen sie über einen einmalig nutzbaren Link und speichern die bestätigte Adresse sowie den Zeitpunkt der Bestätigung. Sie dient der Kontoverwaltung, Aufnahmekommunikation und wichtigen Nachrichten. Andere Mitglieder sehen sie nicht. Die Abrechnungs-E-Mail wird, sofern abweichend, getrennt behandelt. Eine Anmeldung über Telegram ersetzt weder die E-Mail-Bestätigung noch die Identitätsprüfung oder die Aufnahmeentscheidung. Die E-Mail-Adresse wird nicht allein durch die Bewerbung in eine Marketingliste aufgenommen.",
        "Zur Bereitstellung des Kontos und für vorvertragliche Maßnahmen auf deine Anfrage verarbeiten wir die hierfür erforderlichen Daten (Art. 6 Abs. 1 lit. b DSGVO). Aufnahme- und Missbrauchskontrollen stützen wir, soweit erforderlich, auf unser berechtigtes Interesse am Schutz der Community (Art. 6 Abs. 1 lit. f DSGVO). Für die reguläre Aufnahme und Nutzung sind eine gültige Einladung, Telegram-Anmeldung, eine bestätigte E-Mail-Adresse, die erforderlichen Bewerbungs- und Prüfangaben, Zustimmung zu den Nutzungsbedingungen und Freischaltung erforderlich. Ohne erforderliche Angaben kann die entsprechende Prüfung oder Nutzung nicht abgeschlossen werden. Freiwillige Profilfelder kannst du leer lassen.",
        "Nur freigeschaltete, berechtigte Mitglieder können deinen Anzeigenamen und die Profilinformationen sehen, die du zur Anzeige hinterlegst. Bei einem persönlichen Einladungslink speichern wir die Zuordnung zum einladenden Mitglied. Sobald dein Konto freigeschaltet ist und das einladende Mitglied dein Profil sehen darf, kann dessen Einladungsübersicht deinen Anzeigenamen, dein sichtbares Profilbild und den Beitritt zeigen. Das Mitglied kann eine einmalige Beitrittsbenachrichtigung mit deinem Anzeigenamen und einem Profillink erhalten. Offene oder abgelehnte Bewerbungen sowie private Kontaktdaten werden dabei nicht offengelegt. Rechtsgrundlage ist unser berechtigtes Interesse an der Transparenz über Einladungen und an Missbrauchsprävention (Art. 6 Abs. 1 lit. f DSGVO). Du kannst gemäß Abschnitt 8 widersprechen.",
      ] },
      { id: "de-ausweisfotos", title: "3. Identitätsprüfung", body: [
        "Die Identitätsprüfung ist Teil der Aufnahmeprüfung. Während der Launch-Phase prüft das SimbaCasa-Team die im Prüfprozess angeforderten Identitätsnachweise manuell, insbesondere die angeforderten Fotos des Ausweises bzw. ein Foto zur Zuordnung der Identität, soweit erforderlich. Die Unterlagen dienen ausschließlich der Identitätsprüfung und werden nicht anderen Mitgliedern angezeigt. Nur besonders berechtigte Teammitglieder können die privat gespeicherten Dateien öffnen; Zugriffe werden protokolliert.",
        "Sobald die endgültige Entscheidung gespeichert ist, entfernen wir die Verweise auf die Bilder und starten die Löschung der Dateien. Fehlgeschlagene Löschungen werden erneut versucht. Für die Dokumentation bleiben das Ergebnis, der Zeitpunkt und notwendige Prüfvermerke gespeichert.",
        "Rechtsgrundlage ist unser berechtigtes Interesse, Identitätsmissbrauch vorzubeugen und sichere Kontakte zu ermöglichen (Art. 6 Abs. 1 lit. f DSGVO). Wir treffen die Aufnahmeentscheidung nicht allein automatisiert. Bei einem späteren Wechsel zu einem externen Identitätsprüfdienst aktualisieren wir diese Information vor dem Einsatz.",
      ] },
      { id: "de-beitraege", title: "4. Beiträge, Karten, Kontakt und Matching", body: [
        "Für Angebote und Gesuche verarbeiten wir Texte, Fotos, Preise, Budget, Zeiträume und Ortsangaben. Bei Angeboten fragen wir nach der Stadt und, soweit verfügbar, nach einem Stadtteil. Wir verwenden ungefähre geografische Daten für Suche, Karte und Matching. Eine genaue Wohnanschrift ist für die Veröffentlichung nicht erforderlich und soll nicht eingegeben werden; etwaige alte Adressdaten unterliegen der Löschung bzw. Minimierung. Abrechnungs- und Identitätsprüfdaten werden getrennt verarbeitet.",
        "Angemeldete, noch nicht vollständig freigeschaltete Bewerberinnen und Bewerber können im vorgesehenen NoticeGlobe Stadtinformationen und zusammengefasste Aktivitätszahlen sehen. Einzelne Angebote und Gesuche, Bilder, Preise, Zeiträume, persönliche Angaben und Kontaktfunktionen sind nur für entsprechend freigeschaltete, berechtigte Mitglieder zugänglich. Wenn wir eine Telegram-Aktivitätsübersicht veröffentlichen, enthält sie zusammengefasste Anzahlen je Stadt neuer Angebote und Gesuche sowie einen Link zur Plattform, keine einzelnen Inserate, Fotos, Preise, Daten oder Kontaktdaten. Während der Übergangszeit können Mitglieder eigene Beiträge weiterhin in Telegram veröffentlichen. Telegram verarbeitet diese Beiträge eigenständig.",
        "Freigeschaltete, berechtigte Mitglieder können den Telegram-Benutzernamen der anderen Person abrufen, sofern verfügbar, und Kontakt über Telegram aufnehmen. Wir protokollieren Kontaktabrufe zur Missbrauchsprävention. Die Vereinbarung eines Aufenthalts und die Kommunikation außerhalb von SimbaCasa erfolgen direkt zwischen den Mitgliedern. Markierst du einen Beitrag als erledigt, können wir Angaben zum Aufenthalt und zum beteiligten Mitglied speichern, um die Verbindung und den Beitragsstatus zu dokumentieren. Berechtigte Teammitglieder können vertrauliches Feedback, Meldungen und die für deren Bearbeitung erforderlichen Moderationsinformationen einsehen.",
        "Wir vergleichen Angebote und Gesuche anhand von Regeln wie Ort, Zeitraum und Budget. Beim Launch erfolgt keine erweiterte KI-basierte Zuordnung; automatisierte Suchalarme sind nicht Bestandteil des Launchs. Rechtsgrundlage für Beiträge, Suche, Kontakt und die Dokumentation von Verbindungen ist Art. 6 Abs. 1 lit. b DSGVO. Für Missbrauchsprävention, Meldungen, Moderation und vertrauliches Feedback stützen wir uns auf unser berechtigtes Interesse am Schutz der Community (Art. 6 Abs. 1 lit. f DSGVO).",
        "Wenn du ein Angebot oder ein Gesuch speicherst, übermitteln wir dessen Text an Anthropic, um genaue Anschriften wie Straße und Hausnummer zu erkennen, und entfernen sie vor der Veröffentlichung. Anthropic erhält nur den Text, ohne deine Kontodaten. Die Prüfung erkennt nicht jede Anschrift. Gib deine Anschrift deshalb bitte nicht im Text an. Rechtsgrundlage ist unser berechtigtes Interesse, genaue Anschriften aus Beiträgen herauszuhalten (Art. 6 Abs. 1 lit. f DSGVO).",
        "Wenn du die freiwillige KI-Entwurfshilfe nutzt, verarbeiten wir den eingegebenen Text und übermitteln die für den Entwurf benötigten Inhalte an Anthropic, um Beitragsfelder vorzubereiten. Vor der Übermittlung filtern wir erkannte Kontaktdaten, als Anschrift gekennzeichnete Zeilen und Kartenkoordinaten. Der Filter kann aber nicht alle personenbezogenen Angaben erkennen. Den extrahierten Entwurf speichern wir für Wiederholungsversuche vorübergehend. Gib in diesen Text möglichst keine Ausweisnummern, Zahlungsdaten, genauen Wohnanschriften oder unnötigen personenbezogenen Daten Dritter ein. Du kannst den vorbereiteten Entwurf überprüfen, ändern und erst nach eigener Bestätigung veröffentlichen oder das manuelle Formular verwenden. Rechtsgrundlage für den von dir gewünschten Dienst ist Art. 6 Abs. 1 lit. b DSGVO. Die Entwurfshilfe entscheidet nicht über deine Aufnahme oder über einen Aufenthalt.",
      ] },
      { id: "de-zahlungen", title: "5. Zahlungen und Vertragskommunikation", body: [
        "Stripe verarbeitet Zahlungen und die im Checkout erhobenen Kontakt-, Abrechnungs- und Zahlungsdaten. Das betrifft den einmaligen Beitrittsbeitrag von 5 €, der bei einer gültigen Launch-Befreiung freiwillig ist, sowie die optionale jährlich wiederkehrende Mitgliedschaft zur Veröffentlichung von Beiträgen. Während der sechswöchigen Startphase können berechtigte Personen ihr Konto kostenlos freischalten. Ohne Befreiung ist der Beitrittsbeitrag von 5 € erforderlich. Wir erhalten und speichern insbesondere Abrechnungs- bzw. Kontakt-E-Mail, erforderliche Rechnungsangaben (soweit erhoben), Betrag, Währung, Status, Vertrags- und Zahlungsreferenzen sowie Rechnungs-, Kündigungs-, Widerrufs- und Erstattungsdaten. Die erforderlichen Daten verarbeiten wir für Zahlungsabwicklung, Vertragsverwaltung und Bestätigungen nach Art. 6 Abs. 1 lit. b DSGVO sowie zur Erfüllung gesetzlicher Buchführungs- und Steuerpflichten nach Art. 6 Abs. 1 lit. c DSGVO. Kartendaten und Kontodaten, die du direkt bei Stripe eingibst, verarbeiten wir nicht selbst.",
        "Wir versenden notwendige E-Mails zur Bewerbung, Verifizierung, Freischaltung und zu Zahlungen und Verträgen über den Transaktions-E-Mail-Dienst von Zoho; ergänzend erfolgen kontobezogene Benachrichtigungen über Telegram. Dabei werden die für Zustellung und Fehlerbehandlung erforderlichen Empfänger-, Nachrichten- und technischen Zustelldaten verarbeitet. Wenn du Unterstützung zur Mitgliedschaft anfragst oder deine Datenschutzrechte ausübst, verarbeiten wir die Anfrage und die notwendige Korrespondenz zur Bearbeitung. Rechtsgrundlage ist je nach Anliegen Art. 6 Abs. 1 lit. b, c oder f DSGVO (Vertragsabwicklung, gesetzliche Pflichten oder berechtigtes Interesse an der zuverlässigen Bearbeitung von Anfragen).",
      ] },
      { id: "de-empfaenger", title: "6. Empfänger und Verarbeitung außerhalb des EWR", body: [
        "Berechtigte Teammitglieder und für den Dienst erforderliche Anbieter erhalten Daten nur im Rahmen ihrer jeweiligen Aufgaben. Dazu gehören Vercel (Hosting und technische Protokolle), Neon (Datenbank), Cloudflare R2 (Speicherung von Bildern und gegebenenfalls Identitätsnachweisen), Telegram (Anmeldung, Gruppenmitgliedschaft, Bot-Nachrichten und externe Kontakte), Stripe (Zahlungen), Zoho (Transaktions-E-Mails) und Anthropic (Prüfung von Beitragstexten auf genaue Anschriften sowie Textverarbeitung bei Nutzung der optionalen Entwurfshilfe). Für Ortssuche und Karten nutzen wir Photon mit OpenStreetMap-Daten und OpenFreeMap; je nach technischer Einbindung können die jeweiligen Betreiber Suchanfragen, ungefähre Koordinaten und Verbindungsdaten erhalten. Bei Einwilligung setzen wir Google Analytics 4 ein (Abschnitt 9). Bei einem berechtigten Support-, Sicherheits- oder Rechtsanliegen können erforderliche Daten außerdem an beauftragte Berater oder zuständige Behörden übermittelt werden, soweit dafür eine tragfähige Rechtsgrundlage besteht.",
        "Telegram verarbeitet Daten auch als eigenständiger Verantwortlicher nach seiner Datenschutzerklärung. Stripe verarbeitet Daten im Rahmen seiner Zahlungsdienste und eigener rechtlicher Pflichten auch in eigener Verantwortung. Soweit Dienstleister in unserem Auftrag personenbezogene Daten verarbeiten, gelten die nach Art. 28 DSGVO erforderlichen Vereinbarungen.",
        "Für Übermittlungen außerhalb des EWR gelten die für den jeweiligen Dienst anwendbaren Voraussetzungen. Dazu können ein Angemessenheitsbeschluss nach Art. 45 DSGVO oder geeignete Garantien wie Standardvertragsklauseln nach Art. 46 DSGVO gehören. Informationen zu den einschlägigen Garantien und eine Kopie oder Zugang dazu erhältst du über hello@simbacasa.com.",
      ] },
      { id: "de-speicherdauer", title: "7. Speicherdauer und Kontolöschung", body: [
        "Wir speichern Konto und Profil während der Nutzung bis zur Kontolöschung. Bewerbungs- und Einladungsdaten dienen der Prüfung, Kontoverwaltung und notwendigen Nachbearbeitung.",
        "Beiträge werden aus der Suche genommen, wenn sie nicht mehr sichtbar sein sollen, etwa weil sie erledigt oder abgelaufen sind. Soweit eine Wiederherstellung oder die Dokumentation einer Verbindung benötigt wird, können bestimmte Beitrags- und Verbindungsdaten noch gespeichert werden. Bei Kontolöschung entziehen wir den Zugang, entfernen Konto und Beiträge aus dem Dienst und veranlassen die Löschung zugehöriger Bilder. Gelöschte Konten erscheinen nicht in der sichtbaren Einladungsübersicht. Bereits von Dritten weitergeleitete Inhalte oder Nachrichten außerhalb von SimbaCasa liegen außerhalb unserer Kontrolle.",
        "Eine gewöhnliche Kontolöschung führt nicht automatisch zu einem Sicherheitsvermerk. Beim Launch findet kein Wiederbewerbungsabgleich anhand nach Kontolöschung für diesen Zweck zurückbehaltener Identifikatoren statt.",
        "Buchungs- und Steuerunterlagen bewahren wir nach den für den jeweiligen Beleg geltenden Vorschriften auf. Soweit Daten für einen konkreten Rechtsanspruch erforderlich sind, beschränken wir ihre Nutzung auf diesen Zweck.",
      ] },
      { id: "de-rechte", title: "8. Deine Rechte", body: [
        "Du kannst Auskunft und Berichtigung verlangen. Unter den gesetzlichen Voraussetzungen hast du Anspruch auf Löschung, Einschränkung und Datenübertragbarkeit. Einer Verarbeitung auf Grundlage berechtigter Interessen kannst du aus Gründen, die sich aus deiner besonderen Situation ergeben, widersprechen. Eine Einwilligung kannst du jederzeit mit Wirkung für die Zukunft widerrufen. Dafür und für sonstige Datenschutzanfragen wende dich an hello@simbacasa.com.",
        "Du hast das Recht, dich bei einer Datenschutzaufsicht zu beschweren, insbesondere am Ort deines gewöhnlichen Aufenthalts, Arbeitsplatzes oder des mutmaßlichen Verstoßes. Zuständig für unseren Sitz ist die Berliner Beauftragte für Datenschutz und Informationsfreiheit (datenschutz-berlin.de). Im Profil kannst du Angaben ändern und die Kontolöschung anstoßen. Die Aufnahmeentscheidung erfolgt durch berechtigte Menschen, nicht ausschließlich automatisiert. Die regelbasierte Suche dient dazu, passende Beiträge zu finden; sie entscheidet nicht über den Abschluss eines Mietvertrags.",
      ] },
      { id: "de-analytics", title: "9. Google Analytics 4", body: [
        "Wenn du Analytics erlaubst, nutzen wir Google Analytics 4 von Google Ireland Limited zur Messung der Nutzung von SimbaCasa. Die Website sendet Ansichten ausgewählter Seiten mit festgelegten Titeln und URLs ohne Suchparameter oder Fragmente. Zusätzlich können vordefinierte Ereignisnamen erfasst werden, etwa zum Aufruf einer Einladung, Bewerbungsbeginn und -abgabe, Beginn eines Beitrags- oder Mitgliedschafts-Checkouts, Auswahl eines jährlichen Beitrags, Veröffentlichung eines Angebots oder Gesuchs, Reaktivierung einer Mitgliedschaft und Bestätigung einer erfolgreichen Verbindung. Dabei werden keine Formularinhalte, Mitglieds- oder Inseratskennungen, E-Mail-Adressen, genauen Anschriften, Zahlungsbeträge oder Kartendaten als Ereignisinformationen übermittelt. Google kann eine zufällige Browserkennung, Geräte- und Browserdaten, ungefähren Standort, Verbindungsdaten und Zeitpunkte verarbeiten.",
        "Wir stützen die optionale Analyse auf deine Einwilligung (Art. 6 Abs. 1 lit. a DSGVO und § 25 Abs. 1 TDDDG). Ohne Einwilligung steht dir SimbaCasa auch ohne Analytics zur Verfügung. Die Auswahl wird lokal im Browser gespeichert. Bei Einwilligung wird eine zufällige Browserkennung gespeichert. Über „Cookie-Einstellungen“ in dieser Datenschutzerklärung kannst du deine Einwilligung ändern oder widerrufen; der Widerruf beendet die weitere Analyse und wirkt für die Zukunft. Die Rechtmäßigkeit der vorherigen Verarbeitung bleibt unberührt. Wir speichern die Ablehnung, damit Analytics ausgeschaltet bleibt.",
        "Google kann Daten außerhalb des EWR verarbeiten. Weitere Informationen findest du unter https://policies.google.com/privacy und https://business.safety.google/adsprocessorterms/",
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
