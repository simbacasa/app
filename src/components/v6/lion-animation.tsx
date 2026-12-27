"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

/**
 * A membership lion that moves once. The poses sit side by side in one picture,
 * because Safari paints the see-through part of a WebM video black.
 * The still shows until the poses have loaded, or if they can't.
 */
export function LionAnimation({ name, still, className, onEnd }: {
  name: "happy-roar" | "supporter-roar-centred" | "thank-you";
  still: string;
  className: string;
  onEnd?: () => void;
}) {
  const [ready, setReady] = useState(false);
  const frames = `/brand/membership/${name}-frames.webp`;

  useEffect(() => {
    const poses = new window.Image();
    poses.onload = () => setReady(true);
    poses.src = frames;
    return () => { poses.onload = null; };
  }, [frames]);

  return ready
    ? <span aria-hidden="true" data-lion={name} className={`lion-animation ${className}`}
      style={{ backgroundImage: `url(${frames})` }} onAnimationEnd={onEnd} />
    : <Image className={className} src={still} alt="" width={512} height={512} unoptimized />;
}
