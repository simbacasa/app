import Image from "next/image";
import lion from "../../../public/brand/simbacasa-refined-lion.webp";

export function LionSeal({ size = 32, className = "", label }: {
  size?: number; className?: string; label?: string;
}) {
  return (
    <Image src={lion} alt={label ?? ""} width={Math.round(size * lion.width / lion.height)} height={size}
           className={`shrink-0 object-contain ${className}`} />
  );
}
