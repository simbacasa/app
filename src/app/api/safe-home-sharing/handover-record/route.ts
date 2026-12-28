import { renderHandoverRecord } from "@/lib/home-sharing-pdf";
import { membershipContractOrigin } from "@/lib/membership-contract-pdf";

/** Public, like the guide itself. */
export async function GET(request: Request) {
  const language = new URL(request.url).searchParams.get("language") === "de" ? "de" : "en";
  const pdf = await renderHandoverRecord(language, membershipContractOrigin());
  return new Response(new Uint8Array(pdf), { headers: {
    "Content-Type": "application/pdf",
    "Content-Disposition": `attachment; filename="SimbaCasa-Handover-Record-${language.toUpperCase()}.pdf"`,
    "Cache-Control": "public, max-age=0, s-maxage=86400",
  } });
}
