import { JumpLink } from "./jump-link";

export function DiscoverOurWorld({ de }: { de: boolean }) {
  return <JumpLink to="noticeglobe-heading" className="v6-link action-text inline-flex min-h-11 items-center gap-1">
    {de ? "Unsere Welt entdecken" : "Discover our world"} <span aria-hidden="true">↓</span>
  </JumpLink>;
}
