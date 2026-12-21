import type { CSSProperties } from "react";
import { lionPortraitSource } from "@/lib/lion-avatars";
import { stickerColours, stickerPreferences, type StickerPreferences } from "@/lib/profile-sticker";
import styles from "./profile-sticker.module.css";

export function ProfileSticker({ name, image, preferences, mini = false, compact = false, className = "" }: {
  name: string; image?: string | null; preferences?: StickerPreferences | null; mini?: boolean; compact?: boolean; className?: string;
}) {
  const { colour } = stickerPreferences(preferences);
  const style = { "--sticker-colour": stickerColours[colour].colour } as CSSProperties;
  return <span data-sticker-art className={`${styles.sticker} ${compact ? styles.compact : mini ? styles.mini : ""} ${className}`} style={style} aria-hidden={mini || undefined}>
    <span className={styles.inner}>
      <span className={styles.portrait}>
        <img src={image ? lionPortraitSource(image) : "/icons/profile-placeholder.png"} alt="" draggable={false}
          loading="lazy" data-placeholder={!image || undefined} />
      </span>
      {!mini && <span className={styles.name} title={compact ? name : undefined}>{name}</span>}
    </span>
  </span>;
}
