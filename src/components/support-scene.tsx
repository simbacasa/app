import { PixelScene } from "@/components/pixel-scene";
import { drawSupportScene, SUPPORT_SCENE_DURATION, SUPPORT_SCENE_HEIGHT, SUPPORT_SCENE_MIN_WIDTH } from "@/lib/support-scene";

/** Plays once and rests on the lit house. */
export function SupportScene({ className }: { className?: string }) {
  return <PixelScene draw={drawSupportScene} until={SUPPORT_SCENE_DURATION}
    height={SUPPORT_SCENE_HEIGHT} minWidth={SUPPORT_SCENE_MIN_WIDTH} className={className} />;
}
