import { documentMint as mint, documentPetrol as petrol, drawMembershipPdfBrand, registerMembershipPdfFonts } from "./membership-pdf-brand";
import PDFDocument from "pdfkit";
import type { MembershipLocale } from "./membership-contract";

type Confirmation = { text: string; design?: { locale?: MembershipLocale } };
type TextOptions = PDFKit.Mixins.TextOptions;
type Font = "display" | "italic" | "body" | "pixel";

const copy = {
  en: {
    title: "Confirmation of your membership",
    managing: "Managing your membership",
    panel: "Your Roaring Membership",
    links: "Membership links",
    footer: "SIMBACASA · MEMBERSHIP CONFIRMATION",
    tagline: "Born in Berlin. At home in the world.",
    period: { annual: "/ year", monthly: "/ month" },
    actions: ["Manage your membership", "Cancel your contract", "Withdraw from your contract", "Contact"],
  },
  de: {
    title: "Bestätigung deiner Mitgliedschaft",
    managing: "Deine Mitgliedschaft verwalten",
    panel: "Deine Roaring-Mitgliedschaft",
    links: "Links zur Mitgliedschaft",
    footer: "SIMBACASA · MITGLIEDSCHAFTSBESTÄTIGUNG",
    tagline: "In Berlin geboren. Überall zu Hause.",
    period: { annual: "/ Jahr", monthly: "/ Monat" },
    actions: ["Mitgliedschaft verwalten", "Vertrag kündigen", "Vertrag widerrufen", "Kontakt"],
  },
};

function readSnapshot(confirmation: Confirmation) {
  // The confirmation email persisted the accepted wording and original payment
  // facts together. Never substitute the current terms or billing settings.
  const text = confirmation.text.replace(/\r\n/g, "\n");
  const blocks = text.split("\n\n");
  const locale = confirmation.design?.locale ?? (text.startsWith(copy.de.title) ? "de" : "en");
  const [title, ...lines] = blocks[0].split("\n");
  const rows = lines.map(line => {
    const colon = line.indexOf(": ");
    return colon < 0 ? null : { label: line.slice(0, colon), value: line.slice(colon + 2) };
  });
  const [reference, version, contribution, start, renewal] = rows;
  const summary = rows.length === 5 && reference && version && contribution && start && renewal
    && /^(Contract reference|Vertragsreferenz)$/.test(reference.label)
    ? { reference, version, contribution, start, renewal } : null;
  if (!summary) {
    // Older or unrecognised records are printed verbatim instead of guessing
    // which lines represent terms or replacing missing contractual facts.
    return { locale, summary, title: copy[locale].title, sections: [{ heading: "", body: text }] };
  }

  const links = blocks.at(-1)?.split("\n");
  const actions = copy[locale].actions;
  const hasLinks = links?.length === actions.length && actions.every((label, index) => links[index].startsWith(label + ": "));
  const sections = blocks.slice(1, hasLinks ? -1 : undefined).map(block => {
    const newline = block.indexOf("\n");
    return newline < 0 ? { heading: "", body: block } : { heading: block.slice(0, newline), body: block.slice(newline + 1) };
  });
  return { locale, title, summary, sections };
}

const ink = "#203633";
const muted = "#435d56";
const cream = "#f8f3e7";
const rule = "#c9bea6";
const margin = 47;

export function membershipContractOrigin(env = process.env) {
  const staging = env.APP_ENV === "staging" || env.VERCEL_ENV === "preview";
  if (!staging && (env.APP_ENV === "production" || env.VERCEL_ENV === "production")) return "https://simbacasa.com";
  return env.BETTER_AUTH_URL ?? "http://localhost:4000";
}

export function renderMembershipContract(confirmation: Confirmation, site: string): Promise<Buffer> {
  return renderMembershipDocument(readSnapshot(confirmation), site);
}

export function renderMembershipWithdrawal(receipt: string, locale: MembershipLocale, site: string) {
  const title = locale === "de" ? "Dein Widerruf" : "Your withdrawal declaration";
  return renderMembershipDocument({ locale, title, summary: null, sections: [{ heading: "", body: receipt }] }, site, true);
}

function renderMembershipDocument(snapshot: ReturnType<typeof readSnapshot>, site: string, withdrawal = false): Promise<Buffer> {
  const language = copy[snapshot.locale];
  const de = snapshot.locale === "de";
  const doc = new PDFDocument({
    size: "A4",
    margins: { top: 108, bottom: 69, left: margin, right: margin },
    bufferPages: true,
    lang: snapshot.locale,
    info: { Title: withdrawal ? snapshot.title : language.title, Author: "SimbaCasa" },
  });
  const chunks: Buffer[] = [];
  const buffer = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  registerMembershipPdfFonts(doc);
  const width = doc.page.width - 2 * margin;
  const right = margin + width;

  function font(name: Font, size: number, colour = ink) {
    doc.font(name).fontSize(size).fillColor(colour);
  }

  function text(value: string, x: number, y: number, maxWidth: number, options?: TextOptions) {
    doc.text(value, x, y, { width: maxWidth, ...options });
  }

  function line(x: number, y: number, toX: number, toY = y, colour = rule) {
    doc.lineWidth(0.55).strokeColor(colour).moveTo(x, y).lineTo(toX, toY).stroke();
  }

  function title(value: string) {
    font("display", 25, petrol);
    text(value, margin, doc.y, width);
    doc.moveDown(0.42);
  }

  function ensureSpace(height: number) {
    if (doc.y + height > doc.page.height - doc.page.margins.bottom) doc.addPage();
  }

  function panel(top: number, height: number, label: string) {
    doc.rect(margin, top, width, height).fillAndStroke(cream, petrol);
    doc.rect(margin, top, width, 25).fillAndStroke(mint, petrol);
    font("pixel", 15, petrol);
    text(label, margin + 13, top + 5, width - 26);
  }

  if (snapshot.title) title(snapshot.title);
  if (snapshot.summary) {
    const { reference, version, contribution, start, renewal } = snapshot.summary;
    const top = doc.y;
    const columns = [width * .40, width * .30, width * .30];
    const labelWidth = 111;
    const valueWidth = width - labelWidth - 26;
    font("body", 9);
    const refHeight = Math.max(15, doc.heightOfString(reference.value, { width: valueWidth }) + 5);
    const versionHeight = Math.max(15, doc.heightOfString(version.value, { width: valueWidth }) + 5);
    const factsTop = top + 89;
    const height = 89 + refHeight + versionHeight + 8;
    panel(top, height, language.panel);
    line(margin, top + 81, right);
    line(margin + columns[0], top + 25, margin + columns[0], top + 81);
    const monthly = /^(Monthly|Monats)/.test(contribution.label);
    for (const [index, row] of [contribution, start, renewal].entries()) {
      const x = margin + 13 + columns.slice(0, index).reduce((sum, size) => sum + size, 0);
      font("pixel", 12, muted);
      text(row.label, x, top + 33, columns[index] - 25);
      const valueY = Math.max(top + 50, doc.y + 2);
      if (index === 0) {
        font("display", 22, petrol);
        const amountWidth = doc.widthOfString(row.value);
        text(row.value, x, valueY - 5, columns[index] - 25);
        font("body", 9, muted);
        const period = monthly ? language.period.monthly : language.period.annual;
        const periodX = x + amountWidth + 8;
        text(period, periodX, valueY + 6, Math.max(38, columns[index] - amountWidth - 33));
      } else {
        font("body", 11.5);
        text(row.value, x, valueY, columns[index] - 25);
      }
    }
    for (const [row, y] of [[reference, factsTop], [version, factsTop + refHeight]] as const) {
      font("pixel", 12, muted);
      text(row.label, margin + 13, y, labelWidth);
      font("body", 9);
      text(row.value, margin + 13 + labelWidth, y + 1, valueWidth);
    }
    doc.y = top + height + 18;
  }

  for (const [index, section] of snapshot.sections.entries()) {
    if (index === 4 && snapshot.summary) {
      doc.addPage();
      title(language.managing);
    }
    ensureSpace(section.heading ? 49 : 19);
    if (section.heading) {
      font("display", 14.5, petrol);
      text(section.heading, margin, doc.y, width);
      doc.y += 3;
    }
    font("body", 10.5);
    text(section.body, margin, doc.y, width, { lineGap: 2.4 });
    doc.y += 10;
  }

  const paths = withdrawal ? ["/withdrawal-information"] : ["/profile/membership", "/membership/cancel", "/membership/withdraw"];
  const actions = withdrawal ? (de ? ["Widerrufsbelehrung", "Kontakt"] : ["Withdrawal information", "Contact"]) : language.actions;
  const host = new URL(site).origin;
  const destinations = [...paths.map(path => `${host}${path}?lang=${snapshot.locale}`), "hello@simbacasa.com"];
  const innerWidth = width - 26;
  font("body", 9.5, petrol);
  const linkHeights = destinations.map(url => doc.heightOfString(url, { width: innerWidth }) + 20);
  const linksHeight = 32 + linkHeights.reduce((sum, height) => sum + height, 0);
  ensureSpace(linksHeight);
  const linksTop = doc.y;
  panel(linksTop, linksHeight, language.links);
  let linkY = linksTop + 33;
  for (const [index, label] of actions.entries()) {
    const url = destinations[index];
    const link = index === paths.length ? `mailto:${url}` : url;
    font("pixel", 12.5, petrol);
    text(label, margin + 13, linkY, innerWidth, { link });
    font("body", 9.5, petrol);
    text(url, margin + 13, linkY + 13, innerWidth, { link, underline: true });
    linkY += linkHeights[index];
  }

  const { count } = doc.bufferedPageRange();
  for (let index = 0; index < count; index++) {
    doc.switchToPage(index);
    doc.rect(0, 0, doc.page.width, 6).fill(mint);
    drawMembershipPdfBrand(doc, margin - 3, right - 2);
    line(margin, 91, right);
    const footer = doc.page.height - 55;
    line(margin, footer, right);
    font("pixel", 11, petrol);
    const footerLabel = withdrawal ? (de ? "SIMBACASA · WIDERRUF" : "SIMBACASA · WITHDRAWAL") : language.footer;
    doc.text(footerLabel, margin, footer + 8, { lineBreak: false });
    const pageNumber = `${index + 1} / ${count}`;
    doc.text(pageNumber, right - doc.widthOfString(pageNumber), footer + 8, { lineBreak: false });
    font("italic", 8.5, muted);
    doc.text(language.tagline, margin, footer + 23, { lineBreak: false });
  }
  doc.end();
  return buffer;
}
