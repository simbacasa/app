import Link from "next/link";
import { TelevisionInterruption } from "@/components/v6/television-interruption";

export const metadata = { title: "Page not found · SimbaCasa" };

export default function NotFound() {
  return (
    <TelevisionInterruption message="NO SIGNAL" code="ERROR 404" headline="Nothing on&nbsp;this channel."
      actions={<Link href="/" className="btn btn-primary">Take me home ›</Link>}>
      Looks like you&apos;ve taken a little detour. Let&apos;s get you back home.
    </TelevisionInterruption>
  );
}
