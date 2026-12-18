import catalogue from "./catalogue.json";
import { isContractualEmail } from "./language";

export type EmailScenario = keyof typeof catalogue;
export type EmailLanguage = "en" | "de";
type EmailFields = { actionUrl?: string; summary?: readonly { label: string; value: string }[] };
export type EmailDesign = EmailFields & {
  scenario: EmailScenario;
  locale: EmailLanguage;
  delivery?: Record<EmailLanguage, EmailFields & { text: string }>;
};
export const emailCatalogue = catalogue;
export const emailAlias = ({ scenario, locale }: EmailDesign) => `sc_${scenario.replaceAll("-", "_")}_${locale}`;

function escape(value: string) {
  return value.replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]!);
}

function safeAction(value?: string) {
  if (!value) return "";
  try {
    const url = new URL(value);
    const origin = new URL(process.env.BETTER_AUTH_URL ?? "https://simbacasa.com").origin;
    return url.origin === origin && !url.username && !url.password ? url.href : "";
  } catch { return ""; }
}

const assets = "https://simbacasa.com/brand/email";
const paragraph = "font:16px/1.55 Arial,Helvetica,sans-serif;color:#243C37;overflow-wrap:anywhere;word-break:break-word;";
const record = new Set<EmailScenario>(["membership-contract", "cancellation-received", "cancellation-confirmed", "withdrawal-received", "refund-confirmed"]);

export function renderEmailTemplate(design: EmailDesign, assetOrigin = assets) {
  const { scenario, locale } = design;
  const copy = catalogue[scenario][locale];
  const de = locale === "de";
  const picture = copy.lion ? `<img class="mini-art lion" src="${assetOrigin}/${copy.lion}" width="112" alt="" style="display:block;width:112px;max-width:100%;height:auto;border:0;margin:0;image-rendering:pixelated">` : "";
  const postcard = copy.placement === "postcard" ? `<tr><td style="padding:8px 8px 0"><img class="postcard" src="${assetOrigin}/${copy.lion}" alt="" width="542" style="display:block;width:100%;max-width:542px;height:auto;image-rendering:pixelated;border:0"></td></tr>` : "";
  const heading = `<h1 class="heading" style="font:normal 32px/1.15 Georgia,Times New Roman,serif;color:#014E4C;margin:0 ${copy.placement === "heading" ? "0 0 0" : "0 15px"}">${escape(copy.heading)}</h1>`;
  const headingBlock = copy.placement === "heading" ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 14px"><tr><td valign="middle" style="padding:0 12px 0 0">${heading}</td><td valign="middle" width="112">${picture}</td></tr></table>` : heading;
  const button = copy.action ? `{{#action_url}}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0 13px;"><tr><td class="action-cell" align="center" bgcolor="#A9C9BF" style="background-color:#A9C9BF;border:1px solid #014E4C;border-radius:0;mso-padding-alt:13px 15px;"><a class="action-link" href="{{action_url}}" style="display:block;padding:13px 15px;color:#102624;text-decoration:none;font:bold 15px/22px Courier New,monospace">${escape(copy.action)}</a></td></tr></table>{{/action_url}}` : "";
  const delivery = `<div class="body-copy${record.has(scenario) ? " record-box" : ""}" style="${paragraph}${record.has(scenario) ? "margin:16px 0 17px;padding:12px 14px;border:1px solid #D5CDB8;background:#F0E7D5;" : "margin:0 0 17px;"}">{{#message_lines}}{{line}}<br>{{/message_lines}}</div>`;
  const accountAction = scenario === "verify-email" || scenario === "ready-to-join";
  const lead = scenario === "membership-contract" || accountAction
    ? copy.intro.split("\n\n").map(line => `<p class="body-copy" style="${paragraph}margin:0 0 16px">${escape(line.replace(/([.!?])(?=[A-ZÄÖÜ])/g, "$1 "))}</p>`).join("") : "";
  const summary = scenario === "membership-contract" ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:22px 0 15px;table-layout:fixed">{{#summary}}<tr><td class="summary-cell body-copy" style="padding:10px 8px 10px 0;border-bottom:1px solid #D5CDB8;${paragraph}">{{label}}</td><td class="summary-cell body-copy" style="padding:10px 0 10px 8px;border-bottom:1px solid #D5CDB8;${paragraph}font-weight:bold">{{value}}</td></tr>{{/summary}}</table>` : "";
  const contractualLinks = scenario === "membership-contract" || scenario.startsWith("renewal-reminder") ? `<p class="muted" style="font:14px/1.6 Arial,sans-serif;color:#5B6B69;margin:22px 0 0"><a class="text-link" style="color:#014E4C" href="{{site_url}}/membership/cancel${de ? "?lang=de" : ""}">${de ? "Vertrag kündigen" : "Cancel your contract"}</a>${scenario === "membership-contract" ? ` · <a class="text-link" style="color:#014E4C" href="{{site_url}}/membership/withdraw${de ? "?lang=de" : ""}">${de ? "Vertrag widerrufen" : "Withdraw from your contract"}</a>` : ""}</p>` : "";
  const verificationFallback = `{{#action_url}}<p class="muted" style="font:13px/1.6 Arial,sans-serif;color:#5B6B69;margin:0 0 15px">${de ? "Button funktioniert nicht?" : "Button not working?"} <a class="text-link" style="color:#014E4C;text-decoration:underline" href="{{action_url}}">${de ? "Link öffnen" : "Open the link"}</a>.</p>{{/action_url}}`;
  const cancellation = scenario === "cancellation-confirmed";
  const content = cancellation ? `${delivery}<div style="padding:0 0 2px">${picture}</div>${button}` : accountAction ? `${lead}${button}${verificationFallback}`
    : record.has(scenario) ? `${lead}${summary}${button}${delivery}${contractualLinks}` : `${delivery}${button}${contractualLinks}`;
  return `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${escape(copy.subject)}</title><style>
:root{color-scheme:light dark;supported-color-schemes:light dark}
@media only screen and (max-width:480px){.content{padding:24px 22px!important}.heading{font-size:29px!important}.outer{padding:18px 10px 24px!important}.logo{width:152px!important}}
@media (prefers-color-scheme:dark){
.window-bar{background-color:#426862!important;color:#FFF5E3!important;border-color:#759C8F!important}
.record-box{background-color:#243C37!important;border-color:#759C8F!important}
  body,.surface{background-color:#111D1D!important;color:#F4F1E9!important}
  .paper{background-color:#1C302E!important;border-color:#759C8F!important}
  .heading{color:#FFF5E3!important}
  .body-copy{color:#F4F1E9!important}
  .muted{color:#C1D0CB!important}
  .text-link{color:#E9CA8B!important}
  .summary-cell{border-color:#45615C!important}
  .action-cell{background-color:#A9C9BF!important;border-color:#759C8F!important}
  .action-link{color:#102624!important}
}
[data-ogsc] .surface{background-color:#111D1D!important}
[data-ogsc] .paper{background-color:#1C302E!important;border-color:#759C8F!important}
[data-ogsc] .heading{color:#FFF5E3!important}
[data-ogsc] .body-copy{color:#F4F1E9!important}
[data-ogsc] .muted{color:#C1D0CB!important}
[data-ogsc] .text-link{color:#E9CA8B!important}
[data-ogsc] .summary-cell{border-color:#45615C!important}
[data-ogsc] .action-cell{background-color:#A9C9BF!important;border-color:#759C8F!important}
[data-ogsc] .action-link{color:#102624!important}

@media only screen and (max-width:480px){.content{padding:21px 19px!important}.heading{font-size:28px!important}.mini-art{width:93px!important}.outer{padding:14px 8px 22px!important}.logo{width:152px!important}}
[data-ogsc] .window-bar{background-color:#426862!important;color:#FFF5E3!important;border-color:#759C8F!important}
</style></head><body style="margin:0;padding:0;background-color:#F0E7D5;color:#243C37;font-family:Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all">${escape(copy.preheader)}</div>
<table class="surface" role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#F0E7D5" style="background-color:#F0E7D5"><tr><td class="outer" align="center" style="padding:22px 12px 25px">
<!--[if mso]><table role="presentation" width="560"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;border-collapse:separate">
<tr><td align="center" style="padding:0 0 18px"><img class="logo" src="${assetOrigin}/wordmark.png" width="175" alt="SimbaCasa" style="display:block;width:175px;height:auto;margin:auto;border:0;color:#A9C9BF;font:italic bold 25px Georgia,serif"></td></tr>
<tr><td class="paper" bgcolor="#FAF5E9" style="background-color:#FAF5E9;border:1px solid #014E4C;border-radius:0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><!--language:start--><tr><td class="window-bar" bgcolor="#87B8B5" style="background-color:#87B8B5;border-bottom:1px solid #014E4C;color:#123E3C;font:bold 14px/1.4 Courier New,monospace;padding:10px 15px">${escape(copy.window)}</td></tr>${postcard}
<tr><td class="content" style="padding:24px 27px 25px">${headingBlock}${content}</td></tr><!--language:end--></table></td></tr>
<tr><td class="muted" align="center" style="font:13px/1.7 Arial,sans-serif;color:#5B6B69;padding:17px 4px 0">${de ? "Fragen? Antworte einfach auf diese E-Mail." : "Questions? Just reply to this email."}<br><a class="text-link" href="mailto:hello@simbacasa.com" style="color:#014E4C">hello@simbacasa.com</a> · <a class="text-link" href="https://simbacasa.com" style="color:#014E4C">simbacasa.com</a></td></tr>
<tr><td class="muted" align="center" style="font:italic 14px/1.5 Georgia,serif;color:#5B6B69;padding:8px 0 0">${de ? "In Berlin geboren. Überall zu Hause." : "Born in Berlin. At home in the world."}</td></tr>
</table><!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`;
}

export function renderTransactionalEmail(design: EmailDesign, text: string, assetOrigin?: string) {
  const copy = catalogue[design.scenario][design.locale];
  const actionUrl = safeAction(design.actionUrl);
  const fields = { message_lines: text.split(/\r?\n/).map(line => ({ line })), action_url: actionUrl,
    summary: design.summary ?? [], site_url: new URL(process.env.BETTER_AUTH_URL ?? "https://simbacasa.com").origin };
  const html = renderEmailTemplate(design, assetOrigin)
    .replace(/{{#action_url}}([\s\S]*?){{\/action_url}}/g, (_, content: string) => actionUrl ? content : "")
    .replace(/{{#message_lines}}[\s\S]*?{{\/message_lines}}|{{#summary}}([\s\S]*?){{\/summary}}|{{action_url}}|{{site_url}}/g, (placeholder, summaryRow: string | undefined) => {
      if (summaryRow) return fields.summary.map(row => summaryRow.replace(/{{(label|value)}}/g,
        (_, field: "label" | "value") => escape(row[field]))).join("");
      if (placeholder === "{{action_url}}") return escape(actionUrl);
      if (placeholder === "{{site_url}}") return escape(fields.site_url);
      return fields.message_lines.map(({ line }) => `${escape(line)}<br>`).join("");
    });
  const plain = (design.scenario === "verify-email" || design.scenario === "ready-to-join") && actionUrl ? `${copy.intro}\n\n${actionUrl}` : text;
  return { html, text: plain, subject: copy.subject, preheader: copy.preheader, fields };
}


/** Production delivery may combine two versions without changing the saved contract or receipt. */
export function renderDeliveryEmail(design: EmailDesign, text: string, assetOrigin?: string) {
  if (!isContractualEmail(design.scenario)) return renderTransactionalEmail(design, text, assetOrigin);
  const localised = (locale: EmailLanguage) => {
    const variant = design.delivery?.[locale];
    // Older queued records have only the accepted wording in one language.
    // Keep those facts verbatim and use a localised pointer in the other section.
    const original = locale === design.locale;
    const fallback = locale === "de"
      ? "Die Angaben zu diesem Vorgang stehen oben in der englischen Fassung."
      : "The details for this notice are in the German section below.";
    return renderTransactionalEmail({
      scenario: design.scenario, locale,
      actionUrl: variant?.actionUrl ?? design.actionUrl,
      summary: variant?.summary ?? (original ? design.summary : undefined),
    }, variant?.text ?? (original ? text : fallback), assetOrigin);
  };

  const english = localised("en");
  const german = localised("de");
  const germanRows = german.html.split("<!--language:start-->")[1].split("<!--language:end-->")[0];
  return { ...english,
    html: english.html.replace("<!--language:end-->", () => `</table></td></tr>
      <tr lang="de"><td class="paper" bgcolor="#FAF5E9" style="border:1px solid #014E4C">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${germanRows}<!--language:end-->`),
    text: `${english.text}\n\nDeutsch\n\n${german.text}`,
  };
}
