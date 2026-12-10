import Link from "next/link";
import type { ReactNode } from "react";
import { Avatar } from "@/components/avatar";
import { contactCopy } from "@/lib/contact-copy";

export function MemberContactRow({ kind, member, locale, extra, children }: {
  kind: "offer" | "search";
  member?: { id: string; name: string | null; image: string | null } | null;
  locale: keyof typeof contactCopy;
  extra?: ReactNode;
  children?: ReactNode;
}) {
  const copy = contactCopy[locale];
  const label = kind === "offer" ? copy.sharedBy : copy.postedBy;
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 border-y border-line py-1.5">
      <div className="flex min-w-0 flex-[1_1_7rem] items-center gap-2">
        {member ? (
          <Link href={`/members/${member.id}`} className="group inline-flex min-h-11 min-w-0 items-center gap-1.5">
            <Avatar name={member.name} image={member.image} size={52} />
            <span className="min-w-0 text-left [overflow-wrap:anywhere]">
              <span className="block text-xs leading-tight text-ink-muted">{label}</span>
              <span className="display block text-xl font-medium leading-tight text-ink underline-offset-2 group-hover:underline">
                {member.name?.trim() || copy.anonymous}
              </span>
            </span>
          </Link>
        ) : (
          <p className="min-w-0 text-sm text-ink-muted">{label} {copy.anonymous}</p>
        )}
        {extra}
      </div>
      {children && <div className="ml-auto min-w-0 max-w-[55%] lg:hidden">{children}</div>}
    </div>
  );
}
