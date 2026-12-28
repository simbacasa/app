import { Suspense, type ComponentProps } from "react";
import { TelegramGroupBox } from "@/components/telegram-group-box";
import { groupInviteLink } from "@/lib/telegram-community";

type Member = Parameters<typeof groupInviteLink>[0];

async function Invite({ user }: { user: Member }) {
  const link = await groupInviteLink(user);
  return link && <TelegramGroupBox link={link} />;
}

/** The way into our Telegram group, only for members who aren't in it. The page doesn't wait for Telegram's answer. */
export function TelegramGroupInvite(props: ComponentProps<typeof Invite>) {
  return <Suspense fallback={null}><Invite {...props} /></Suspense>;
}
