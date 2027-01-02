import { ContactUs } from "@/components/contact-us";

export function HiddenPostNotice({ locale }: { locale: "en" | "de" }) {
  const de = locale === "de";
  return <aside className="card mb-6 space-y-1 bg-paper px-4 py-3" aria-label={de ? "Beitragsstatus" : "Post status"}>
    <p className="font-medium">{de ? "Dein Beitrag ist derzeit ausgeblendet." : "Your post is currently hidden."}</p>
    <p className="text-sm text-ink-soft">
      {de ? "Das SimbaCasa-Team hat deinen Beitrag ausgeblendet. Wenn du Fragen dazu hast, schreib uns." : "The SimbaCasa team has hidden your post. Contact us if you have questions."}
    </p>
    <ContactUs label={de ? "SimbaCasa kontaktieren" : "Contact SimbaCasa"} className="v6-link action-text inline-flex min-h-9 items-center" />
  </aside>;
}
