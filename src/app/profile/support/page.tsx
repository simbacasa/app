import { supportPreviewEnabled } from "@/lib/support-preview";
import { notFound, redirect } from "next/navigation";
import { SupportSimbaCasa } from "@/components/support-simbacasa";
import { currentUser } from "@/lib/session";

export const metadata = { title: "Support SimbaCasa", robots: { index: false } };

export default async function SupportPage({ searchParams }: {
  searchParams: Promise<{ lang?: string }>;
}) {
  if (!supportPreviewEnabled()) notFound();
  const [user, { lang }] = await Promise.all([currentUser(), searchParams]);
  const de = lang === "de";
  const profileHref = de ? "/profile?lang=de" : "/profile";
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(de ? "/profile/support?lang=de" : "/profile/support")}`);
  if (user.isBanned) redirect(profileHref);
  return <SupportSimbaCasa de={de} profileHref={profileHref} />;
}
