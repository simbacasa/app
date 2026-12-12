import { MemberProfile } from "@/components/member-profile/view";

export const dynamic = "force-dynamic";
export const metadata = { title: "Member · SimbaCasa" };

export default async function MemberPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  const [{ id }, { lang }] = await Promise.all([params, searchParams]);
  return <MemberProfile id={id} lang={lang} />;
}
