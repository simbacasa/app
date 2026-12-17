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
const paragraph = "font:16px/1.6 Arial,Helvetica,sans-serif;color:#243C37;overflow-wrap:anywhere;word-break:break-word;";
const record = new Set<EmailScenario>(["membership-contract", "cancellation-received", "cancellation-confirmed", "withdrawal-received"]);

export function renderEmailTemplate(design: EmailDesign, assetOrigin = assets) {
  const { scenario, locale } = design;
  const copy = catalogue[scenario][locale];
  const de = locale === "de";
  const picture = copy.lion ? `<img class="lion" src="${assetOrigin}/${copy.lion}" width="112" alt="" style="display:block;width:112px;max-width:100%;height:auto;border:0;margin:0 0 10px;image-rendering:pixelated">` : "";
  const button = copy.action ? `{{#action_url}}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:5px 0 12px;"><tr><td align="center" bgcolor="#A8CDC0" style="border:1px solid #014E4C;mso-padding-alt:13px 15px;"><a href="{{action_url}}" style="display:block;padding:13px 15px;color:#014E4C;text-decoration:none;font:bold 16px/20px Courier New,monospace">${escape(copy.action)}</a></td></tr></table>{{/action_url}}` : "";
  const delivery = `<div style="${paragraph}margin:0 0 17px;">{{#message_lines}}{{line}}<br>{{/message_lines}}</div>`;
  const accountAction = scenario === "verify-email" || scenario === "ready-to-join";
  const lead = scenario === "membership-contract" || accountAction
    ? copy.intro.split("\n\n").map(line => `<p style="${paragraph}margin:0 0 16px">${escape(line.replace(/([.!?])(?=[A-ZÄÖÜ])/g, "$1 "))}</p>`).join("") : "";
  const summary = scenario === "membership-contract" ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 15px">{{#summary}}<tr><td style="padding:6px;border-bottom:1px solid #D8CFBE;${paragraph}">{{label}}</td><td style="padding:6px;border-bottom:1px solid #D8CFBE;${paragraph}">{{value}}</td></tr>{{/summary}}</table>` : "";
  const contractualLinks = scenario === "membership-contract" || scenario.startsWith("renewal-reminder") ? `<p style="font:14px/1.6 Arial,sans-serif"><a style="color:#014E4C" href="{{site_url}}/membership/cancel${de ? "?lang=de" : ""}">${de ? "Vertrag kündigen" : "Cancel your contract"}</a>${scenario === "membership-contract" ? ` · <a style="color:#014E4C" href="{{site_url}}/membership/withdraw${de ? "?lang=de" : ""}">${de ? "Vertrag widerrufen" : "Withdraw from your contract"}</a>` : ""}</p>` : "";
  const verificationFallback = `{{#action_url}}<p style="font:13px/1.6 Arial,sans-serif;overflow-wrap:anywhere;word-break:break-word"><a style="color:#014E4C" href="{{action_url}}">{{action_url}}</a></p>{{/action_url}}`;
  const cancellation = scenario === "cancellation-confirmed";
  const content = cancellation ? `${delivery}${picture}${button}` : accountAction ? `${lead}${button}${verificationFallback}`
    : record.has(scenario) ? `${lead}${summary}${button}${delivery}${contractualLinks}` : `${delivery}${button}${contractualLinks}`;
  return `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${escape(copy.subject)}</title><style>
@media only screen and (max-width:480px){.content{padding:20px 16px!important}.heading{font-size:27px!important}.outer{padding:16px 10px 22px!important}.logo{width:152px!important}.lion{width:92px!important}}
@media (prefers-color-scheme:dark){.surface{background:#e8dfcb!important}.paper{background:#faf6ef!important}}
</style></head><body style="margin:0;padding:0;background:#F0E7D5;color:#243C37;font-family:Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all">${escape(copy.heading)}</div>
<table class="surface" role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#F0E7D5"><tr><td class="outer" align="center" style="padding:24px 12px 28px">
<!--[if mso]><table role="presentation" width="560"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;border-collapse:separate">
<tr><td align="center" style="padding:0 0 16px"><img class="logo" src="${assetOrigin}/wordmark.png" width="175" alt="SimbaCasa" style="display:block;width:175px;height:auto;margin:auto;border:0;color:#014E4C;font:italic bold 25px Georgia,serif"></td></tr>
<tr><td class="paper" bgcolor="#FAF6EF" style="border:1px solid #D8CFBE"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td height="5" bgcolor="#A8CDC0" style="height:5px;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td class="content" style="padding:28px 26px 26px">${cancellation ? "" : picture}<h1 class="heading" style="font:normal 32px/1.16 Georgia,Times New Roman,serif;color:#014E4C;margin:0 0 16px">${escape(copy.heading)}</h1>${content}</td></tr></table></td></tr>
<tr><td align="center" style="font:12px/1.65 Arial,sans-serif;color:#465C53;padding:17px 4px 0">${de ? "Fragen? Antworte einfach auf diese E-Mail." : "Questions? Just reply to this email."}<br><a href="mailto:hello@simbacasa.com" style="color:#014E4C">hello@simbacasa.com</a> · <a href="https://simbacasa.com" style="color:#014E4C">simbacasa.com</a></td></tr>
<tr><td align="center" style="font:italic 12px/1.5 Georgia,serif;color:#014E4C;padding:9px 0 0">${de ? "In Berlin geboren. Überall zu Hause." : "Born in Berlin. At home in the world."}</td></tr>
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
