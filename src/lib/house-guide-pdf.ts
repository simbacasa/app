import { join } from "node:path";
import PDFDocument from "pdfkit";
import { houseNoteKinds, noteTitle, type HouseNote } from "./house-notes";
import { documentMint as mint, documentPetrol as petrol, drawMembershipPdfBrand, registerMembershipPdfFonts } from "./membership-pdf-brand";

const margin = 47;
const gap = 18;
const pad = 14;
const papers = { plain: "#fffdf6", butter: "#fff1dc", blue: "#e0ecf1", peach: "#f9dfd0" };
const magnets = ["#e58b6b", "#fda52f", petrol];

/** Our fonts have no emoji, and an empty box is worse than none. */
const printable = (text: string) => text.replace(/ ?[\p{Extended_Pictographic}\p{Regional_Indicator}\u{1F3FB}-\u{1F3FF}\uFE0F\u200D\u20E3]+/gu, "").trim();

/** One A4 page for the real fridge, or more when there is a lot to say. */
export function renderHouseGuide(written: HouseNote[], hostName: string, homePlace: string) {
  const notes = written.map(note => ({ ...note, title: printable(noteTitle(note)), text: printable(note.text) }));
  const [host, place] = [printable(hostName), printable(homePlace)];
  const doc = new PDFDocument({ size: "A4", margin: 0, lang: "en", info: { Title: `House guide: ${host}’s home`, Author: "SimbaCasa" } });
  const chunks: Buffer[] = [];
  const buffer = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  registerMembershipPdfFonts(doc);
  // Members write these words themselves, so names like Ayşe or Łukasz need more letters than our own documents.
  doc.registerFont("title", join(process.cwd(), "src/lib/membership-pdf-assets/fraunces-wide.ttf"));
  doc.registerFont("note", join(process.cwd(), "src/lib/membership-pdf-assets/inter-wide.ttf"));
  const width = doc.page.width - 2 * margin;
  const right = margin + width;
  const column = (width - gap) / 2;
  const floor = doc.page.height - 70;
  const font = (name: string, size: number, colour: string) => doc.font(name).fontSize(size).fillColor(colour);
  function dress() {
    doc.rect(0, 0, doc.page.width, 6).fill(mint);
    drawMembershipPdfBrand(doc, margin - 3, right - 2);
    font("italic", 8.5, "#435d56").text("Born in Berlin. At home in the world.", margin, doc.page.height - 40, { lineBreak: false });
  }
  dress();
  font("title", 32, petrol).text("Make yourself at home.", margin, 108, { width });
  font("note", 11, "#435d56").text(`House guide for ${host}’s home in ${place}`, margin, doc.y + 3, { width });

  const paper = (x: number, y: number, w: number, h: number, colour: string, index: number) => {
    doc.lineWidth(0.8).rect(x, y, w, h).fillAndStroke(colour, petrol);
    doc.lineWidth(0.8).circle(x + w / 2, y, 5.5).fillAndStroke(magnets[index % magnets.length], petrol);
  };
  const columns = [doc.y + 26, doc.y + 26];
  const heading = (note: HouseNote) => font("title", 14.5, petrol).heightOfString(noteTitle(note), { width: column - 2 * pad - 24 });
  for (const [index, note] of notes.entries()) {
    const titleHeight = heading(note);
    const height = pad + 4 + titleHeight + 5 + font("note", 10.5, petrol).heightOfString(note.text, { width: column - 2 * pad, lineGap: 2 }) + pad;
    let side = columns[0] <= columns[1] ? 0 : 1;
    if (columns[side] + height > floor) {
      doc.addPage(); dress();
      columns.fill(112); side = 0;
    }
    const x = margin + side * (column + gap);
    const y = columns[side];
    const { icon, paper: colour } = houseNoteKinds[note.kind];
    paper(x, y, column, height, papers[colour], index);
    doc.image(join(process.cwd(), `public/icons/listing-information/${icon}.png`), x + pad, y + pad + 3, { fit: [17, 17] });
    font("title", 14.5, petrol).text(noteTitle(note), x + pad + 24, y + pad + 2, { width: column - 2 * pad - 24 });
    font("note", 10.5, "#203633").text(note.text, x + pad, y + pad + 4 + titleHeight + 5, { width: column - 2 * pad, lineGap: 2 });
    columns[side] = y + height + gap + 4;
  }
  // Room for a few handwritten words, where the page has it.
  const rest = Math.max(...columns);
  if (floor - rest > 90) {
    paper(margin, rest, width, Math.min(150, floor - rest), papers.plain, notes.length);
    font("title", 14.5, petrol).text(`Leave a note for ${host}`, margin + pad, rest + pad + 2, { width: width - 2 * pad });
  }
  doc.end();
  return buffer;
}

export async function houseGuidePdfResponse(notes: HouseNote[], host: string, place: string) {
  return new Response(new Uint8Array(await renderHouseGuide(notes, host, place)), { headers: {
    "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="SimbaCasa-House-Guide.pdf"`, "Cache-Control": "private, no-store",
  } });
}
