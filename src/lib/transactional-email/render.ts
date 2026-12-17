import catalogue from "./catalogue.json";

export type EmailScenario = keyof typeof catalogue;
export type EmailLanguage = "en" | "de";
export type EmailDesign = { scenario: EmailScenario; locale: EmailLanguage; actionUrl?: string; summary?: readonly { label: string; value: string }[] };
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
const paragraph = "font:16px/1.65 Arial,Helvetica,sans-serif;color:#243C37;overflow-wrap:anywhere;word-break:break-word;";
const record = new Set<EmailScenario>(["membership-contract", "cancellation-received", "cancellation-confirmed", "withdrawal-received"]);

export function renderEmailTemplate(design: EmailDesign, assetOrigin = assets) {
  const { scenario, locale } = design;
  const copy = catalogue[scenario][locale];
  const de = locale === "de";
  const picture = copy.lion ? `<img class="lion" src="${assetOrigin}/${copy.lion}" width="176" alt="" style="display:block;width:176px;max-width:100%;height:auto;border:0;margin:0 0 16px;image-rendering:pixelated">` : "";
  const button = copy.action ? `{{#action_url}}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0 13px;"><tr><td class="action-cell" align="center" bgcolor="#FDA52F" style="background-color:#FDA52F;border:1px solid #FDA52F;border-radius:6px;mso-padding-alt:15px 20px;"><a class="action-link" href="{{action_url}}" style="display:block;padding:15px 20px;color:#102624;text-decoration:none;font:bold 16px/22px Arial,Helvetica,sans-serif">${escape(copy.action)}</a></td></tr></table>{{/action_url}}` : "";
  const delivery = `<div class="body-copy" style="${paragraph}margin:0 0 17px;">{{#message_lines}}{{line}}<br>{{/message_lines}}</div>`;
  const accountAction = scenario === "verify-email" || scenario === "ready-to-join";
  const lead = scenario === "membership-contract" || accountAction
    ? copy.intro.split("\n\n").map(line => `<p class="body-copy" style="${paragraph}margin:0 0 16px">${escape(line.replace(/([.!?])(?=[A-ZÄÖÜ])/g, "$1 "))}</p>`).join("") : "";
  const summary = scenario === "membership-contract" ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:22px 0 15px;table-layout:fixed">{{#summary}}<tr><td class="summary-cell body-copy" style="padding:10px 8px 10px 0;border-bottom:1px solid #DED8CC;${paragraph}">{{label}}</td><td class="summary-cell body-copy" style="padding:10px 0 10px 8px;border-bottom:1px solid #DED8CC;${paragraph}font-weight:bold">{{value}}</td></tr>{{/summary}}</table>` : "";
  const contractualLinks = scenario === "membership-contract" || scenario.startsWith("renewal-reminder") ? `<p class="muted" style="font:14px/1.6 Arial,sans-serif;color:#5B6B69;margin:22px 0 0"><a class="text-link" style="color:#014E4C" href="{{site_url}}/membership/cancel${de ? "?lang=de" : ""}">${de ? "Vertrag kündigen" : "Cancel your contract"}</a>${scenario === "membership-contract" ? ` · <a class="text-link" style="color:#014E4C" href="{{site_url}}/membership/withdraw${de ? "?lang=de" : ""}">${de ? "Vertrag widerrufen" : "Withdraw from your contract"}</a>` : ""}</p>` : "";
  const verificationFallback = `{{#action_url}}<p class="muted" style="font:13px/1.6 Arial,sans-serif;color:#5B6B69;margin:0 0 20px">${de ? "Button funktioniert nicht?" : "Button not working?"} <a class="text-link" style="color:#014E4C;text-decoration:underline" href="{{action_url}}">${de ? "Link öffnen" : "Open the link"}</a>.</p>{{/action_url}}`;
  const cancellation = scenario === "cancellation-confirmed";
  const content = cancellation ? `${delivery}${picture}${button}` : accountAction ? `${lead}${button}${verificationFallback}`
    : record.has(scenario) ? `${lead}${summary}${button}${delivery}${contractualLinks}` : `${delivery}${button}${contractualLinks}`;
  return `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${escape(copy.subject)}</title><style>
:root{color-scheme:light dark;supported-color-schemes:light dark}
@media only screen and (max-width:480px){.content{padding:24px 22px!important}.heading{font-size:29px!important}.outer{padding:18px 10px 24px!important}.logo{width:152px!important}.lion{width:152px!important}}
@media (prefers-color-scheme:dark){
  body,.surface{background-color:#111D1D!important;color:#F4F1E9!important}
  .paper{background-color:#1C302E!important;border-color:#36524E!important}
  .heading{color:#FFF5E3!important}
  .body-copy{color:#F4F1E9!important}
  .muted{color:#C1D0CB!important}
  .text-link{color:#F9C46F!important}
  .summary-cell{border-color:#45615C!important}
  .action-cell{background-color:#FDA52F!important;border-color:#FDA52F!important}
  .action-link{color:#102624!important}
}
[data-ogsc] .surface{background-color:#111D1D!important}
[data-ogsc] .paper{background-color:#1C302E!important;border-color:#36524E!important}
[data-ogsc] .heading{color:#FFF5E3!important}
[data-ogsc] .body-copy{color:#F4F1E9!important}
[data-ogsc] .muted{color:#C1D0CB!important}
[data-ogsc] .text-link{color:#F9C46F!important}
[data-ogsc] .summary-cell{border-color:#45615C!important}
[data-ogsc] .action-cell{background-color:#FDA52F!important;border-color:#FDA52F!important}
[data-ogsc] .action-link{color:#102624!important}
</style></head><body style="margin:0;padding:0;background-color:#F7F5F0;color:#243C37;font-family:Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all">${escape(copy.heading)}</div>
<table class="surface" role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#F7F5F0" style="background-color:#F7F5F0"><tr><td class="outer" align="center" style="padding:32px 12px 32px">
<!--[if mso]><table role="presentation" width="560"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;border-collapse:separate">
<tr><td align="center" style="padding:0 0 22px"><img class="logo" src="${assetOrigin}/wordmark.png" width="175" alt="SimbaCasa" style="display:block;width:175px;height:auto;margin:auto;border:0;color:#FDA52F;font:italic bold 25px Georgia,serif"></td></tr>
<tr><td class="paper" bgcolor="#FFFCF6" style="background-color:#FFFCF6;border:1px solid #DED8CC;border-radius:10px;overflow:hidden"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td height="5" bgcolor="#FDA52F" style="background-color:#FDA52F;height:5px;font-size:0;line-height:0;border-radius:9px 9px 0 0">&nbsp;</td></tr>
<tr><td class="content" style="padding:32px 34px 26px">${cancellation ? "" : picture}<h1 class="heading" style="font:normal 34px/1.15 Georgia,Times New Roman,serif;color:#014E4C;margin:0 0 20px">${escape(copy.heading)}</h1>${content}</td></tr></table></td></tr>
<tr><td class="muted" align="center" style="font:13px/1.7 Arial,sans-serif;color:#5B6B69;padding:23px 4px 0">${de ? "Fragen? Antworte einfach auf diese E-Mail." : "Questions? Just reply to this email."}<br><a class="text-link" href="mailto:hello@simbacasa.com" style="color:#014E4C">hello@simbacasa.com</a> · <a class="text-link" href="https://simbacasa.com" style="color:#014E4C">simbacasa.com</a></td></tr>
<tr><td class="muted" align="center" style="font:italic 14px/1.5 Georgia,serif;color:#5B6B69;padding:12px 0 0">${de ? "In Berlin geboren. Überall zu Hause." : "Born in Berlin. At home in the world."}</td></tr>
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
  return { html, text: plain, subject: copy.subject, preheader: copy.heading, fields };
}
