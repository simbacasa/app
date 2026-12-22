import Link from "next/link";
import { ContactUs } from "@/components/contact-us";
import Image from "next/image";
import { AccordionSummary } from "@/components/v6/accordion-summary";
import { safety, safetySources } from "./safety";
import { generalInterfaceLanguage } from "@/lib/interface-language";
import type { Metadata } from "next";
import { homeSharingGuideName } from "@/lib/home-sharing-guide";
import { Checklist, GuideDeepLinks, HandoverRecord } from "./guide-actions";
import content from "./content.json";
import styles from "./guide.module.css";

const trustIcons = ["community-approval", "identity-verification", "privacy-protection"] as const;

export function generateMetadata(): Metadata {
  const language = generalInterfaceLanguage();
  return { title: `${homeSharingGuideName[language]} · SimbaCasa` };
}

export default function SafeHomeSharingPage() {
  const language = generalInterfaceLanguage();
  const de = language === "de";
  const guide = content[language];
  const safe = safety[language];
  const guideName = homeSharingGuideName[language];
  return <article id="home-sharing-guide" className={styles.guide} lang={language}>
    <GuideDeepLinks />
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
      <video src={`/safe-home-sharing/film-${language}.mp4`} poster={`/safe-home-sharing/guide-cover-${language}.png`}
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

    <section className={styles.safety} aria-labelledby="trust-goes-both-ways">
      <h2 id="trust-goes-both-ways" className="v6-h2">{safe.trust}</h2>
      <ul className={styles.safeguards}>
        {safe.safeguards.map((fact, i) => <li key={fact} className={styles.safeguard}>
          <Image src={`/brand/trust/${trustIcons[i]}.png`} alt="" width={24} height={24} unoptimized className={styles.trustIcon} />
          <span>{fact}</span>
        </li>)}
      </ul>
      <p className={styles.verificationNote}>{safe.limitation}</p>
      <div className="flex flex-wrap gap-x-4">
        <Link className="v6-link inline-flex min-h-11 items-center text-sm" href="/house-rules">{safe.rules}</Link>
        <a className="v6-link inline-flex min-h-11 items-center text-sm" href="#report-a-concern">{safe.reportingLink}</a>
      </div>
    </section>

    <Checklist language={language} />

    <section className={styles.safety} aria-labelledby="when-something-doesnt-feel-right">
      <h2 id="when-something-doesnt-feel-right" className="v6-h2">{safe.concern}</h2>
      <p>{safe.pause}</p>
      <div className={styles.safetyColumns}>
        <div>
          <h3>{de ? "Woran du Warnsignale erkennst" : "What to look out for"}</h3>
          <ul className={styles.warnings}>
            {safe.warnings.map(warning => <li key={warning}>{warning}</li>)}
          </ul>
        </div>
        <div>
          <h3 id="safe-home-viewing">{de ? "Bei der Besichtigung" : "When arranging a viewing"}</h3>
          <p>{safe.viewing}</p>
        </div>
      </div>
      <div className={styles.reporting}>
        <h3 id="report-a-concern" className="v6-h2">{safe.report}</h3>
        <p>{safe.how}</p>
        <p>{safe.fraud}</p>
        <ContactUs topic="concern" label={de ? "Einen Verdacht melden" : "Contact us about a concern"} />
      </div>
    </section>

    <section className={styles.guidance} aria-labelledby="safe-home-practical">
      <h2 id="safe-home-practical" className="v6-h1 mb-4">{guide.practical}</h2>
      <details id="safe-home-arranging" className={styles.accordion} open>
        <AccordionSummary>{guide.steps}</AccordionSummary>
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

      <details id="safe-home-handover" className={`${styles.accordion} ${styles.handover}`}>
        <AccordionSummary>{guide.handover}</AccordionSummary>
        <HandoverRecord language={language} />
      </details>

      <details id="safe-home-deposits" className={styles.accordion}>
        <AccordionSummary>{guide.deposit}</AccordionSummary>
        <div className={styles.content}>
          {guide.deposits.map(item => <section key={item.title} className={styles.info}>
            <h3>{item.title}</h3>
            <p>{item.body}</p>
          </section>)}
        </div>
      </details>

      <details id="safe-home-insurance" className={styles.accordion}>
        <AccordionSummary>{guide.insurance}</AccordionSummary>
        <div className={styles.content}>
          <p>{guide.insuranceIntro}</p>
          {guide.insuranceDetails.map(item => <section key={item.title} className={styles.info}>
            <h3>{item.title}</h3>
            <p>{item.body}</p>
          </section>)}
          <p className="mt-3">{guide.insuranceOutro}</p>
        </div>
      </details>

      <details id="safe-home-sources" className={styles.accordion}>
        <AccordionSummary>{guide.sources}</AccordionSummary>
        <ul className={`${styles.content} list-disc pl-9`}>
          {safetySources.map((href, i) => <li key={href} className="mb-2"><a className="v6-link" href={href}
            target="_blank" rel="noopener noreferrer">{safe.sources[i]}</a></li>)}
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
