import content from "@/app/safe-home-sharing/content.json";
import { renderHomeSharingChecklist } from "@/lib/home-sharing-checklist-pdf";
import { membershipContractOrigin } from "@/lib/membership-contract-pdf";

/** Public, like the guide itself. `done` lists the ticked items, so a download keeps them. */
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const role = query.get("role") === "guest" ? "guest" : "host";
  const language = query.get("language") === "de" ? "de" : "en";
  const ticked = (query.get("done") ?? "").split(",");
  const done = content[language].checklists[role].map((_, index) => index).filter(index => ticked.includes(String(index)));
  const pdf = await renderHomeSharingChecklist(language, role, done, membershipContractOrigin());
  return new Response(new Uint8Array(pdf), { headers: {
    "Content-Type": "application/pdf",
    "Content-Disposition": `attachment; filename="SimbaCasa-${role}-checklist-${language}.pdf"`,
    "Cache-Control": "public, max-age=0, s-maxage=86400",
  } });
}
