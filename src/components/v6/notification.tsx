import type { PostCategory } from "@/lib/post-category-colours";
import Image from "next/image";
import type { ReactNode } from "react";

type Tone = "info" | "success" | "action" | "error";
type Icon = "transmission" | "profile" | "post";

export function Notification({
  tone = "info", icon, title, children, action, className = "", announce, postKind,
}: {
  tone?: Tone;
  postKind?: PostCategory;
  icon?: Icon;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
  announce?: "polite" | "assertive" | "off";
}) {
  const priority = announce ?? (tone === "error" ? "assertive" : "polite");
  return (
    <div data-post-accent={postKind} className={`status-notice status-notice--${tone} ${className}`}>
      <NoticeIcon tone={tone} icon={icon} />
      <div className="status-notice__body" role={priority === "off" ? undefined : priority === "assertive" ? "alert" : "status"}>
        {title && <div className="status-notice__title">{title}</div>}
        {children}
      </div>
      {action && <div className="status-notice__action">{action}</div>}
    </div>
  );
}

function NoticeIcon({ tone, icon }: { tone: Tone; icon?: Icon }) {
  if (icon === "profile" || icon === "post" || (!icon && tone === "action")) {
    return <Image className="status-notice__icon" aria-hidden="true" alt="" unoptimized
      src={icon ? `/icons/navigation/${icon}.png` : "/icons/noticeboard-pushpin.png"} width={20} height={20} />;
  }
  return <svg className="status-notice__icon" aria-hidden="true" width="20" height="20" viewBox="0 0 16 16" shapeRendering="crispEdges">
    {icon === "transmission" ? <>
      <path fill="currentColor" d="M5 0h1v1h1v1h2V1h1V0h1v2h-1v1h5v11h-2v1h-2v-1H5v1H3v-1H1V3h5V2H5z" />
      <path fill="#f3e5b7" d="M3 5h2v7H3z" />
      <path fill="#e1af53" d="M5 5h2v7H5zM12 9h1v1h-1z" />
      <path fill="#83b9b8" d="M7 5h2v7H7z" />
      <path fill="#c9959e" d="M9 5h2v7H9z" />
      <path fill="#f3e5b7" d="M12 6h1v1h-1z" />
    </> : <>
      <path fill="currentColor" d="M4 1h8v1h2v2h1v8h-1v2h-2v1H4v-1H2v-2H1V4h1V2h2z" />
      <path fill={tone === "success" ? "#b1d1bc" : "#f4e3b4"} d="M4 3h8v1h1v8h-1v1H4v-1H3V4h1z" />
      <path fill="currentColor" d={tone === "success"
        ? "M10 5h2v2h-1v1h-1v1H9v1H8v1H6v-1H5V9H4V7h2v1h1v1h1V8h1V7h1z"
        : tone === "error" ? "M7 4h2v5H7zm0 6h2v2H7z" : "M7 4h2v2H7zm0 3h2v4h1v1H6v-1h1z"} />
    </>}
  </svg>;
}
