import type { CSSProperties, ReactNode } from "react";
import { lionPortraitSource } from "@/lib/lion-avatars";
import { stickerColours, stickerPreferences, type StickerPreferences } from "@/lib/profile-sticker";
import styles from "./profile-sticker.module.css";

export function ProfileSticker({ name, image, preferences, size = "full", className = "", showName = true }: {
  name: string; image?: string | null; preferences?: StickerPreferences | null; size?: "compact" | "medium" | "full"; className?: string; showName?: boolean;
}) {
  const { colour } = stickerPreferences(preferences);
  const style = { "--sticker-colour": stickerColours[colour].colour } as CSSProperties;
  return <span data-sticker-art className={`${styles.sticker} ${styles[size] ?? ""} ${className}`} style={style} data-sticker-size={size}>
    <span className={styles.frame}>
      <span className={styles.inner}>
        <span className={styles.portrait}>
          <img src={image ? lionPortraitSource(image) : "/icons/profile-placeholder.png"} alt="" draggable={false}
            loading="lazy" data-placeholder={!image || undefined} />
        </span>
        {showName && <span className={styles.name} title={name}>{name}</span>}
      </span>
    </span>
  </span>;
}

/** Puts a small button on the top right corner of the portrait. It lies beside the sticker's link, not inside it. */
export function StickerCorner({ corner, className = "", children }: { corner: ReactNode; className?: string; children: ReactNode }) {
  return <div className={`${styles.cornered} ${className}`}>
    {children}
    {corner && <div className={styles.corner}>{corner}</div>}
  </div>;
}
