import { join } from "node:path";
import PDFDocument from "pdfkit";
import content from "@/app/safe-home-sharing/content.json";
import { homeSharingGuideName, homeSharingGuidePath } from "./home-sharing-guide";
import { documentMint as mint, documentPetrol as petrol, drawMembershipPdfBrand, registerMembershipPdfFonts } from "./membership-pdf-brand";

export type GuideLanguage = keyof typeof content;
export type ChecklistRole = "host" | "guest";

const ink = "#203633";
const muted = "#435d56";
const cream = "#f8f3e7";
const rule = "#c9bea6";
const margin = 47;
const boxSize = 15;
const tagline = { en: "Born in Berlin. At home in the world.", de: "In Berlin geboren. Überall zu Hause." };

type Page = { title: string; heading: string; intro: string; art: ChecklistRole; panelTop: number };

/** One A4 page of the Home Sharing Guide, in the style of our invoices and contracts. */
function guidePage(language: GuideLanguage, site: string, { title, heading, intro, art, panelTop }: Page) {
  const doc = new PDFDocument({ size: "A4", margin: 0, lang: language, info: { Title: title, Author: "SimbaCasa" } });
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
  const band = (y: number, label: string) => {
    doc.lineWidth(0.55).rect(margin, y, width, 25).fillAndStroke(mint, petrol);
    font("pixel", 15, petrol).text(label, margin + 13, y + 5, { lineBreak: false });
  };
  const outline = (top: number, bottom: number) =>
    doc.lineWidth(1).strokeColor(petrol).rect(margin, top, width, bottom - top).stroke();

  doc.rect(0, 0, doc.page.width, 6).fill(mint);
  drawMembershipPdfBrand(doc, margin - 3, right - 2);
  line(91);
  font("display", 30, petrol).text(heading, margin, 113, { width: 330 });
  font("body", 10.5, muted).text(intro, margin, doc.y + 3, { width: 330 });
  // The pictures have their ground 96 of 108 rows down. The first band, drawn next, covers the rest.
  const artHeight = 86;
  doc.image(join(process.cwd(), `public/safe-home-sharing/${art}.png`),
    right - artHeight * 2, panelTop - artHeight * 96 / 108, { height: artHeight });

  function finish() {
    const footer = doc.page.height - 55;
    const url = new URL(homeSharingGuidePath, site);
    line(footer);
    font("pixel", 11, petrol).text(`SIMBACASA · ${homeSharingGuideName[language].toUpperCase()}`, margin, footer + 8, { lineBreak: false });
    font("display", 8.5, muted).text(tagline[language], margin, footer + 23, { lineBreak: false });
    const address = `${url.host}${url.pathname}`;
    font("body", 8.5, petrol);
    doc.text(address, right - doc.widthOfString(address), footer + 9, { link: url.href, underline: true, lineBreak: false });
    doc.end();
    return buffer;
  }
  return { doc, width, right, font, line, band, outline, finish };
}

/** `done` lists the ticked items. */
export function renderHomeSharingChecklist(language: GuideLanguage, role: ChecklistRole, done: number[], site: string) {
  const guide = content[language];
  const panelTop = 187;
  const { doc, width, right, font, line, band, outline, finish } = guidePage(language, site, {
    title: `${guide.check}: ${guide[role]}`,
    heading: role === "host" ? guide.readyhost : guide.readyguest,
    intro: role === "host" ? guide.hostdesc : guide.guestdesc,
    art: role, panelTop,
  });
  band(panelTop, guide[role]);

  const textX = margin + 13 + boxSize + 14;
  const textWidth = right - 13 - textX;
  let y = panelTop + 25;
  for (const [index, item] of guide.checklists[role].entries()) {
    if (index > 0) line(y, margin + 13, right - 13);
    y += 8;
    const boxY = y + 2;
    doc.lineWidth(1.1).rect(margin + 13, boxY, boxSize, boxSize).fillAndStroke(done.includes(index) ? mint : cream, petrol);
    if (done.includes(index)) {
      doc.lineWidth(1.9).strokeColor(petrol)
        .moveTo(margin + 16.5, boxY + 7.8).lineTo(margin + 19.5, boxY + 11).lineTo(margin + 24.7, boxY + 4.3).stroke();
    }
    font("display", 14.5, petrol).text(item.title, textX, y, { width: textWidth });
    if ("points" in item) {
      doc.y += 2;
      for (const point of item.points) {
        const pointY = doc.y + 1.5;
        doc.rect(textX, pointY + 4.5, 3.5, 3.5).fill(petrol);
        font("body", 10).text(point, textX + 11, pointY, { width: textWidth - 11, lineGap: 1.2 });
      }
    } else font("body", 10).text(item.detail, textX, doc.y + 3, { width: textWidth, lineGap: 2.2 });
    y = doc.y + 7;
  }
  outline(panelTop, y);

  font("body", 9.5, petrol);
  const noticeHeight = doc.heightOfString(guide.notice, { width: width - 26 }) + 20;
  doc.rect(margin, y + 10, width, noticeHeight).fill(cream);
  font("body", 9.5, petrol).text(guide.notice, margin + 13, y + 20, { width: width - 26 });

  return finish();
}

// Which of the guide's record fields go in each group: rows of field numbers, with their number of writing lines.
const recordRows: { fields: number[]; lines: number }[][] = [
  [{ fields: [0], lines: 1 }, { fields: [1, 2], lines: 1 }],
  [{ fields: [3, 4], lines: 5 }, { fields: [5, 6], lines: 2 }, { fields: [7], lines: 2 }],
  [{ fields: [8, 9], lines: 4 }],
];

/** The blank handover record, to print and fill in by hand. */
export function renderHandoverRecord(language: GuideLanguage, site: string) {
  const guide = content[language];
  const panelTop = 187;
  const { doc, width, font, line, band, outline, finish } = guidePage(language, site, {
    title: guide.handover, heading: guide.handover, intro: guide.handintro, art: "guest", panelTop,
  });
  const lineHeight = 20;
  const gap = 14;
  let y = panelTop;
  for (const [group, rows] of recordRows.entries()) {
    const top = y;
    band(top, guide.handgroups[group]);
    y += 34;
    for (const { fields, lines } of rows) {
      const fieldWidth = (width - 26 - gap * (fields.length - 1)) / fields.length;
      const height = lines === 1 ? 26 : lines * lineHeight;
      for (const [column, field] of fields.entries()) {
        const x = margin + 13 + column * (fieldWidth + gap);
        font("body", 9.5, petrol).text(guide.fields[field], x, y, { width: fieldWidth, lineBreak: false });
        doc.lineWidth(0.7).rect(x, y + 15, fieldWidth, height).fillAndStroke(cream, petrol);
        for (let row = 1; row < lines; row++) line(y + 15 + row * lineHeight, x + 7, x + fieldWidth - 7);
      }
      y += height + 24;
    }
    outline(top, y);
    y += 11;
  }
  return finish();
}
