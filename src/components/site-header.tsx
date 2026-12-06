import Link from "next/link";
import { currentUser, isMember } from "@/lib/session";
import { LionMark } from "@/components/brand/lion-mark";

const NAV = "px-2 sm:px-3 py-1.5 whitespace-nowrap rounded-sm text-background/80 hover:text-background hover:bg-white/10";

export async function SiteHeader() {
  const user = await currentUser().catch(() => null);

  return (
    // Petrol, the logo's own field, so the gold mark sits in it seamlessly.
    <header className="surface-petrol on-petrol">
      <div className="mx-auto max-w-6xl px-4 h-14 flex items-center justify-between gap-2">
        {/* On phones just the mark, so the links and "Post" still fit. */}
        <Link href="/" aria-label="SimbaCasa home" className="flex items-center gap-2.5 shrink-0">
          <LionMark size={30} className="text-gold" />
          <span className="hidden sm:inline display text-[1.3125rem] leading-none tracking-tight text-background">
            Simba<em>Casa</em>
          </span>
        </Link>

        <nav className="flex items-center sm:gap-1 text-sm">
          <Link href="/about" className={`hidden md:block ${NAV}`}>About</Link>
          {user ? (
            <>
              <Link href="/my-listings" className={NAV}>My posts</Link>
              {user.isAdmin && <Link href="/admin" className={NAV}>Admin</Link>}
              {/* Hidden on phones, where it would push "Post" off screen;
                  the profile page links to it there. */}
              {isMember(user) && (
                <Link href="/invite" className={`hidden md:block ${NAV}`}>Invite</Link>
              )}
              <Link href="/profile" className={NAV}>Profile</Link>
              <Link href="/post" className="btn btn-gold ml-1 shrink-0">Post</Link>
            </>
          ) : (
            <Link href="/sign-in" className="btn btn-gold ml-1">Sign in</Link>
          )}
        </nav>
      </div>

      {user && !isMember(user) && (
        <div className="bg-petrol-tint text-petrol-deep text-sm">
          <div className="mx-auto max-w-6xl px-4 py-2">
            {user.memberStatus === "rejected"
              ? "Your request to join wasn't approved."
              : user.joinRequestedAt
                ? "Your membership is waiting for an admin's approval. You can browse meanwhile."
                : <>You&apos;re not a member yet. <Link href="/join" className="link font-medium">Ask to join</Link></>}
          </div>
        </div>
      )}
    </header>
  );
}
