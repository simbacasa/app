import { generalInterfaceLanguage } from "@/lib/interface-language";
import type { Metadata } from "next";
import { homeSharingGuideName } from "@/lib/home-sharing-guide";
import { Checklist, HandoverRecord } from "./guide-actions";
import content from "./content.json";
import styles from "./guide.module.css";

export function generateMetadata(): Metadata {
  const language = generalInterfaceLanguage();
  return { title: `${homeSharingGuideName[language]} · SimbaCasa` };
}

export default function SafeHomeSharingPage() {
  const language = generalInterfaceLanguage();
  const de = language === "de";
  const guide = content[language];
  const guideName = homeSharingGuideName[language];
  return <article className={styles.guide} lang={language}>
    <header className={styles.intro}>
      <h1 className="v6-display text-petrol">{guide.title}</h1>
      <p className="mt-3 max-w-[42.5rem] text-ink-soft">{guide.intro}</p>
    </header>

    <section aria-label={guideName} className={styles.film}>
      <div className={styles.filmBar}>
        <span>{guideName}</span>
        <svg aria-hidden="true" focusable="false" className={styles.filmIcon}
          viewBox="0 0 16 16" width="16" height="16" shapeRendering="crispEdges">
          <path fill="#004d49" d="M2 4h7v1h1v2h1V6h2V5h2v6h-2v-1h-2V9h-1v2H9v1H2v-1H1V5h1z" />
          <path fill="#faf4e9" d="M3 6h5v4H3z" />
        </svg>
      </div>
      <video src={`/safe-home-sharing/film-${language}.mp4`} poster={`/safe-home-sharing/poster-${language}.png`}
        width={960} height={540} controls playsInline muted preload="none" aria-label={guideName}
        aria-describedby="safe-home-film-description">
        {de ? "Dein Browser kann diesen Film nicht abspielen." : "Your browser can’t play this film."}
      </video>
      <ol id="safe-home-film-description" className="sr-only">
        {guide.transcript.map(scene => <li key={scene.title}>
          <strong>{scene.title}</strong> {scene.caption} {scene.visual}
        </li>)}
      </ol>
    </section>

    <Checklist language={language} />

    <section className={styles.guidance} aria-labelledby="safe-home-practical">
      <h2 id="safe-home-practical" className="v6-h1 mb-4">{guide.practical}</h2>
      <details className={styles.accordion} open>
        <summary>{guide.steps}</summary>
        <ol className={styles.procedure}>
          {guide.procedure.map(step => <li key={step.title}>
            <h3>{step.title}</h3>
            {step.body && <p>{step.body}</p>}
            {"beforeAgreement" in step && step.beforeAgreement && (
              <div className="space-y-2" aria-labelledby="share-before-agree">
                <h4 id="share-before-agree" className="font-medium text-petrol">{step.beforeAgreement.title}</h4>
                {step.beforeAgreement.items.map(item => (
                  <p key={item.label}><strong>{item.label}</strong> {item.body}</p>
                ))}
              </div>
            )}
          </li>)}
        </ol>
      </details>

      <details className={`${styles.accordion} ${styles.handover}`}>
        <summary>{guide.handover}</summary>
        <HandoverRecord language={language} />
      </details>

      <details className={styles.accordion}>
        <summary>{guide.deposit}</summary>
        <div className={styles.content}>
          {guide.deposits.map(item => <section key={item.title} className={styles.info}>
            <h3>{item.title}</h3>
            <p>{item.body}</p>
          </section>)}
        </div>
      </details>

      <details className={styles.accordion}>
        <summary>{guide.insurance}</summary>
        <div className={styles.content}>
          <p>{guide.insuranceIntro}</p>
          {guide.insuranceDetails.map(item => <section key={item.title} className={styles.info}>
            <h3>{item.title}</h3>
            <p>{item.body}</p>
          </section>)}
          <p className="mt-3">{guide.insuranceOutro}</p>
        </div>
      </details>

      <details className={styles.accordion}>
        <summary>{guide.sources}</summary>
        <ul className={`${styles.content} list-disc pl-9`}>
          {guide.legalSources.map((row, i) => <li key={i} className="mb-2 last:mb-0">
            {row.map((part, j) => "href" in part
              ? <a key={j} className="v6-link" href={part.href} target="_blank" rel="noopener noreferrer">{part.text}</a>
              : part.text)}
          </li>)}
        </ul>
      </details>
      <p className="mt-6 text-sm text-ink-muted">{guide.notice}</p>
    </section>
  </article>;
}
