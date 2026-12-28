import { drawKeysScene, KEYS_SCENE_HANDED_OVER, KEYS_SCENE_HEIGHT, KEYS_SCENE_MIN_WIDTH, KEYS_SCENE_WAITING } from "@/lib/keys-scene";
import { PixelScene } from "./pixel-scene";

/** On top of the windows that ask who stays where. The keys change paws once someone is picked. */
export function KeysScene({ picked }: { picked: boolean }) {
  // On low screens and while typing, the form matters more than the picture.
  return <PixelScene draw={drawKeysScene} until={picked ? KEYS_SCENE_HANDED_OVER : KEYS_SCENE_WAITING}
    height={KEYS_SCENE_HEIGHT} minWidth={KEYS_SCENE_MIN_WIDTH}
    className="-mt-2 mb-2 overflow-hidden [@media(max-height:600px)]:hidden [dialog[data-typing]_&]:hidden" />;
}
