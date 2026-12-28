import { join } from "node:path";
import PDFDocument from "pdfkit";
import content from "@/app/safe-home-sharing/content.json";
import { homeSharingGuideName, homeSharingGuidePath } from "./home-sharing-guide";
import { documentMint as mint, documentPetrol as petrol, drawMembershipPdfBrand, registerMembershipPdfFonts } from "./membership-pdf-brand";

export type ChecklistLanguage = keyof typeof content;
export type ChecklistRole = "host" | "guest";

const ink = "#203633";
const muted = "#435d56";
const cream = "#f8f3e7";
const rule = "#c9bea6";
const margin = 47;
const boxSize = 15;
const tagline = { en: "Born in Berlin. At home in the world.", de: "In Berlin geboren. Überall zu Hause." };

/** The Home Sharing Guide checklist as one A4 page, in the style of our invoices and contracts. */
export function renderHomeSharingChecklist(language: ChecklistLanguage, role: ChecklistRole, done: number[], site: string) {
  const guide = content[language];
  const heading = role === "host" ? guide.readyhost : guide.readyguest;
  const doc = new PDFDocument({ size: "A4", margin: 0, lang: language,
    info: { Title: `${guide.check}: ${guide[role]}`, Author: "SimbaCasa" } });
  const chunks: Buffer[] = [];
  const buffer = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  registerMembershipPdfFonts(doc);
  const width = doc.page.width - 2 * margin;
  const right = margin + width;
  const font = (name: string, size: number, colour = ink) => doc.font(name).fontSize(size).fillColor(colour);
  const line = (y: number, from = margin, to = right) =>
    doc.lineWidth(0.55).strokeColor(rule).moveTo(from, y).lineTo(to, y).stroke();

  doc.rect(0, 0, doc.page.width, 6).fill(mint);
  drawMembershipPdfBrand(doc, margin - 3, right - 2);
  line(91);

  font("display", 30, petrol).text(heading, margin, 113, { width: 330 });
  font("body", 10.5, muted).text(role === "host" ? guide.hostdesc : guide.guestdesc, margin, doc.y + 3, { width: 330 });
  // Both pictures have their ground 96 of 108 rows down. The panel, drawn next, covers the rest.
  const panelTop = 187;
  const artHeight = 86;
  doc.image(join(process.cwd(), `public/safe-home-sharing/${role}.png`),
    right - artHeight * 2, panelTop - artHeight * 96 / 108, { height: artHeight });

  doc.rect(margin, panelTop, width, 25).fillAndStroke(mint, petrol);
  font("pixel", 15, petrol).text(guide[role], margin + 13, panelTop + 5, { lineBreak: false });

  const textX = margin + 13 + boxSize + 14;
  const textWidth = right - 13 - textX;
  let y = panelTop + 25;
  for (const [index, { title, detail }] of guide.checklists[role].entries()) {
    if (index > 0) line(y, margin + 13, right - 13);
    y += 13;
    const boxY = y + 2;
    doc.lineWidth(1.1).rect(margin + 13, boxY, boxSize, boxSize).fillAndStroke(done.includes(index) ? mint : cream, petrol);
    if (done.includes(index)) {
      doc.lineWidth(1.9).strokeColor(petrol)
        .moveTo(margin + 16.5, boxY + 7.8).lineTo(margin + 19.5, boxY + 11).lineTo(margin + 24.7, boxY + 4.3).stroke();
    }
    font("display", 14.5, petrol).text(title, textX, y, { width: textWidth });
    font("body", 10).text(detail, textX, doc.y + 3, { width: textWidth, lineGap: 2.2 });
    y = doc.y + 11;
  }
  doc.lineWidth(1).strokeColor(petrol).rect(margin, panelTop, width, y - panelTop).stroke();

  font("body", 9.5, petrol);
  const noticeHeight = doc.heightOfString(guide.notice, { width: width - 26 }) + 20;
  doc.rect(margin, y + 14, width, noticeHeight).fill(cream);
  font("body", 9.5, petrol).text(guide.notice, margin + 13, y + 24, { width: width - 26 });

  const footer = doc.page.height - 55;
  const url = new URL(homeSharingGuidePath, site);
  line(footer);
  font("pixel", 11, petrol).text(`SIMBACASA · ${homeSharingGuideName[language].toUpperCase()}`, margin, footer + 8, { lineBreak: false });
  font("italic", 8.5, muted).text(tagline[language], margin, footer + 23, { lineBreak: false });
  const address = `${url.host}${url.pathname}`;
  font("body", 8.5, petrol);
  doc.text(address, right - doc.widthOfString(address), footer + 9, { link: url.href, underline: true, lineBreak: false });
  doc.end();
  return buffer;
}
