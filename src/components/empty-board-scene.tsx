"use client";

import { drawEmptyBoard, EMPTY_BOARD_HEIGHT, EMPTY_BOARD_MIN_WIDTH } from "@/lib/empty-board-scene";
import { PixelScene } from "./pixel-scene";

/** A saved list with nothing on it yet. */
export function EmptyBoardScene() {
  return <PixelScene draw={drawEmptyBoard} until={6} height={EMPTY_BOARD_HEIGHT} minWidth={EMPTY_BOARD_MIN_WIDTH}
    className="overflow-hidden border-y border-[#b99c82]" />;
}
