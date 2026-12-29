import { expect, it } from "vitest";
import { moderationCopy } from "../moderation-news";
import { searchAlertTelegram } from "../search-alert-message";
import { claimNewsCopy, outcomeCopy } from "../stay-claim-news";
import { reviewNewsCopy, stayNewsCopy } from "../stay-news";
import { communityMessageKinds, telegramCommunityCopy } from "../telegram-community-copy";
import { membershipNoticeCopy, type MembershipNotice } from "../telegram-membership-copy";

/** Every Telegram message carries an icon that fits it, except bad news from our team (Boris, 29 Dec 2026). */
const icon = /\p{Extended_Pictographic}/u;
const bare = (copies: { heading: string; body: string }[]) => copies.filter(copy => !icon.test(copy.heading + copy.body)).map(copy => copy.heading);
const claim = { id: "c", guest: "Kim", host: "Cleo", title: "Home", periods: [{ startDay: 1, endDay: 5 }], arrangement: "a" };
const post = { id: "o", title: "Home", city: "Berlin", startDay: 1, endDay: 5 };

it.each([false, true])("puts an icon in every joining and membership message", de => {
  expect(bare(communityMessageKinds.filter(kind => kind !== "rejected").map(kind => telegramCommunityCopy(kind, de)))).toEqual([]);
  const kinds = { paid: 1, cancelled: 1, failed: 1, ending: 1, ended: 1, graceReminder: 1, hidden: 1, reactivated: 1, restored: 1, recovered: 1,
    continued: 1, founding: 1, transition: 1, combinedOffer: 1, combinedSearch: 1, feedback: 1 } satisfies Record<MembershipNotice, 1>;
  expect(bare((Object.keys(kinds) as MembershipNotice[]).map(kind => membershipNoticeCopy(kind, de)))).toEqual([]);
});

it("puts an icon in every message about stays, reviews and posts", () => {
  const stay = { by: "Kim", title: "Home", periods: [], arrangement: "a" };
  const review = { arrangement: "a", by: "Kim", lastDay: 9 };
  expect(bare([
    ...(["recorded", "cancelled", "changed", "denied"] as const).map(kind => stayNewsCopy({ ...stay, kind, toHost: true })),
    ...[true, false].flatMap(yes => [
      reviewNewsCopy({ ...review, kind: "invite", toHost: yes }), reviewNewsCopy({ ...review, kind: "reminder", toHost: yes }),
      reviewNewsCopy({ ...review, kind: "out", both: yes }),
      moderationCopy({ kind: "postRestored", post: "offer", id: 1, online: yes }),
    ]),
    reviewNewsCopy({ ...review, kind: "written" }),
    moderationCopy({ kind: "accountRestored", posts: 0 }),
    ...Object.values(claimNewsCopy).map(copy => copy(claim)),
    outcomeCopy({ ...post, kind: "offer" }), outcomeCopy({ ...post, kind: "search" }),
  ])).toEqual([]);
  const home = { title: "Home", city: "Berlin", location: "Mitte", type: "Entire home", dates: "1 Jan", price: null, qualification: null, deposit: null, url: "https://x.test", requestId: 1 };
  expect(searchAlertTelegram({ stopUrl: "https://x.test", frequency: "instant", firstName: null, listings: [home] })?.text).toContain("<b>A new home in Berlin. 🏠</b>");
});
