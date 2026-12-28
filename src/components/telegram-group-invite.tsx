import { Suspense, type ComponentProps } from "react";
import { Notification } from "@/components/v6/notification";
import { TelegramIcon } from "@/components/v6/telegram-icon";
import { groupInviteLink } from "@/lib/telegram-community";

type Member = Parameters<typeof groupInviteLink>[0];

async function Invite({ user }: { user: Member }) {
  const link = await groupInviteLink(user);
  if (!link) return null;
  return <Notification tone="action" announce="off" title="Come and join our Telegram group.">
    <p>New homes and searches are posted there as they come in. Just send a request to join and we’ll let you in right away.</p>
    <a href={link} target="_blank" rel="noopener noreferrer" className="btn btn-primary mt-3 gap-2"><TelegramIcon />Join the Telegram group</a>
  </Notification>;
}

/** The way into our Telegram group, only for members who aren't in it. The page doesn't wait for Telegram's answer. */
export function TelegramGroupInvite(props: ComponentProps<typeof Invite>) {
  return <Suspense fallback={null}><Invite {...props} /></Suspense>;
}
