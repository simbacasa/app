import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";

export default async function ProfileMembership({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") params.set(key, value);
  }
  const destination = params.size ? `/membership?${params}` : "/membership";
  // Our messages link here. The public membership page would invite a signed-out member to buy again.
  redirect(await currentUser() ? destination : `/sign-in?${new URLSearchParams({ next: destination })}`);
}
