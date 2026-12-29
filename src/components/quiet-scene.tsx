"use client";

import { drawQuietScene, QUIET_SCENE_ASLEEP, QUIET_SCENE_HEIGHT, QUIET_SCENE_MIN_WIDTH, QUIET_SCENE_WAITING } from "@/lib/quiet-scene";
import { PixelScene } from "./pixel-scene";

/** On top of turning off search alerts. The lion falls asleep once they are off. */
export function QuietScene({ off }: { off: boolean }) {
  return <PixelScene draw={drawQuietScene} until={off ? QUIET_SCENE_ASLEEP : QUIET_SCENE_WAITING}
    height={QUIET_SCENE_HEIGHT} minWidth={QUIET_SCENE_MIN_WIDTH} className="mb-5 overflow-hidden" />;
}
