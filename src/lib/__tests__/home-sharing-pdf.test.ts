import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/safe-home-sharing/checklist/route";
import { GET as handover } from "@/app/api/safe-home-sharing/handover-record/route";

const download = (query: string) => GET(new Request(`http://localhost/api/safe-home-sharing/checklist?${query}`));
const pages = (pdf: string) => pdf.match(/\/Type \/Page\b/g)?.length;

describe("Home Sharing Guide checklist PDF", () => {
  it.each(["host", "guest"].flatMap(role => ["en", "de"].map(language => [role, language])))(
    "puts the %s checklist on one A4 page (%s)", async (role, language) => {
      const response = await download(`role=${role}&language=${language}`);
      expect(response.headers.get("content-type")).toBe("application/pdf");
      expect(response.headers.get("content-disposition")).toContain(`SimbaCasa-${role}-checklist-${language}.pdf`);
      const pdf = Buffer.from(await response.arrayBuffer()).toString("latin1");
      expect(pdf.startsWith("%PDF")).toBe(true);
      expect(pages(pdf)).toBe(1);
      expect(pdf).toContain("/safe-home-sharing)");
    });

  it("falls back to an empty host checklist for unknown values", async () => {
    const response = await download("role=nobody&language=xx&done=99,abc,-1");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-disposition")).toContain("SimbaCasa-host-checklist-en.pdf");
  });
});

describe("blank handover record PDF", () => {
  it.each(["en", "de"])("fits on one A4 page (%s)", async language => {
    const response = await handover(new Request(`http://localhost/api/safe-home-sharing/handover-record?language=${language}`));
    expect(response.headers.get("content-disposition")).toContain(`SimbaCasa-Handover-Record-${language.toUpperCase()}.pdf`);
    const pdf = Buffer.from(await response.arrayBuffer()).toString("latin1");
    expect(pdf.startsWith("%PDF")).toBe(true);
    expect(pages(pdf)).toBe(1);
  });
});
