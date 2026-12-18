import { cp, mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { renderEmailTemplate, renderTransactionalEmail, emailAlias, emailCatalogue, type EmailDesign, type EmailScenario } from "../src/lib/transactional-email/render";

const destination = process.argv[2];
if (!destination) throw new Error("Provide an output directory.");
const output = resolve(destination);

async function exportCollection() {
  const imports = join(output, "templates");
  await mkdir(imports, { recursive: true });
  await cp("public/brand/email", join(output, "assets"), { recursive: true });
  const items = [];
  for (const [scenario, variants] of Object.entries(emailCatalogue)) {
    for (const locale of ["en", "de"] as const) {
      const copy = variants[locale];
      const design: EmailDesign = { scenario: scenario as EmailScenario, locale };
      const alias = emailAlias(design);
      const record = locale === "de"
        ? "Referenz: SC-DEMO-000000000000000000000000000000000042\nName: Alexandra Magdalena Beispiel-Vorführungsname\nJahresbeitrag inkl. Steuern: 20,00 €\nDies ist ein fiktiver Datensatz zur Designprüfung."
        : "Reference: SC-DEMO-000000000000000000000000000000000042\nName: Alexandra Magdalena Example-Reviewname\nAnnual contribution including tax: €20.00\nThis record contains synthetic data for design review.";
      const previewText = (scenario === "membership-contract" ? record : copy.intro)
        + (["cancellation-received", "cancellation-confirmed", "withdrawal-received", "refund-confirmed"].includes(scenario) ? "\n\n" + record : "");
      const examplePath = ({
        "verify-email": "/account-email/confirm?token=PREVIEW-ONLY",
        "ready-to-join": "/join/activate",
        "reactivated-combined-offer": "/listing/42",
        "reactivated-combined-search": "/requests/42",
        "posts-paused": "/my-listings",
        "posts-restored": "/my-listings",
      } as Record<string, string>)[scenario] ?? "/profile/membership";
      const result = renderTransactionalEmail({ ...design, summary: scenario === "membership-contract"
        ? [{ label: locale === "de" ? "Jahresbeitrag inkl. Steuern" : "Annual contribution incl. tax", value: locale === "de" ? "20,00 €" : "€20.00" },
          { label: locale === "de" ? "Vertragsreferenz" : "Contract reference", value: "SC-DEMO-000000000000000000000000000000000042" }] : undefined, actionUrl: "https://simbacasa.com" + examplePath }, previewText, "./assets");
      // The design preview is offline. No actions, tracking or provider calls are enabled.
      const preview = result.html.replace(/ href="[^"]*"/g, ' aria-disabled="true"');
      const plain = scenario === "verify-email" || scenario === "ready-to-join"
        ? `${copy.intro}\n\n{{action_url}}\n`
        : `{{#message_lines}}{{line}}\n{{/message_lines}}\n{{#action_url}}${copy.action}: {{action_url}}\n{{/action_url}}`;
      await writeFile(join(imports, alias + ".html"), renderEmailTemplate(design));
      await writeFile(join(imports, alias + ".txt"), plain);
      items.push({ alias, templateAlias: alias.replaceAll("_", "-"), scenario, locale, label: copy.label, subject: copy.subject, preheader: result.preheader, preview });
    }
  }
  await writeFile(join(output, "manifest.json"), JSON.stringify(items.map(({ preview, ...metadata }) => metadata), null, 2));
  await writeFile(join(output, "index.html"), `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>SimbaCasa email review</title>
<style>body{background:#f8f3e9;color:#014e4c;font:16px Arial,sans-serif;max-width:1120px;padding:1rem;margin:auto}h1{font:2rem Georgia,serif}.controls{display:flex;flex-wrap:wrap;gap:12px;margin:1rem 0}label{display:grid;gap:4px}select,button{font:inherit;padding:.45rem}.frames{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,390px);gap:20px}iframe{display:block;width:100%;height:940px;border:1px solid #d8cfbe;background:#f0e7d5}@media(max-width:850px){.frames{grid-template-columns:1fr}.desktop-preview{display:none}.mobile-preview{max-width:390px}}</style>
<h1>SimbaCasa · Transactional emails</h1>
<div class="controls"><label>Scenario<select id="scenario"></select></label><label>Language<select id="locale"><option value="en">English</option><option value="de">Deutsch</option></select></label><label>Appearance<select id="appearance"><option value="">Light</option><option value="dark">Dark simulation</option><option value="blocked">Images hidden</option></select></label></div>
<p id="subject"></p><div class="frames"><section class="desktop-preview"><h2>Desktop</h2><iframe title="Desktop email preview" sandbox="allow-same-origin"></iframe></section><section class="mobile-preview"><h2>Mobile · 390 px</h2><iframe title="Mobile email preview" sandbox="allow-same-origin"></iframe></section></div>
<script>
const items=${JSON.stringify(items).replaceAll("<", "\\u003c")};
const scenario=document.getElementById("scenario"), locale=document.getElementById("locale"), appearance=document.getElementById("appearance");
for(const item of items.filter(item=>item.locale==="en"))scenario.add(new Option(item.label,item.scenario));
function render(){
 const item=items.find(item=>item.scenario===scenario.value&&item.locale===locale.value);
 document.getElementById("subject").textContent=item.subject;
 let html=item.preview;
 html=html.replace(/@media [(]prefers-color-scheme:dark[)] [{]([\\s\\S]*?)\\n[}]/, (_,rules)=>appearance.value==="dark"?rules:"");
 if(appearance.value==="blocked")html=html.replace(/<img[^>]+alt="([^"]*)"[^>]*>/g, "$1");
 for(const f of document.querySelectorAll("iframe")){
  f.onload=async()=>{const doc=f.contentDocument;if(!doc||!f.offsetWidth)return;await doc.fonts.ready;f.style.height=Math.ceil(doc.body.getBoundingClientRect().height+2)+"px";};
  f.srcdoc=html;
 }
}
for(const input of [scenario,locale,appearance])input.addEventListener("change",render);render();
</script>`);
}

void exportCollection();
