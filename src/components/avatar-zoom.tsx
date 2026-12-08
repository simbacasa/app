"use client";

import { useState } from "react";
import { Avatar } from "./avatar";
import { RetroDialog } from "./v6/retro-dialog";

/**
 * A profile photo that opens full size when clicked. Without a photo it's
 * just the initial, with nothing to open.
 */
export function AvatarZoom({
  name, image, size = 40,
}: {
  name: string | null; image: string | null; size?: number;
}) {
  const [open, setOpen] = useState(false);

  if (!image) return <Avatar name={name} image={null} size={size} />;

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
              className="rounded-full shrink-0 cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-2"
              aria-label={`See ${name ?? "this member"}'s photo`}>
        <Avatar name={name} image={image} size={size} />
      </button>
      {open && (
        <RetroDialog title={name || "Member photo"} onClose={() => setOpen(false)} bodyClassName="">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image} alt={name ?? ""} className="block w-full max-h-[75dvh] object-contain" />
        </RetroDialog>
      )}
    </>
  );
}
