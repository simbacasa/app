import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ContactUs } from "@/components/contact-us";
import { InvitedNextStep } from "@/components/kept-invitation";
import { TwoWaysIn } from "@/components/story-door";
import { HistoryBack } from "@/components/v6/history-back";
import { JOINING_CENTS } from "@/lib/community-activation-policy";
import { contribution } from "@/lib/membership-contract";
import { joiningAmountNote } from "@/lib/membership-copy";
import { ANNUAL_CONTRIBUTION_EUROS } from "@/lib/membership-contribution";
import type { NoticeGlobeApplicationAction } from "@/lib/noticeglobe-application";

const euros = (amount: number) => contribution(amount * 100, "en");

/** Everything the page says about the joining amount. A new rule for it changes only these lines. */
const joining = {
  amount: contribution(JOINING_CENTS, "en"),
  suffix: "once, sliding scale",
  detail: "Give more, less or nothing at all. It helps cover our running costs, including member verification.",
  note: joiningAmountNote.en,
  question: ["Do I have to pay to join?", `No. When your application is approved, you choose what you'd like to give. We suggest ${contribution(JOINING_CENTS, "en")} once, but you can join without contributing.`],
};

const steps = [
  ["Get invited.", "A member sends you an invitation. Already in our Telegram group? You can apply right away."],
  ["Say hello.", "Tell us a little about yourself and confirm your identity. We read every application with care."],
  ["Come on in.", "Once you're approved, choose what you'd like to give and you're a member."],
];

const heading = "v6-h2 text-[1.375rem] text-petrol sm:text-2xl";
const seafoam = "bg-[color-mix(in_srgb,var(--pastel-seafoam,#a8cdc0)_58%,#f4eed8)]";

/** Both offers share one layout: the title alone on top, price and benefits side by side, then one next step. */
function Offer({ id, title, className, from, amount, suffix, detail, note, benefitsTitle, benefits, children }: {
  id: string; title: string; className: string; from?: boolean; amount: string; suffix: string; detail: string; note?: string;
  benefitsTitle: string; benefits: string[]; children?: ReactNode;
}) {
  return <section aria-labelledby={id} className={`mt-8 border border-petrol p-5 sm:p-7 ${className}`}>
    <h2 id={id} className="v6-h1 text-balance text-petrol">{title}</h2>
    <div className="mt-5 grid gap-x-10 gap-y-5 md:grid-cols-2">
      <div>
        <p className="flex flex-wrap items-baseline gap-x-2 font-retro text-xl text-petrol">
          {from && <span>from</span>}
          <span className="display monetary-amount text-5xl leading-none">{amount}</span>
          <span>{suffix}</span>
        </p>
        <p className="mt-3 max-w-prose leading-relaxed">{detail}</p>
        {note && <p className="mt-3 max-w-prose text-sm leading-relaxed">{note}</p>}
      </div>
      <div>
        <h3 className="font-retro text-xl text-petrol">{benefitsTitle}</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5 leading-relaxed marker:text-petrol">
          {benefits.map(benefit => <li key={benefit}>{benefit}</li>)}
        </ul>
      </div>
    </div>
    {children && <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-petrol/30 pt-5 leading-relaxed">{children}</div>}
  </section>;
}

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

    <section aria-labelledby="membership-steps" className="mt-8">
      <h2 id="membership-steps" className={heading}>Your way in.</h2>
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

    <Offer id="membership-joining" title="Join the&nbsp;community." className={seafoam}
      amount={joining.amount} suffix={joining.suffix} detail={joining.detail} note={joining.note}
      benefitsTitle="As a member you can" benefits={["explore homes and home searches", "get in touch with other members", "invite your friends"]}>
      {action ? <>
        <p className="min-w-0 flex-1 basis-64">{approved ? "Your application is approved. Choose what you'd like to give and you're in." : action.message}</p>
        <Link href={action.href} prefetch={false} className="btn btn-primary !min-h-12">{approved ? "Choose your contribution" : action.label}</Link>
      </> : needsInvitation && <InvitedNextStep>
        <div className="min-w-0 flex-1 basis-64 [--color-ink-muted:var(--color-ink-soft)]"><TwoWaysIn /></div>
        {!signedIn && <Link href="/sign-in" prefetch={false} className="btn btn-primary !min-h-12">Sign in with Telegram</Link>}
      </InvitedNextStep>}
    </Offer>

    <Offer id="membership-annual" title="Post a home or a search." className="bg-paper"
      from amount={euros(ANNUAL_CONTRIBUTION_EUROS.happy)} suffix="a year"
      detail={`Choose ${euros(ANNUAL_CONTRIBUTION_EUROS.happy)}, ${euros(ANNUAL_CONTRIBUTION_EUROS.mighty)} or more. The benefits are always the same.`}
      benefitsTitle="With a Roaring Membership you can" benefits={["publish your home offers", "publish your home searches", "get search alerts by email or Telegram"]}>
      {freePosting && <p>
        <strong className="font-medium text-petrol">{freePosting}</strong> You can already become a yearly member if you&apos;d like to support us. Search alerts are part of it from day one.
      </p>}
    </Offer>
    <p className="mt-3 text-sm leading-relaxed text-ink-muted">
      Annual membership renews automatically until you cancel. If you cancel, you keep publishing access through the paid period. {taxNote}
    </p>
    <div className="flex flex-wrap gap-x-6">
      <Link className="v6-link inline-flex min-h-11 items-center text-sm" href="/legal?lang=en#terms-membership">Membership and payment terms</Link>
      {!signedIn && <Link className="v6-link action-text inline-flex min-h-11 items-center text-sm" href={`/sign-in?${new URLSearchParams({ next: "/membership" })}`}>Already a member? Sign in</Link>}
    </div>

    <div className="mt-8 space-y-8">
      <section aria-labelledby="membership-hardship">
        <h2 id="membership-hardship" className={heading}>Money shouldn&apos;t stand in the way.</h2>
        <p className="mt-2 max-w-prose text-sm leading-relaxed text-ink-soft">
          If you can&apos;t afford a Roaring Membership, get in touch with us. We&apos;ll see what we can do, together.
        </p>
        <ContactUs topic="account" context="membership" label="Get in touch" className="v6-link action-text inline-flex min-h-11 items-center text-sm" />
      </section>
      {details}
    </div>
  </div>;
}

export const joiningQuestion = joining.question;
