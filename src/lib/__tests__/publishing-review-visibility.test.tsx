import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { PublicSharingOption } from "@/components/public-sharing-option";
import { ReviewPrivacy } from "@/components/publishing-review";

it("keeps the unchecked public-sharing setting before the Home Offer guide", () => {
  const html = renderToStaticMarkup(
    <ReviewPrivacy offer>
      <PublicSharingOption checked={false} onChange={() => {}} />
    </ReviewPrivacy>,
  );
  expect(html).toContain("members. We also share its main details in our Telegram group with a link, without your name, contact details or photos.");
  expect(html).toContain("Members with matching searches can receive notifications");
  expect(html).not.toContain('checked=""');
  expect(html).not.toContain("By default,");
  expect(html.indexOf("Allow sharing beyond the community")).toBeLessThan(html.indexOf("#trust-goes-both-ways"));
});

it("describes Search Alerts from the seeker's perspective and retains the viewing guide", () => {
  const html = renderToStaticMarkup(<ReviewPrivacy />);
  expect(html).toContain("If you turn on Search Alerts, you can receive notifications about matching homes");
  expect(html).toContain('#safe-home-viewing"');
  expect(html).toContain(">Home Sharing Guide</a>");
});
