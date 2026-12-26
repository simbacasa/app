# HQ safety flags and retention

**Draft for qualified legal review.** The proposed periods are operational limits. An authorised decision and a documented need are required for every retained flag. Hosted verification must use synthetic accounts and a separate staging database.

## Legitimate-interest assessment

| Question | Proposed assessment |
| --- | --- |
| Purpose | Protect members arranging stays in private homes from repeat serious misconduct and documented fraud. Keep fraud prevention and serious safety incidents distinct from day-to-day moderation and ordinary application decisions. |
| Necessity | Account suspension, careful application review and existing reporting suffice for routine cases. After deletion, those measures cannot reliably link a new account to a documented serious incident. Exact matching on a stable Telegram identifier or a confirmed email is narrower than storing profiles, ID documents or names, or building a fuzzy watchlist. Review whether the same outcome can be achieved with less data for each case. |
| Balancing | A false match could affect access to housing or unfairly associate a person with a serious allegation. Emails can be shared or reassigned. Give reviewers the matched identifier type, require human assessment and keep outcomes open to challenge. Minimise context, cap retention and keep access to case details with owners. Never treat a single identifier as conclusive. Evaluate reasonable expectations, risks to vulnerable people, observed false positives and the actual frequency of repeat harm before approving launch. |

The intended basis is GDPR Article 6(1)(f), subject to counsel confirming all three conditions. Review GDPR Articles 5 and 10 before accepting evidence about suspected offences. Keep offence records, sensitive categories, identity images and full application files out of this register. Assess whether a DPIA or other measures are needed before activation. [GDPR](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng/) · [EDPB legitimate-interest guidelines](https://www.edpb.europa.eu/system/files/2026-11/edpb_guidelines_202401_legitimateinterest_v2_en.pdf)

## Proposed staff procedure

- Ordinary deletion and routine rejection create no flag. Ordinary deletion removes any flag linked to the active account. A staff owner must explicitly choose **Delete and flag member**, select a qualifying category and explain why the information is needed after deletion.
- Serious or repeated House Rules violations default to 12 months. Documented fraud and serious safety concerns may be kept for up to 24 months. Configure shorter limits when justified. Verification concerns and other categories may be handled on a live account and do not qualify for post-deletion matching through those categories.
- Live-account flags link to the current account and carry no matching digests. A retained flag carries a keyed Telegram or confirmed email digest, reason, minimal case context, administrator, creation date, retention decision date and expiry. Treat the entire record as personal data. Do not copy identity photos, full applications, third-party details, raw identifiers or protected digests into case notes.
- Staff see an alert in the review queue. Owners can see the matching field, prior reason, decision date and minimal context. Check for reassigned or shared emails and corroborate the case before relying on it. Use the existing human review decision. Keep unsubstantiated information out of that decision.
- Correct or remove inaccurate flags promptly. Corrections can shorten expiry and never extend it. Matching stops at expiry. The authenticated daily job deletes expired rows. Monitor it and apply approved backup expiry. If a backup is restored, purge expired and erased records before the service becomes accessible.
- Protect the register with HQ access controls, owner-only management and two-step sign-in. Audit review and changes using the flag reference where needed, without logging digests or copying safety context. Never send cases to Telegram or analytics. Restrict key access separately from the database, and keep the staging and production keys distinct. Retained matching records cannot be rehashed without identifiers. If the key is lost or compromised, disable matching and follow the approved incident and deletion procedure.
- For access, correction, erasure or objection requests, use the Privacy Notice channel. Verify identity proportionately, search only with the verified identifiers needed for the request, and keep the case confidential. Review applicable access restrictions and risks to third parties with counsel. Correct or erase eligible records, record the decision, and tell the requester how to challenge it or complain to a supervisory authority. Apply the GDPR response times and document any lawful exception. [GDPR Articles 12–17, 21 and 77](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng/)

## Privacy Notice insert for review

### English

**Community safety and repeat applications**

We review serious safety concerns and documented fraud to protect members who offer or look for a place to stay. When an account is deleted following a serious or repeated House Rules violation, documented fraud or a serious safety concern, an authorised staff member may decide to retain a limited safety record. Routine account deletion and ordinary application rejection do not create such a record.

A safety record may include protected versions of your Telegram account ID and confirmed email address, the reason and essential details of the decision, who made it and when, and its expiry date. The protected identifiers remain personal data. We use them to identify a possible link to a future application. A match is reviewed by staff and does not automatically lead to rejection. We do not retain identity photos or selfies for this purpose.

Our proposed basis is our legitimate interest in preventing serious harm and repeat misconduct. Records are kept only as long as needed, up to 12 months for serious or repeated House Rules violations and up to 24 months for documented fraud or serious safety concerns. Expired records no longer take part in matching and are deleted. For access, correction, erasure or objections, contact us using the privacy contact in this notice.

### Deutsch

**Sicherheit in der Gemeinschaft und erneute Bewerbungen**

Wir prüfen ernsthafte Sicherheitsbedenken und dokumentierte Betrugsfälle, um Mitglieder zu schützen, die Wohnraum anbieten oder suchen. Wird ein Konto nach einem schweren oder wiederholten Verstoß gegen die Hausregeln, einem dokumentierten Betrugsfall oder einem ernsthaften Sicherheitsvorfall gelöscht, kann eine befugte Person aus unserem Team im Einzelfall entscheiden, einen begrenzten Sicherheitsvermerk aufzubewahren. Bei einer gewöhnlichen Kontolöschung oder der regulären Ablehnung einer Bewerbung entsteht kein solcher Vermerk.

Der Vermerk kann geschützte Fassungen deiner Telegram-Konto-ID und deiner bestätigten E-Mail-Adresse, den Grund und die notwendigen Details der Entscheidung, die verantwortliche Person sowie das Datum der Entscheidung und das Ablaufdatum enthalten. Die geschützten Kennungen bleiben personenbezogene Daten. Wir verwenden sie, um mögliche Verbindungen zu einer erneuten Bewerbung zu erkennen. Unser Team prüft jeden Hinweis. Eine Übereinstimmung führt nicht automatisch zu einer Ablehnung. Ausweisfotos oder Selfies bewahren wir dafür nicht auf.

Als Rechtsgrundlage ist unser berechtigtes Interesse vorgesehen, schwere Schäden und wiederholtes Fehlverhalten zu verhindern. Wir speichern die Vermerke nur so lange wie erforderlich, bei schweren oder wiederholten Verstößen gegen die Hausregeln höchstens zwölf Monate und bei dokumentierten Betrugsfällen oder ernsthaften Sicherheitsbedenken höchstens 24 Monate. Nach Ablauf werden sie bei der Prüfung nicht mehr berücksichtigt und gelöscht. Für Auskunft, Berichtigung, Löschung oder einen Widerspruch erreichst du uns über den Datenschutzkontakt in diesen Hinweisen.

## Staging and release

- Apply migration 0068 to the isolated database. Enable `HQ_SAFETY_MATCHING_ENABLED` and supply an isolated 32-byte random key as 64 hex characters in `HQ_SAFETY_MATCHING_KEY`. Optional month caps are `HQ_SAFETY_MODERATION_MONTHS` and `HQ_SAFETY_SERIOUS_MONTHS`. Staging may test without the production approval flag.
- Verify that the HQ identity provider can give a recent, verified MFA assertion. A Google token issue timestamp or Workspace enrolment on its own does not count. The local synthetic login is limited to the designated fixture database.
- Before any production matching, approve the assessment, policy, rights procedure and bilingual notice, verify the live retention schedule and record the approval. Keep `HQ_SAFETY_POLICY_APPROVED` unset until then. Both the approval flag and the matching flag are needed in production. Ordinary member management does not depend on them.
- To stop matching immediately, disable `HQ_SAFETY_MATCHING_ENABLED`. Keep the expiry job and the correction/removal interface operational. Apply the approved purge procedure to any records that are no longer necessary.
