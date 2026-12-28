import { ASKED_SCENE_HEIGHT, ASKED_SCENE_INVITED, ASKED_SCENE_MIN_WIDTH, ASKED_SCENE_WAITING, drawAskedScene } from "@/lib/asked-scene";
import { PixelScene } from "./pixel-scene";

/** On top of a request for an invitation. The invitation goes over once the member says yes. */
export function AskedScene({ invited }: { invited: boolean }) {
  return <PixelScene draw={drawAskedScene} until={invited ? ASKED_SCENE_INVITED : ASKED_SCENE_WAITING}
    height={ASKED_SCENE_HEIGHT} minWidth={ASKED_SCENE_MIN_WIDTH}
    className="overflow-hidden [@media(max-height:600px)]:hidden" />;
}
