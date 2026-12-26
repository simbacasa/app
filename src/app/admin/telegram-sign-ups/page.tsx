import { notFound } from "next/navigation";
import { HqTelegramSignUps } from "@/components/hq-telegram-sign-ups";
import { hqCanWrite, hqPageAdmin } from "@/lib/hq-session";
import { listTelegramSignUps, telegramSignUpsEnabled } from "@/lib/telegram-sign-ups";

export const dynamic = "force-dynamic";
export const metadata = { title: "Telegram sign-ups · SimbaCasa HQ", robots: { index: false, follow: false } };

export default async function HqTelegramSignUpsPage() {
  if (!telegramSignUpsEnabled()) notFound();
  const admin = await hqPageAdmin(true);
  const users = await listTelegramSignUps();
  return <main className="mx-auto max-w-5xl space-y-4 px-3 py-6 sm:px-5">
    <h1 className="v6-h1">Telegram sign-ups</h1>
    <p>Everyone who signed up on staging with their own Telegram account. Sample profiles are not listed. Delete someone and they can sign up again with the same Telegram account and email, as if they had never registered.</p>
    <HqTelegramSignUps canWrite={hqCanWrite(admin)} users={users.map(({ createdAt, ...user }) => ({
      ...user,
      joined: new Date(createdAt).toLocaleString("en-GB", { timeZone: "Europe/Berlin", dateStyle: "medium", timeStyle: "short" }),
    }))} />
  </main>;
}
