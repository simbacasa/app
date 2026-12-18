import { JOINING_CENTS } from "./community-activation-policy";
import emailCatalogue from "./transactional-email/catalogue.json";

type Copy = readonly [heading: string, body: string, button: string, path: string];

function readyToJoin(locale: "en" | "de"): Copy {
  const copy = emailCatalogue["ready-to-join"][locale];
  return [copy.heading, copy.intro, copy.action, "/join/activate"];
}

const joiningAmount = (locale: "en-IE" | "de-DE") => new Intl.NumberFormat(locale, {
  style: "currency", currency: "EUR", minimumFractionDigits: JOINING_CENTS % 100 === 0 ? 0 : 2,
}).format(JOINING_CENTS / 100);

const messages = {
  connected: [
    ["Hey, welcome to SimbaCasa! 🦁", "We'll keep you posted here.", "Open SimbaCasa", "/"],
    ["Hey, willkommen bei SimbaCasa! 🦁", "Hier halten wir dich auf dem Laufenden.", "SimbaCasa öffnen", "/"],
  ],
  submitted: [
    ["Thanks for applying! 🦁", "We'll have a look at your application and be in touch soon.", "My application", "/join"],
    ["Danke für deine Bewerbung! 🦁", "Wir schauen sie uns an und melden uns bald bei dir.", "Meine Bewerbung", "/join"],
  ],
  followup: [
    ["Almost there!", "We just need a little more information.", "My application", "/join"],
    ["Fast geschafft!", "Wir brauchen noch ein paar Informationen von dir.", "Meine Bewerbung", "/join"],
  ],
  identity: [
    ["Let's try once more.", "We couldn't verify your identity.", "Try again", "/verify"],
    ["Versuchen wir es noch einmal.", "Wir konnten deine Identität leider nicht bestätigen.", "Erneut versuchen", "/verify"],
  ],
  readyToJoin: [readyToJoin("en"), readyToJoin("de")],
  joiningContribution: [
    ["You're almost in! 🦁", `Your application has been approved. One last step: activate your account. We suggest a one-time contribution of ${joiningAmount("en-IE")}, but you're welcome to give less, even nothing.`, "Join the pride", "/join/activate"],
    ["Du bist fast dabei! 🦁", `Deine Bewerbung wurde angenommen. Ein Schritt fehlt noch: Aktiviere dein Konto. Wir schlagen einen einmaligen Beitrag von ${joiningAmount("de-DE")} vor, du kannst aber auch weniger geben, bis 0 €.`, "Teil der Community werden", "/join/activate"],
  ],
  freeJoining: [
    ["You're in! 🦁", "Your application has been approved. You can now join SimbaCasa for free.", "Join the pride", "/join/activate"],
    ["Du bist dabei! 🦁", "Deine Bewerbung wurde angenommen. Du kannst jetzt kostenlos bei SimbaCasa mitmachen.", "Teil der Community werden", "/join/activate"],
  ],
  welcome: [
    ["Welcome to SimbaCasa! 🦁", "You're officially part of our community. You can now discover, find and share homes.", "Explore SimbaCasa", "/sign-in?welcome=1"],
    ["Willkommen bei SimbaCasa! 🦁", "Du bist jetzt offiziell Teil unserer Gemeinschaft. Entdecke SimbaCasa, finde ein Zuhause oder teile dein eigenes.", "SimbaCasa entdecken", "/sign-in?welcome=1"],
  ],
  rejected: [
    ["Thanks for your interest in SimbaCasa.", "Unfortunately, we can't welcome you into the community at this time.", "My application", "/join"],
    ["Danke für dein Interesse an SimbaCasa.", "Leider können wir dich zurzeit nicht in die Community aufnehmen.", "Meine Bewerbung", "/join"],
  ],
  invitation: [
    ["A little news from your pride! 🦁", "There's an update on one of your invitations.", "My invitations", "/invite"],
    ["Kleine Neuigkeiten aus deiner Runde! 🦁", "Zu einer deiner Einladungen gibt es etwas Neues.", "Meine Einladungen", "/invite"],
  ],
  connectedGuest: [
    ["You found a home! ☀️", "Happy for you. Make yourself at home.", "My connections", "/profile"],
    ["Du hast ein Zuhause gefunden! ☀️", "Wir freuen uns für dich. Fühl dich wie zu Hause.", "Meine Kontakte", "/profile"],
  ],
  connectedHost: [
    ["Your home found someone! 🦁", "Thanks for sharing a little part of your world.", "My posts", "/my-listings"],
    ["Jemand hat dein Zuhause gefunden! 🦁", "Danke, dass du ein kleines Stück deiner Welt teilst.", "Meine Beiträge", "/my-listings"],
  ],
  offer: [
    ["Your home is on the Noticeboard! 🏠", "", "View my post", "/listing/"],
    ["Dein Zuhause ist am Schwarzen Brett! 🏠", "", "Meinen Beitrag ansehen", "/listing/"],
  ],
  search: [
    ["Your search is out there! ☀️", "", "View my search", "/requests/"],
    ["Deine Suche ist online! ☀️", "", "Meine Suche ansehen", "/requests/"],
  ],
} satisfies Record<string, readonly [Copy, Copy]>;

export type CommunityMessage = keyof typeof messages;
export const communityMessageKinds = Object.keys(messages) as CommunityMessage[];

export function telegramCommunityCopy(kind: CommunityMessage, de: boolean, details?: { id: number; title?: string }) {
  const [heading, body, button, path] = messages[kind][de ? 1 : 0];
  return { heading, body: details?.title ?? body, button, path: path + (details?.id ?? "") };
}
