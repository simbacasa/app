import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ContactUs } from "@/components/contact-us";
import { HistoryBack } from "@/components/v6/history-back";
import { JOINING_CENTS } from "@/lib/community-activation-policy";
import { contribution } from "@/lib/membership-contract";
import { ANNUAL_CONTRIBUTION_EUROS } from "@/lib/membership-contribution";
import type { NoticeGlobeApplicationAction } from "@/lib/noticeglobe-application";

/** Everything the page says about the joining amount. A new rule for it changes only these lines. */
const joining = {
  amount: contribution(JOINING_CENTS, "en"),
  suffix: "once, if you like",
  detail: `${contribution(JOINING_CENTS, "en")} is our suggestion. You can give more, less or nothing at all. It helps cover our running costs, including member verification.`,
  question: ["Do I have to pay to join?", `No. When your application is approved, you choose what you'd like to give. We suggest ${contribution(JOINING_CENTS, "en")} once, but you can join without contributing.`],
};

const steps = [
  ["Get invited.", "Someone in the community sends you an invitation."],
  ["Say hello.", "Tell us a little about yourself and confirm your identity. We read every application personally."],
  ["Come on in.", "Once you're approved, choose what you'd like to give and you're a member."],
];

const heading = "v6-h2 text-[1.375rem] text-petrol sm:text-2xl";
const price = "display monetary-amount text-4xl leading-none text-petrol";

/** /membership for everyone who hasn't finished joining: joining comes first, the yearly membership second. */
export function MembershipIntroduction({ signedIn, needsInvitation, action, freePosting, taxNote, details }: {
  signedIn: boolean;
  needsInvitation: boolean;
  action: NoticeGlobeApplicationAction | null;
  freePosting: string | null;
  taxNote: string;
  details: ReactNode;
}) {
  const approved = action?.href === "/join/activate";
  return <div className="mx-auto max-w-4xl px-5 pt-1 pb-8 sm:px-8 sm:pt-6" lang="en">
    <HistoryBack fallback="/">Back</HistoryBack>

    <header className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 sm:mt-6 sm:gap-x-8">
      <div className="min-w-0">
        <h1 className="v6-display text-balance text-petrol">How membership works</h1>
        <p className="mt-2 max-w-prose text-pretty leading-relaxed text-ink-muted">
          Join once and you&apos;re part of the community. The yearly membership is only for posting a home or a search.
        </p>
      </div>
      <Image src="/brand/membership/contribution-jar.webp" width={512} height={512} alt=""
        sizes="(max-width: 639px) 72px, 160px" className="h-auto w-[72px] sm:w-40" loading="eager" />
    </header>

    <section aria-labelledby="membership-joining"
      className="mt-5 border border-petrol bg-[color-mix(in_srgb,var(--pastel-seafoam,#a8cdc0)_58%,#f4eed8)] p-5 sm:mt-8 sm:p-7">
      <div className="grid gap-x-10 gap-y-5 md:grid-cols-2">
        <div>
          <h2 id="membership-joining" className="v6-h1 text-petrol">Join the community.</h2>
          <p className="mt-4 flex flex-wrap items-baseline gap-x-2 text-petrol">
            <span className="display monetary-amount text-5xl leading-none">{joining.amount}</span>
            <span className="font-retro text-xl">{joining.suffix}</span>
          </p>
          <p className="mt-3 max-w-prose leading-relaxed">{joining.detail}</p>
        </div>
        <div>
          <h3 className="font-retro text-xl text-petrol">As a member you can</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 leading-relaxed marker:text-petrol">
            <li>explore homes and home searches</li>
            <li>get in touch with other members</li>
            <li>invite your friends</li>
          </ul>
          <p className="mt-3 leading-relaxed">No yearly membership needed.</p>
        </div>
      </div>
      {action ? <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-petrol/30 pt-5">
        <p className="min-w-0 flex-1 basis-64 leading-relaxed">{approved ? "Your application is approved. Choose what you'd like to give and you're in." : action.message}</p>
        <Link href={action.href} prefetch={false} className="btn btn-primary !min-h-12">{approved ? "Choose your contribution" : action.label}</Link>
      </div> : needsInvitation && <p className="mt-5 border-t border-petrol/30 pt-5 leading-relaxed">
        <strong className="font-medium text-petrol">Know someone in the community?</strong> Ask them to invite you. If you already have an invitation, open its link to start.
      </p>}
    </section>

    <section aria-labelledby="membership-steps" className="mt-8">
      <h2 id="membership-steps" className={heading}>How you join.</h2>
      <ol className="mt-3 grid gap-x-8 gap-y-4 md:grid-cols-3">
        {steps.map(([title, text], index) => <li key={title} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-2">
          <span aria-hidden="true" className="display text-3xl leading-none text-petrol">{index + 1}</span>
          <div>
            <h3 className="font-retro text-xl leading-tight text-petrol">{title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-ink-soft">{text}</p>
          </div>
        </li>)}
      </ol>
    </section>

    <section aria-labelledby="membership-annual" className="mt-8 border border-petrol bg-paper p-5 sm:p-7">
      <div className="grid gap-x-10 gap-y-4 md:grid-cols-2">
        <div>
          <h2 id="membership-annual" className={heading}>Want to post? Add a Roaring Membership.</h2>
          <p className="mt-3 flex flex-wrap items-baseline gap-x-2 text-petrol">
            <span className="text-sm">from</span>
            <span className={price}>{contribution(ANNUAL_CONTRIBUTION_EUROS.happy * 100, "en")}</span>
            <span className="text-sm">/ year</span>
          </p>
          {freePosting && <p className="mt-3 font-medium text-petrol">{freePosting}</p>}
          {freePosting && <p className="mt-1 text-sm text-ink-soft">Search alerts are part of the Roaring Membership from day one.</p>}
        </div>
        <div className="space-y-2 text-sm leading-relaxed text-ink-soft">
          <p>Publish your own home offers and searches. It also includes search alerts: we email or message you on Telegram when a new home matches your search.</p>
          <p>Choose {contribution(ANNUAL_CONTRIBUTION_EUROS.happy * 100, "en")}, {contribution(ANNUAL_CONTRIBUTION_EUROS.mighty * 100, "en")} or more. The benefits are always the same.</p>
        </div>
      </div>
      <p className="mt-4 text-sm text-ink-muted">
        Annual membership renews automatically until you cancel. If you cancel, you keep publishing access through the paid period. {taxNote}
      </p>
      <div className="mt-1 flex flex-wrap gap-x-6">
        <Link className="v6-link inline-flex min-h-11 items-center text-sm" href="/legal?lang=en#terms-membership">Membership and payment terms</Link>
        {!signedIn && <Link className="v6-link inline-flex min-h-11 items-center text-sm" href={`/sign-in?${new URLSearchParams({ next: "/membership" })}`}>Already a member? Sign in</Link>}
      </div>
    </section>

    <div className="mt-8 space-y-8">
      <section aria-labelledby="membership-hardship">
        <h2 id="membership-hardship" className={heading}>Money shouldn&apos;t stand in the way.</h2>
        <p className="mt-2 max-w-prose text-sm leading-relaxed text-ink-soft">
          If you can&apos;t afford a Roaring Membership, get in touch with us. We&apos;ll see what we can do, together.
        </p>
        <ContactUs topic="account" context="membership" label="Get in touch" className="v6-link inline-flex min-h-11 items-center text-sm" />
      </section>
      {details}
    </div>
  </div>;
}

export const joiningQuestion = joining.question;
