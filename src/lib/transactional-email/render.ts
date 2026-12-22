import { postCategoryColour, type PostCategory } from "../post-category-colours";
import { searchAlertPanorama } from "./search-alert-art";
import { illustratedOfferArtwork, illustratedOfferLabel } from "../sharing-illustration";
import { searchAlertEmailAction, searchAlertClosing, searchAlertCopy, searchAlertEmailText, searchAlertEmailOverflow, searchAlertListings, type SearchAlertMessage } from "../search-alert-message";
import catalogue from "./catalogue.json";
import { communityEmailLanguage, emailPurpose, recordedEmailLanguage } from "./language";

export type EmailScenario = keyof typeof catalogue;
export type EmailLanguage = "en" | "de";
type EmailFields = { searchAlert?: SearchAlertMessage; contractTerms?: string; actionUrl?: string; summary?: readonly { label: string; value: string }[] };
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
  const alert = scenario === "search-alert" && design.searchAlert ? searchAlertCopy(design.searchAlert) : null;
  const base = catalogue[scenario][locale];
  const copy = alert ? { ...base, ...alert, heading: alert.headline, preheader: alert.intro, lion: "", placement: "", action: "" } : base;
  const de = locale === "de";
  const paper = alert ? "#F8F3E7" : "#FAF5E9";
  const picture = copy.lion ? `<img class="mini-art lion" src="${assetOrigin}/${copy.lion}" width="112" alt="" style="display:block;width:112px;max-width:100%;height:auto;border:0;margin:0;image-rendering:pixelated">` : "";
  const panorama = alert && design.searchAlert ? searchAlertPanorama(design.searchAlert) : null;
  const mailWidth = alert ? 600 : 560;
  const postcard = panorama ? `<tr><td bgcolor="#E7DBC8"><img src="${escape(assetOrigin)}/${panorama.file}" width="${mailWidth}" alt="${escape(panorama.alt)}" style="display:block;width:100%;max-width:${mailWidth}px;height:auto;border:0;image-rendering:pixelated;color:#014E4C"></td></tr>` : copy.placement === "postcard" ? `<tr><td style="padding:8px 8px 0"><img class="postcard" src="${assetOrigin}/${copy.lion}" alt="" width="542" style="display:block;width:100%;max-width:542px;height:auto;image-rendering:pixelated;border:0"></td></tr>` : "";
  const heading = `<h1 class="heading" style="font:normal 32px/1.15 Georgia,Times New Roman,serif;color:#014E4C;margin:0 ${copy.placement === "heading" ? "0 0 0" : "0 15px"}">${escape(copy.heading)}</h1>`;
  const headingBlock = copy.placement === "heading" ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 14px"><tr><td valign="middle" style="padding:0 12px 0 0">${heading}</td><td valign="middle" width="112">${picture}</td></tr></table>` : heading;
  const actionKind = scenario === "reactivated-combined-offer" ? "offer"
    : scenario === "reactivated-combined-search" ? "search" : undefined;
  const actionBackground = actionKind ? postCategoryColour[actionKind] : "#A9C9BF";
  const actionBorder = actionKind ? postCategoryColour.ink : "#014E4C";
  const actionInk = actionKind ? postCategoryColour.ink : "#102624";
  const button = copy.action ? `{{#action_url}}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0 13px;"><tr><td${actionKind ? "" : ' class="action-cell"'} align="center" bgcolor="${actionBackground}" style="background-color:${actionBackground};border:1px solid ${actionBorder};border-radius:0;mso-padding-alt:13px 15px;"><a${actionKind ? "" : ' class="action-link"'} href="{{action_url}}" style="display:block;padding:13px 15px;color:${actionInk};text-decoration:none;font:bold 15px/22px Courier New,monospace">${escape(copy.action)}</a></td></tr></table>{{/action_url}}` : "";
  const contract = scenario === "membership-contract";
  const termsHeading = contract ? `<h2 class="body-copy" style="${paragraph}margin:0 0 12px;font-weight:bold">${de ? "Vertragsbedingungen" : "Membership terms"}</h2>` : "";
  const delivery = `<div class="body-copy${record.has(scenario) ? " record-box" : ""}" style="${paragraph}${record.has(scenario) ? "margin:16px 0 17px;padding:12px 14px;border:1px solid #D5CDB8;background:#F0E7D5;" : "margin:0 0 17px;"}">${termsHeading}{{#message_lines}}{{line}}<br>{{/message_lines}}</div>`;
  const accountAction = scenario === "verify-email" || scenario === "ready-to-join";
  const lead = scenario === "membership-contract" || accountAction
    ? copy.intro.split("\n\n").map(line => `<p class="body-copy" style="${paragraph}margin:0 0 16px">${escape(line.replace(/([.!?])(?=[A-ZÄÖÜ])/g, "$1 "))}</p>`).join("") : "";
  const summary = scenario === "membership-contract" ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:22px 0 15px;table-layout:fixed">{{#summary}}<tr><td class="summary-cell body-copy" style="padding:10px 8px 10px 0;border-bottom:1px solid #D5CDB8;${paragraph}">{{label}}</td><td class="summary-cell body-copy" style="padding:10px 0 10px 8px;border-bottom:1px solid #D5CDB8;${paragraph}font-weight:bold">{{value}}</td></tr>{{/summary}}</table>` : "";
  const contractualLinks = scenario === "membership-contract" || scenario.startsWith("renewal-reminder") ? `<p class="muted" style="font:14px/1.6 Arial,sans-serif;color:#5B6B69;margin:22px 0 0"><a class="text-link" style="color:#014E4C" href="{{site_url}}/membership/cancel${de ? "?lang=de" : ""}">${de ? "Vertrag kündigen" : "Cancel your contract"}</a>${scenario === "membership-contract" ? ` · <a class="text-link" style="color:#014E4C" href="{{site_url}}/membership/withdraw${de ? "?lang=de" : ""}">${de ? "Vertrag widerrufen" : "Withdraw from your contract"}</a>` : ""}</p>` : "";
  const cancellation = scenario === "cancellation-confirmed";
  const content = cancellation ? `${delivery}<div style="padding:0 0 2px">${picture}</div>${button}` : accountAction ? `${lead}${button}`
    : record.has(scenario) ? `${lead}${summary}${button}${delivery}${contractualLinks}` : `${delivery}${button}${contractualLinks}`;
  return `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${escape(copy.subject)}</title><style>
:root{color-scheme:light dark;supported-color-schemes:light dark}
@media only screen and (max-width:480px){.content{padding:24px 22px!important}.heading{font-size:29px!important}.outer{padding:18px 10px 24px!important}.logo{width:152px!important}}
@media (prefers-color-scheme:dark){
.window-bar{background-color:#426862!important;color:#FFF5E3!important;border-color:#759C8F!important}
.record-box{background-color:#243C37!important;border-color:#759C8F!important}
  body,.surface{background-color:#111D1D!important;color:#F4F1E9!important}
  .paper{background-color:#1C302E!important;border-color:#759C8F!important}
  .heading,.alert-listing-title{color:#FFF5E3!important}
  .body-copy{color:#F4F1E9!important}
  .muted{color:#C1D0CB!important}
  .text-link{color:#E9CA8B!important}
  .summary-cell{border-color:#45615C!important}
  .action-cell{background-color:#A9C9BF!important;border-color:#759C8F!important}
  .action-link{color:#102624!important}
}
[data-ogsc] .surface{background-color:#111D1D!important}
[data-ogsc] .paper{background-color:#1C302E!important;border-color:#759C8F!important}
[data-ogsc] .heading,[data-ogsc] .alert-listing-title{color:#FFF5E3!important}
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
<!--[if mso]><table role="presentation" width="${mailWidth}"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:${mailWidth}px;border-collapse:separate">
<tr><td align="center" style="padding:0 0 18px"><img class="logo" src="${assetOrigin}/wordmark.png" width="175" alt="SimbaCasa" style="display:block;width:175px;height:auto;margin:auto;border:0;color:#A9C9BF;font:italic bold 25px Georgia,serif"></td></tr>
<tr><td class="paper" bgcolor="${paper}" style="background-color:${paper};border:1px solid #014E4C;border-radius:0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><!--language:start--><tr><td class="window-bar" bgcolor="#87B8B5" style="background-color:#87B8B5;border-bottom:1px solid #014E4C;color:#123E3C;font:bold 14px/1.4 Courier New,monospace;padding:10px 15px">${escape(copy.window)}</td></tr>${postcard}
<tr><td class="content" style="padding:24px 27px 25px">${headingBlock}${content}</td></tr><!--language:end--></table></td></tr>
${alert ? `<tr><td class="muted" align="center" style="font:13px/1.7 Arial,sans-serif;padding:17px 4px 0">${alertLink(alert.manage, "Manage search alerts")} · ${alertLink(alert.optOut, "Turn off alerts")}</td></tr>` : `<tr><td class="muted" align="center" style="font:13px/1.7 Arial,sans-serif;color:#5B6B69;padding:17px 4px 0">${de ? "Fragen? Antworte einfach auf diese E-Mail." : "Questions? Just reply to this email."}<br><a class="text-link" href="mailto:hello@simbacasa.com" style="color:#014E4C">hello@simbacasa.com</a> · <a class="text-link" href="https://simbacasa.com" style="color:#014E4C">simbacasa.com</a></td></tr>
<tr><td class="muted" align="center" style="font:italic 14px/1.5 Georgia,serif;color:#5B6B69;padding:8px 0 0">${de ? "In Berlin geboren. Überall zu Hause." : "Born in Berlin. At home in the world."}</td></tr>`}
</table><!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`;
}

function historicalContractTerms(text: string) {
  // Previously queued confirmations wrap the saved terms in a fixed plain-text envelope.
  const envelope = /^(?:Confirmation of your membership|Bestätigung deiner Mitgliedschaft)\r?\n(?:[^\r\n]+\r?\n){5}\r?\n([\s\S]*?)\r?\n\r?\n(?:Manage your membership|Mitgliedschaft verwalten): https?:\/\/[^\r\n]+\r?\n(?:Cancel your contract|Vertrag kündigen): https?:\/\/[^\r\n]+\r?\n(?:Withdraw from your contract|Vertrag widerrufen): https?:\/\/[^\r\n]+\r?\n(?:Contact|Kontakt): hello@simbacasa\.com$/;
  return envelope.exec(text)?.[1];
}

function renderContractTerms(terms: string) {
  return terms.split(/\r?\n\r?\n/).map(section => {
    const [heading, ...lines] = section.split(/\r?\n/);
    const title = lines.length ? `<strong>${escape(heading)}</strong><br>` : "";
    const body = lines.length ? lines.map(escape).join("<br>") : escape(heading);
    return `<p style="margin:0 0 12px">${title}${body}</p>`;
  }).join("");
}

const webLinks = /https?:\/\/[^\s<>"']*[^\s<>"'.,;:!?)]/g;

function linkKey(value: string) {
  try {
    const url = new URL(value);
    url.searchParams.delete("lang");
    url.searchParams.sort();
    return url.href;
  } catch {
    return value;
  }
}

function renderMessageLines(lines: string[], links: Map<string, { url: string; label: string }>, locale: EmailLanguage) {
  const seen = new Set(links.keys());
  return lines.flatMap(line => {
    const urls = [...line.matchAll(webLinks)];
    const standalone = urls.length === 1 && line.trim() === urls[0][0];
    const labelPrefix = urls.length === 1 && line.match(/^([^:]+): https?:\/\//)?.[1];
    if ((standalone || labelPrefix) && urls[0].index! + urls[0][0].length === line.trimEnd().length) {
      const url = urls[0][0];
      const key = linkKey(url);
      if (seen.has(key)) return [];
      if (!safeAction(url)) return [escape(line) + "<br>"];
      seen.add(key);
      const label = labelPrefix || (locale === "de" ? "Link öffnen" : "Open the link");
      return [`<a class="text-link" style="color:#014E4C;text-decoration:underline" href="${escape(url)}">${escape(label)}</a><br>`];
    }
    let position = 0;
    let html = "";
    for (const match of urls) {
      const url = match[0];
      const index = match.index!;
      const key = linkKey(url);
      const label = links.get(key)?.label || (locale === "de" ? "Link öffnen" : "Open the link");
      html += escape(line.slice(position, index));
      html += seen.has(key) ? escape(label) : safeAction(url)
        ? `<a class="text-link" style="color:#014E4C;text-decoration:underline" href="${escape(url)}">${escape(label)}</a>`
        : escape(url);
      seen.add(key);
      position = index + url.length;
    }
    return [html + escape(line.slice(position)) + "<br>"];
  }).join("").replace(/(?:<br>)+$/, "");
}

function alertLink(url: string, label: string) {
  return `<a class="text-link" style="color:#014E4C" href="${escape(safeAction(url))}">${escape(label)}</a>`;
}

function alertButton(url: string, label: string, kind: PostCategory) {
  const colour = postCategoryColour[kind];
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:14px"><tr>
<td bgcolor="${colour}" style="background-color:${colour};border:1px solid ${postCategoryColour.ink};mso-padding-alt:10px 15px">
<a style="display:block;padding:10px 15px;color:${postCategoryColour.ink};text-decoration:none;font:bold 15px/21px Courier New,monospace" href="${escape(safeAction(url))}">${escape(label)}</a>
</td></tr></table>`;
}

function renderSearchAlert(message: SearchAlertMessage) {
  const copy = searchAlertCopy(message);
  const listings = searchAlertListings(message);
  const instant = message.frequency === "instant";
  const origin = new URL(process.env.BETTER_AUTH_URL ?? "https://simbacasa.com").origin;
  const entries = listings.map(listing => {
    const cover = safeAction(listing.illustrated
      ? origin + illustratedOfferArtwork(listing.city, listing.country)
      : listing.cover.replace(/(\/api\/shared-cover\/\d+)$/, "$1?illustration=1"));
    const alt = listing.illustrated ? "SimbaCasa home illustration" : `Cover photograph of ${listing.title}`;
    const image = cover ? `<img src="${escape(cover)}" width="${instant ? 522 : 190}" alt="${escape(alt)}"
style="display:block;width:100%;height:auto;border:0;color:#315451">` : "";
    const frame = `<table role="presentation" cellpadding="0" cellspacing="0" width="100%" bgcolor="#F9F1E2" style="background-color:#F9F1E2"><tr>
<td style="padding:${instant ? 8 : 5}px">${image}${listing.illustrated ? `<div style="font:11px/1.3 Arial,sans-serif;color:#315451;padding-top:5px">${illustratedOfferLabel}</div>` : ""}</td></tr></table>`;
    const title = instant ? escape(listing.title) : alertLink(listing.url, listing.title);
    const details = `<h2 class="alert-listing-title" style="font:normal ${instant ? 28 : 21}px/1.18 Georgia,serif;color:#014E4C;margin:0 0 6px;overflow-wrap:anywhere">${title}</h2>
${listing.details.filter(line => line !== illustratedOfferLabel).map(line => `<div${line === listing.price ? ' style="font-weight:bold;font-size:16px"' : ""}>${escape(line)}</div>`).join("")}`;
    return instant ? `<div style="margin:0 0 22px">${frame}<div style="padding-top:14px">${details}${alertButton(listing.url, "View home", "offer")}</div></div>`
      : `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 19px;table-layout:fixed">
<tr><td width="38%" valign="top">${frame}</td><td class="body-copy" valign="top" style="${paragraph}padding-left:12px;font-size:14px">${details}</td></tr></table>`;
  }).join("");
  const overflow = searchAlertEmailOverflow(message);
  const compact = overflow.items.length ? `<h2 class="body-copy" style="font:normal 17px/1.3 Courier New,monospace;color:#315451;margin:22px 0 13px">${escape(overflow.heading)}</h2>
${overflow.items.map(item => `<div style="margin:0 0 13px"><h3 class="alert-listing-title" style="font:normal 19px/1.2 Georgia,serif;margin:0 0 3px">${alertLink(item.url, item.title)}</h3>
<div style="font-size:13px">${escape(item.summary)}</div></div>`).join("")}
${overflow.remaining ? `<p>${overflow.remaining} more in your matching results.</p>` : ""}` : "";
  return `<p style="margin:0 0 12px">${escape(copy.greeting)}</p><p style="margin:0 0 17px">${escape(copy.intro)}</p>${entries}
${compact}
${!instant ? alertButton(copy.all.url, searchAlertEmailAction(copy), copy.all.label === "View all matching homes" ? "offer" : "search") : ""}
<p style="margin:22px 0 0">${escape(searchAlertClosing).replace("\n", "<br>")}</p>`;
}

export function renderTransactionalEmail(design: EmailDesign, text: string, assetOrigin?: string) {
  const copy = catalogue[design.scenario][design.locale];
  const actionUrl = copy.action ? safeAction(design.actionUrl) : "";
  const origin = new URL(process.env.BETTER_AUTH_URL ?? "https://simbacasa.com").origin;
  const de = design.locale === "de";
  const links = new Map<string, { url: string; label: string }>();
  const addLink = (url: string, label: string) => links.set(linkKey(url), { url, label });
  if (actionUrl) addLink(actionUrl, copy.action);
  if (design.scenario === "membership-contract" || design.scenario.startsWith("renewal-reminder")) {
    addLink(`${origin}/membership/cancel${de ? "?lang=de" : ""}`, de ? "Vertrag kündigen" : "Cancel your contract");
  }
  if (design.scenario === "membership-contract") {
    addLink(`${origin}/membership/withdraw${de ? "?lang=de" : ""}`, de ? "Vertrag widerrufen" : "Withdraw from your contract");
  }
  const terms = design.scenario === "membership-contract"
    ? design.contractTerms ?? (design.summary?.length ? historicalContractTerms(text) : undefined)
    : undefined;
  const fields = { message_lines: text.split(/\r?\n/).map(line => ({ line })), action_url: actionUrl,
    summary: design.summary ?? [], site_url: origin };
  const html = renderEmailTemplate(design, assetOrigin)
    .replace(/{{#action_url}}([\s\S]*?){{\/action_url}}/g, (_, content: string) => actionUrl ? content : "")
    .replace(/{{#message_lines}}[\s\S]*?{{\/message_lines}}|{{#summary}}([\s\S]*?){{\/summary}}|{{action_url}}|{{site_url}}/g, (placeholder, summaryRow: string | undefined) => {
      if (summaryRow) return fields.summary.map(row => summaryRow.replace(/{{(label|value)}}/g,
        (_, field: "label" | "value") => escape(row[field]))).join("");
      if (placeholder === "{{action_url}}") return escape(actionUrl);
      if (placeholder === "{{site_url}}") return escape(fields.site_url);
      if (terms !== undefined) return renderContractTerms(terms);
      if (design.scenario === "search-alert" && design.searchAlert) return renderSearchAlert(design.searchAlert);
      const lines = fields.message_lines.map(({ line }) => line);
      if (lines[0]?.trim() === copy.heading) lines.shift();
      return renderMessageLines(lines, links, design.locale);
    });
  const alert = design.scenario === "search-alert" && design.searchAlert;
  const plainBody = alert ? searchAlertEmailText(alert) : (design.scenario === "verify-email" || design.scenario === "ready-to-join") && actionUrl ? `${copy.intro}\n\n${actionUrl}` : text;
  const included = new Set([...plainBody.matchAll(webLinks)].map(([url]) => linkKey(url)));
  const missingLinks = [...links].filter(([key]) => !included.has(key)).map(([, link]) => `${link.label}: ${link.url}`);
  const plain = missingLinks.length ? `${plainBody.trimEnd()}\n\n${missingLinks.join("\n")}` : plainBody;
  return { html, text: plain, subject: alert ? searchAlertCopy(alert).subject : copy.subject, preheader: alert ? searchAlertCopy(alert).intro : copy.preheader, fields };
}


/** Select one edition. The accepted contract snapshot is always authoritative. */
export function renderDeliveryEmail(design: EmailDesign, text: string, assetOrigin?: string) {
  const purpose = emailPurpose[design.scenario];
  const recorded = recordedEmailLanguage(design.locale);
  if (purpose === "contract") return renderTransactionalEmail({ ...design, locale: recorded }, text, assetOrigin);

  const english = design.delivery?.en;
  if (english) {
    return renderTransactionalEmail({ ...design, ...english, locale: communityEmailLanguage }, english.text, assetOrigin);
  }
  if (recorded === "de" && purpose === "community") {
    // The dispatch worker already puts rendering failures into manual review.
    // A translated shell cannot safely recover facts from a German-only queue item.
    throw new Error("Email requires an English version before delivery.");
  }
  return renderTransactionalEmail({ ...design, locale: recorded }, text, assetOrigin);
}
