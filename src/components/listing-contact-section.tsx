import Link from "next/link";
import type { ReactNode } from "react";
import { ProfileSticker } from "@/components/profile-sticker";
import type { StickerPreferences } from "@/lib/profile-sticker";
import styles from "./listing-spread.module.css";
import { contactCopy } from "@/lib/contact-copy";

export function ListingContactSection({ member, locale, experienceCount = 0, contact, children, className = "" }: {
  member: { id: string; name: string | null; image: string | null; profileSticker?: StickerPreferences | null; idChecked: boolean } | null;
  locale: "en" | "de";
  experienceCount?: number;
  contact?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const copy = contactCopy[locale];
  const firstName = member?.name?.trim().split(/\s+/)[0];
  const profileLabel = firstName ? (locale === "de" ? `${firstName} kennenlernen ›` : `Meet ${firstName} ›`) : (locale === "de" ? "Profil ansehen ›" : "View profile ›");
  const href = member && `/members/${encodeURIComponent(member.id)}${locale === "de" ? "?lang=de" : ""}`;

  return (
    <aside aria-label={locale === "de" ? "Kontakt zum Angebot" : "Listing contact"} className={`listing-contact-sidebar min-w-0 ${className}`}>
      {(member || children || contact) && (
        <div className={`${styles.member} grid justify-items-center gap-4 text-center`}>
          {member && href && (
            <div className="w-full min-w-0 [overflow-wrap:anywhere]">
              <Link href={href} aria-label={profileLabel} data-artwork-link className={`${styles.offerIdentity} min-h-11 max-w-full gap-3 text-petrol`}>
                <span className={`${styles.portrait} ${styles.offerPortrait} block shrink-0`}>
                  <ProfileSticker size="medium" name={member.name?.trim() || copy.anonymous} image={member.image} preferences={member.profileSticker} />
                </span>
                <span data-interaction-label className="font-retro text-lg">{profileLabel}</span>
              </Link>
              {experienceCount > 0 && (
                <div><Link href={`${href}#home-sharing-experiences`} className="v6-link inline-flex min-h-7 items-center py-1 text-sm">
                  {locale === "de" ? `${experienceCount} Wohnerfahrungen` : `${experienceCount} home-sharing ${experienceCount === 1 ? "experience" : "experiences"}`}
                </Link></div>
              )}
            </div>
          )}
          {children}
          {contact}
        </div>
      )}
    </aside>
  );
}
