import localFont from "next/font/local";
import styles from "./television-pattern.module.css";

const signalFont = localFont({ src: "./fonts/signal.woff", preload: false });

export function TelevisionPattern({ message, code, tuning = false, soft = true, received = false, play = false }: {
  message: string;
  code?: string;
  tuning?: boolean;
  soft?: boolean;
  received?: boolean;
  play?: boolean;
}) {
  return (
    <div className={`television-pattern ${tuning ? "television-tuning" : ""} ${received ? "television-received" : ""}`} data-play={play}>
      <div className="television-bars" aria-hidden="true">
        {(soft ? ["#d2d0c3", "#d0b961", "#76b0ac", "#73a073", "#ae80a0", "#b16973", "#666ea2"]
          : ["#c8c8bc", "#c5b251", "#64a9a7", "#639363", "#a46e92", "#a85759", "#535c9b"]).map(colour =>
          <span key={colour} style={{ backgroundColor: colour }} />
        )}
      </div>
      <div className={`television-caption relative bg-[#1f2225] px-4 py-2 text-center leading-tight text-[#fff1d2] ${signalFont.className} ${styles.caption}`}>
        <p>{message}</p>
        {code && <p className={received ? "" : "mt-1 text-base"}>{code}</p>}
      </div>
    </div>
  );
}
