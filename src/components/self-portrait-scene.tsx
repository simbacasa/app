"use client";

import { drawSelfPortraitScene, SELF_PORTRAIT_SCENE_DURATION, SELF_PORTRAIT_SCENE_HEIGHT, SELF_PORTRAIT_SCENE_MIN_WIDTH } from "@/lib/self-portrait-scene";
import { PixelScene } from "./pixel-scene";

/** On top of "About you" in the profile. */
export function SelfPortraitScene() {
  return <PixelScene draw={drawSelfPortraitScene} until={SELF_PORTRAIT_SCENE_DURATION}
    height={SELF_PORTRAIT_SCENE_HEIGHT} minWidth={SELF_PORTRAIT_SCENE_MIN_WIDTH} className="overflow-hidden" />;
}
