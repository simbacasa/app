"use client";

import { drawHelloScene, HELLO_SCENE_HEIGHT, HELLO_SCENE_MIN_WIDTH, HELLO_SCENE_SENT, HELLO_SCENE_WAITING } from "@/lib/hello-scene";
import { PixelScene } from "./pixel-scene";

/** On top of asking a member for an invitation. The letter reaches the house once the request is sent. */
export function HelloScene({ sent }: { sent: boolean }) {
  // On low screens and while typing, the form matters more than the picture.
  return <PixelScene draw={drawHelloScene} until={sent ? HELLO_SCENE_SENT : HELLO_SCENE_WAITING}
    height={HELLO_SCENE_HEIGHT} minWidth={HELLO_SCENE_MIN_WIDTH}
    className="-mt-2 mb-2 overflow-hidden [@media(max-height:600px)]:hidden [dialog[data-typing]_&]:hidden" />;
}
