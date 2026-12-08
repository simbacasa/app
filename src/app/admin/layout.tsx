import Link from "next/link";
import { LionSeal } from "@/components/v6/lion-seal";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="border-b border-petrol-deep bg-petrol text-background">
        <div className="mx-auto flex min-h-16 max-w-3xl items-center justify-between gap-4 px-4">
          <div className="flex items-center gap-2">
            <LionSeal size={32} />
            <span className="font-retro text-xl">SimbaCasa Admin</span>
          </div>
          <Link href="/" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">
            Back to site
          </Link>
        </div>
      </header>
      {children}
    </>
  );
}
