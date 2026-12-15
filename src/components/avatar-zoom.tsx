"use client";

import { lionPortraitSource } from "@/lib/lion-avatars";

import { useState } from "react";
import { lionAvatarId } from "@/lib/lion-avatars";
import { Avatar } from "./avatar";
import { RetroDialog } from "./v6/retro-dialog";

/**
 * A profile photo that opens full size when clicked. Without a photo it's
 * just the initial, with nothing to open.
 */
export function AvatarZoom({
  name, image, size = 40, locale = "en",
}: {
  name: string | null; image: string | null; size?: number | "profile"; locale?: "en" | "de";
}) {
  const [open, setOpen] = useState(false);

  const de = locale === "de";

  if (!image || lionAvatarId(image)) return <Avatar name={name} image={image} size={size} />;

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
              className={`shrink-0 cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-2 ${size === "profile" ? "block w-full" : ""}`}
              aria-label={de ? "Profilfoto vergrößern" : `See ${name ?? "this member"}'s photo`}>
        <Avatar name={name} image={image} size={size} />
      </button>
      {open && (
        <RetroDialog title={name || (de ? "Profilfoto" : "Member photo")} closeLabel={de ? "Foto schließen" : "Close photo"} onClose={() => setOpen(false)} bodyClassName="">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lionPortraitSource(image)} alt={name ?? ""} className="block w-full max-h-[75dvh] object-contain" />
        </RetroDialog>
      )}
    </>
  );
}
