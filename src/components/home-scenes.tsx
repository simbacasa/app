"use client";

import { drawThanksScene, drawWelcomeScene, HOME_SCENE_HEIGHT, HOME_SCENE_MIN_WIDTH, THANKS_SCENE_DURATION, WELCOME_SCENE_DURATION } from "@/lib/home-scenes";
import { PixelScene } from "./pixel-scene";

const size = { height: HOME_SCENE_HEIGHT, minWidth: HOME_SCENE_MIN_WIDTH };

/** Greets visitors where they need to sign in. */
export function WelcomeScene() {
  return <PixelScene {...size} draw={drawWelcomeScene} until={WELCOME_SCENE_DURATION}
    className="-mt-2 mb-3 overflow-hidden [@media(max-height:600px)]:hidden" />;
}

/** After a happy review. */
export function ThanksScene() {
  return <PixelScene {...size} draw={drawThanksScene} until={THANKS_SCENE_DURATION}
    className="overflow-hidden [@media(max-height:600px)]:hidden" />;
}
