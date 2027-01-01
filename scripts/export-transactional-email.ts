import { renewalRecoveryEdition } from "../src/lib/membership-recovery";
import { membershipTermsAnnual } from "../src/lib/membership-terms-monthly";
import { MEMBERSHIP_TERMS_VERSION } from "../src/lib/membership-contract";
import { emailPurpose } from "../src/lib/transactional-email/language";
import { emailArtwork } from "../src/lib/transactional-email/artwork";
import { cp, mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { renderEmailTemplate, renderDeliveryEmail, renderTransactionalEmail, emailAlias, emailCatalogue, type EmailDesign, type EmailScenario } from "../src/lib/transactional-email/render";

const destination = process.argv[2];
if (!destination) throw new Error("Provide an output directory.");
const output = resolve(destination);

async function exportCollection() {
  const imports = join(output, "templates");
  await mkdir(imports, { recursive: true });
  await cp("public/brand/email", join(output, "assets/brand/email"), { recursive: true });
  for (const { path } of Object.values(emailArtwork)) {
    if (path.startsWith("brand/email/")) continue;
    const target = join(output, "assets", path);
    await mkdir(dirname(target), { recursive: true });
    await cp(join("public", path), target);
  }
  const items = [];
  for (const [scenario, variants] of Object.entries(emailCatalogue)) {
    for (const locale of ["en", "de"] as const) {
      const copy = variants[locale];
      if (locale === "de" && emailPurpose[scenario as EmailScenario] === "community") continue;
      const design: EmailDesign = { scenario: scenario as EmailScenario, locale };
      const alias = emailAlias(design);
      const de = locale === "de";
      const amounts = de ? "20,00 €" : "€20.00";
      const reference = "SC-2028-0042";
      const recordSamples: Partial<Record<EmailScenario, [string, string]>> = {
        "membership-contract": [
          `Contract reference: ${reference}\nTerms version: December 2027\nAnnual contribution including tax: ${amounts}\nStart date: 15 January 2027\nFirst renewal: 15 January 2028`,
          `Vertragsreferenz: ${reference}\nStand der Bedingungen: Dezember 2027\nJahresbeitrag inkl. Steuern: ${amounts}\nBeginn: 15. Januar 2027\nErste Verlängerung: 15. Januar 2028`,
        ],
        "cancellation-received": [
          `Declaration received: 10 December 2027, 14:32 (Berlin time)\nContract: ${reference}\nType: Ordinary cancellation\nRequested end: Earliest applicable date`,
          `Erklärung eingegangen: 10. Dezember 2027, 14:32 Uhr (Berliner Zeit)\nVertrag: ${reference}\nArt: Ordentliche Kündigung\nGewünschtes Ende: Zum nächstmöglichen Termin`,
        ],
        "cancellation-confirmed": [
          `Your publishing membership ends on 15 January 2028. Your community access continues.\n\nContract: ${reference}\nDeclaration received: 10 December 2027, 14:32 (Berlin time)`,
          `Deine Mitgliedschaft zum Veröffentlichen endet am 15. Januar 2028. Du bleibst Teil unserer Community.\n\nVertrag: ${reference}\nErklärung eingegangen: 10. Dezember 2027, 14:32 Uhr (Berliner Zeit)`,
        ],
        "withdrawal-received": [
          `Declaration received: 19 January 2027, 09:16 (Berlin time)\nContract: ${reference}\nDeclaration: I withdraw from my publishing membership.`,
          `Erklärung eingegangen: 19. Januar 2027, 09:16 Uhr (Berliner Zeit)\nVertrag: ${reference}\nErklärung: Ich widerrufe meine Mitgliedschaft zum Veröffentlichen.`,
        ],
        "refund-confirmed": [
          `Contract: ${reference}\nRefund issued: 20 January 2027\nRefund amount: ${amounts}`,
          `Vertrag: ${reference}\nRückerstattung veranlasst: 20. Januar 2027\nErstatteter Betrag: ${amounts}`,
        ],
      };
      const record = recordSamples[scenario as EmailScenario]?.[de ? 1 : 0];
      const previewText = record ? (scenario === "membership-contract" || scenario === "cancellation-confirmed" ? record : `${copy.intro}\n\n${record}`) : copy.intro;
      const examplePath = ({
        "verify-email": "/account-email/confirm?token=PREVIEW-ONLY",
        "ready-to-join": "/join/activate",
        "shared-invitation-verify": "/share/verify?token=PREVIEW-ONLY",
        "shared-invitation": "/join/PREVIEW-ONLY",
        "reactivated-combined-offer": "/listing/42",
        "reactivated-combined-search": "/requests/42",
        "application-followup": "/join",
        "identity-retry": "/verify",
        "invitation-request": "/invite/request/PREVIEW-ONLY",
        "stay-recorded": "/experiences/PREVIEW-ONLY",
        "stay-cancelled": "/experiences/PREVIEW-ONLY",
        "stay-changed": "/experiences/PREVIEW-ONLY",
        "stay-denied": "/experiences/PREVIEW-ONLY",
        "house-guide": "/experiences/PREVIEW-ONLY/guide",
        "house-guide-note": "/experiences/PREVIEW-ONLY",
        "stay-question": "/stay-claims/PREVIEW-ONLY",
        "stay-answer": "/stay-claims/PREVIEW-ONLY",
        "stay-added": "/experiences/PREVIEW-ONLY",
        "home-outcome": "/found/PREVIEW-ONLY",
        "search-outcome": "/found/PREVIEW-ONLY",
        "review-invite": "/experiences/PREVIEW-ONLY",
        "review-reminder": "/experiences/PREVIEW-ONLY",
        "review-written": "/experiences/PREVIEW-ONLY",
        "review-out": "/experiences/PREVIEW-ONLY",
        "review-question": "/experiences/PREVIEW-ONLY",
        "review-decision": "/profile",
        "launch-ending": "/membership",
        "launch-ended": "/membership",
        "account-suspended": "/contact",
        "account-restored": "/",
        "post-hidden": "/contact",
        "post-restored": "/listing/42",
        "posts-paused": "/my-posts",
        "posts-restored": "/my-posts",
      } as Record<string, string>)[scenario] ?? "/profile/membership";
      const contract = scenario === "membership-contract";
      const contractTerms = contract ? membershipTermsAnnual()[locale].map(([heading, body]) => `${heading}\n${body}`).join("\n\n") : undefined;
      const summary = contract ? [
        { label: de ? "Jahresbeitrag inkl. Steuern" : "Annual contribution incl. tax", value: amounts },
        { label: de ? "Beginn" : "Membership starts", value: de ? "15. Januar 2027" : "15 January 2027" },
        { label: de ? "Erste Verlängerung" : "First renewal", value: de ? "15. Januar 2028" : "15 January 2028" },
        { label: de ? "Vertragsreferenz" : "Contract reference", value: reference },
        { label: de ? "Bedingungen" : "Terms version", value: MEMBERSHIP_TERMS_VERSION },
      ] : undefined;
      const text = summary ? [...summary.map(({ label, value }) => `${label}: ${value}`), "", contractTerms].join("\n") : previewText;
      const url = new URL(examplePath, "https://simbacasa.com");
      if (de) url.searchParams.set("lang", "de");
      const recovery = scenario === "renewal-confirmation-required"
        ? renewalRecoveryEdition("in_preview_only", locale) : undefined;
      const previewDesign: EmailDesign = recovery?.design ?? { ...design, summary, contractTerms, actionUrl: url.href };
      if (scenario === "search-alert") previewDesign.searchAlert = {
        frequency: "instant",
        firstName: null,
        stopUrl: "https://simbacasa.com/search-alerts/stop?token=PREVIEW-ONLY",
        listings: [{
          title: "Synthetic fixture", type: "Entire home", city: "Hamburg", country: "DE", location: "Hamburg",
          dates: "17–25 May 2027", price: "€12 / night", qualification: null, deposit: null,
          matchedStay: { dates: "17–25 May 2027", nights: 8, total: "€96", flexible: false },
          requestId: 7, url: "https://simbacasa.com/listing/42",
        }],
      };
      const retainedGerman = locale === "de" && emailPurpose[design.scenario] !== "contract";
      const result = (retainedGerman ? renderTransactionalEmail : renderDeliveryEmail)(previewDesign,
        recovery?.text ?? text, "./assets/brand/email");
      await writeFile(join(output, alias + ".txt"), result.text);
      // The design preview is offline. No actions, tracking or provider calls are enabled.
      const preview = result.html.replace(/ href="[^"]*"/g, ' aria-disabled="true"');
      const plain = scenario === "verify-email" || scenario === "ready-to-join"
        ? `${copy.intro}\n\n{{action_url}}\n`
        : `{{#message_lines}}{{line}}\n{{/message_lines}}\n{{#action_url}}${copy.action}: {{action_url}}\n{{/action_url}}`;
      await writeFile(join(imports, alias + ".html"), renderEmailTemplate(design));
      await writeFile(join(imports, alias + ".txt"), plain);
      items.push({ alias, templateAlias: alias.replaceAll("_", "-"), scenario, locale, label: copy.label, subject: result.subject, preheader: result.preheader, preview });
      if (previewDesign.searchAlert) {
        const daily = renderDeliveryEmail({ ...previewDesign, searchAlert: { ...previewDesign.searchAlert, frequency: "digest" } }, text, "./assets/brand/email");
        const dailyAlias = alias + "_daily";
        await writeFile(join(output, dailyAlias + ".txt"), daily.text);
        items.push({ alias: dailyAlias, templateAlias: alias.replaceAll("_", "-"), scenario: "search-alert-daily",
          locale, label: "Daily Search Alerts", subject: daily.subject, preheader: daily.preheader,
          preview: daily.html.replace(/ href="[^"]*"/g, ' aria-disabled="true"') });
      }
    }
  }
  await writeFile(join(output, "manifest.json"), JSON.stringify(items.map(({ preview, ...metadata }) => metadata), null, 2));
  await writeFile(join(output, "index.html"), `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>SimbaCasa email review</title>
<style>
body{background:#f8f3e9;color:#014e4c;font:16px Arial,sans-serif;max-width:1260px;padding:1rem;margin:auto} h1{font:2rem Georgia,serif} h2{margin-bottom:.4rem}
.controls{display:flex;flex-wrap:wrap;gap:12px;margin:1rem 0} label{display:grid;gap:4px} select{font:inherit;padding:.45rem}
.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;margin-bottom:2rem} .pair article{min-width:0}
iframe{display:block;width:100%;height:940px;border:1px solid #d8cfbe;background:#f0e7d5} .subject{margin:.5rem 0} .preheader{font-size:.875rem}
@media(max-width:720px){.pair{grid-template-columns:1fr}}
</style>
<h1>SimbaCasa · Transactional emails</h1>
<p>English launch emails and retained German contractual editions for review. Sample records are fictional and links are disabled.</p>
<div class="controls"><label>Scenario<select id="scenario"></select></label><label>Appearance<select id="appearance"><option value="">Light</option><option value="dark">Dark simulation</option><option value="blocked">Images hidden</option></select></label></div>
<div id="previews"></div>
<script>
const items=${JSON.stringify(items).replaceAll("<", "\\u003c")};
const selector=document.getElementById("scenario"), appearance=document.getElementById("appearance"), previews=document.getElementById("previews");
const scenarios=items.filter(item=>item.locale==="en");
for(const item of scenarios) selector.add(new Option(item.label,item.scenario));
selector.add(new Option("All " + scenarios.length + " scenarios","all"));
function render(){
 previews.replaceChildren();
 for(const entry of scenarios.filter(item=>selector.value==="all"||item.scenario===selector.value)){
  const section=document.createElement("section");
  const heading=document.createElement("h2");heading.textContent=entry.label;section.append(heading);
  const pair=document.createElement("div");pair.className="pair";section.append(pair);previews.append(section);
  for(const item of items.filter(item=>item.scenario===entry.scenario)){
   const article=document.createElement("article");article.lang=item.locale;pair.append(article);
   const name=item.locale==="de"?"Deutsch · Vertragsprüfung":"English";
   const h=document.createElement("h3");h.textContent=name;article.append(h);
   for(const [css,value] of [["subject",item.subject],["preheader",item.preheader]]){
    const p=document.createElement("p");p.className=css;p.textContent=value;article.append(p);
   }
   const plain=document.createElement("a");plain.textContent="Plain text";plain.href=item.alias+".txt";article.append(plain);
   const frame=document.createElement("iframe");frame.title=entry.label+" · "+name;frame.setAttribute("sandbox","allow-same-origin");article.append(frame);
   frame.onload=async()=>{const doc=frame.contentDocument;if(!doc)return;await doc.fonts.ready;frame.style.height=Math.ceil(doc.body.getBoundingClientRect().height+2)+"px";};
   let html=item.preview.replace(/@media [(]prefers-color-scheme:dark[)] [{]([\\s\\S]*?)\\n[}]/,(_,rules)=>appearance.value==="dark"?rules:"");
   if(appearance.value==="blocked")html=html.replace(/<img[^>]+alt="([^"]*)"[^>]*>/g,"$1");
   frame.srcdoc=html;
  }
 }
}
for(const input of [selector,appearance])input.addEventListener("change",render);render();
</script>`);
}

void exportCollection();
