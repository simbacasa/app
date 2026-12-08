import Link from "next/link";
import { LionSeal } from "@/components/v6/lion-seal";
import { currentUser } from "@/lib/session";
import { openFeedbackFlagCount } from "@/lib/stay-feedback";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  const flags = user?.isAdmin ? await openFeedbackFlagCount() : 0;
  return (
    <>
      <header className="border-b border-petrol-deep bg-petrol text-background">
        <div className="mx-auto flex min-h-16 max-w-3xl items-center justify-between gap-4 px-4">
          <div className="flex items-center gap-2">
            <LionSeal size={32} />
            <span className="font-retro text-xl">SimbaCasa Admin</span>
          </div>
          {flags > 0 && (
            <Link href="/admin#stay-feedback" className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4">
              {flags} open {flags === 1 ? "flag" : "flags"}
            </Link>
          )}
          <Link href="/" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">
            Back to site
          </Link>
        </div>
      </header>
      {children}
    </>
  );
}
