type Copy = readonly [heading: string, body: string, button: string, path: string];

const messages = {
  connected: [
    ["Hey, welcome to SimbaCasa! 🦁", "We'll keep you posted here.", "Open SimbaCasa", "/"],
    ["Hey, willkommen bei SimbaCasa! 🦁", "Hier halten wir dich auf dem Laufenden.", "SimbaCasa öffnen", "/"],
  ],
  help: [
    ["Hello from SimbaCasa! 🦁", "I only send updates, so I can't answer questions here. Contact us on our website and someone from our team will help.", "Contact us", "/contact"],
    ["Hallo von SimbaCasa! 🦁", "Ich schicke nur Neuigkeiten und kann hier keine Fragen beantworten. Schreib uns über unsere Website, dann hilft dir jemand aus unserem Team.", "Kontakt", "/contact"],
  ],
  submitted: [
    ["Thanks for applying! 🦁", "Someone from our team will personally review your application and get back to you.", "My application", "/join"],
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
  idPhotosExpired: [
    ["One more time, please.", "Sorry, we didn't get to your ID photos in time, so we've deleted them. Please verify your identity again.", "Verify my identity", "/verify"],
    ["Bitte noch einmal.", "Entschuldige, wir haben es nicht rechtzeitig geschafft, deine Ausweisfotos zu prüfen, und haben sie gelöscht. Bitte bestätige deine Identität noch einmal.", "Identität bestätigen", "/verify"],
  ],
  confirmEmail: [
    ["You're nearly in! 🦁", "Your application has been approved. Confirm your email address and you can activate your profile.", "Confirm my email", "/account-email"],
    ["Du bist fast dabei! 🦁", "Deine Bewerbung wurde angenommen. Bestätige noch deine E-Mail-Adresse, dann kannst du dein Profil aktivieren.", "E-Mail-Adresse bestätigen", "/account-email"],
  ],
  readyToJoin: [
    ["Good news! 🦁", "Your application has been approved. We're happy to have you with us!", "Activate my profile", "/join/activate"],
    ["Gute Nachrichten! 🦁", "Deine Bewerbung wurde angenommen. Schön, dass du dabei bist!", "Profil aktivieren", "/join/activate"],
  ],
  welcome: [
    ["Welcome to SimbaCasa! 🦁", "You're officially part of our community. You can now discover, find and share homes.", "Explore SimbaCasa", "/sign-in?welcome=1"],
    ["Willkommen bei SimbaCasa! 🦁", "Du bist jetzt offiziell Teil unserer Gemeinschaft. Entdecke SimbaCasa, finde ein Zuhause oder teile dein eigenes.", "SimbaCasa entdecken", "/sign-in?welcome=1"],
  ],
  welcomeToGroup: [
    ["Welcome to SimbaCasa! 🦁", "You're officially part of our community. You can now discover, find and share homes.\n\nCome and join our Telegram group too. New homes and searches are posted there as they come in. Just send a request to join and we'll let you in right away.", "Explore SimbaCasa", "/sign-in?welcome=1"],
    ["Willkommen bei SimbaCasa! 🦁", "Du bist jetzt offiziell Teil unserer Gemeinschaft. Entdecke SimbaCasa, finde ein Zuhause oder teile dein eigenes.\n\nKomm auch in unsere Telegram-Gruppe. Dort erscheinen neue Angebote und Gesuche. Schick einfach eine Beitrittsanfrage und wir lassen dich gleich rein.", "SimbaCasa entdecken", "/sign-in?welcome=1"],
  ],
  rejected: [
    ["Thanks for your interest in SimbaCasa.", "Unfortunately, we can't welcome you into the community at this time.", "My application", "/join"],
    ["Danke für dein Interesse an SimbaCasa.", "Leider können wir dich zurzeit nicht in die Community aufnehmen.", "Meine Bewerbung", "/join"],
  ],
  invitation: [
    ["News about your invitations 🦁", "There's an update on one of your invitations.", "My invitations", "/invite"],
    ["Kleine Neuigkeiten aus deiner Runde! 🦁", "Zu einer deiner Einladungen gibt es etwas Neues.", "Meine Einladungen", "/invite"],
  ],
  invitationRequest: [
    ["Someone would like to join! 🦁", "They saw your post and asked you for an invitation. Have a look and decide if you'd like to invite them.", "View request", "/invite"],
    ["Jemand möchte dazukommen! 🦁", "Die Person hat deinen Beitrag gesehen und dich um eine Einladung gebeten. Schau dir die Anfrage an und entscheide, ob du sie einladen möchtest.", "Anfrage ansehen", "/invite"],
  ],
  connectedHost: [
    ["A home shared. 🦁", "Thanks for sharing a little part of your world.", "My Posts", "/my-posts"],
    ["Ein Zuhause geteilt. 🦁", "Danke, dass du ein kleines Stück deiner Welt teilst.", "Meine Beiträge", "/my-posts"],
  ],
  offer: [
    ["Your home is on the NoticeGlobe! 🏠", "", "View my post", "/listing/"],
    ["Dein Zuhause ist auf dem NoticeGlobe! 🏠", "", "Meinen Beitrag ansehen", "/listing/"],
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
