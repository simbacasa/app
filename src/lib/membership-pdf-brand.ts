import { join } from "node:path";

const assets = join(process.cwd(), "src/lib/membership-pdf-assets");

export const documentPetrol = "#005253";
export const documentMint = "#a8cdc0";

export function registerMembershipPdfFonts(doc: PDFKit.PDFDocument) {
  doc.registerFont("display", join(assets, "fraunces.ttf"));
  doc.registerFont("italic", join(assets, "fraunces-italic.ttf"));
  doc.registerFont("body", join(assets, "inter.ttf"));
  doc.registerFont("pixel", join(assets, "vt323.ttf"));
}

export function drawMembershipPdfBrand(doc: PDFKit.PDFDocument, left: number, right: number) {
  doc.image(join(assets, "wordmark.png"), left, 25, { width: 156 });
  doc.save().circle(right - 19, 54, 19).clip();
  doc.image(join(process.cwd(), "public/brand-mark.png"), right - 38, 35, { fit: [38, 38] });
  doc.restore();
}
