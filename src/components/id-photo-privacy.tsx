export function IdPhotoPrivacy({ de = false }: { de?: boolean }) {
  if (de) return <>
    <p>Wir prüfen deine Identität anhand deines Ausweisfotos und deines Selfies. Wir speichern beide Fotos privat. Nur das SimbaCasa-Team kann sie zur Prüfung öffnen. Wir halten fest, wer die Fotos wann geöffnet hat.</p>
    <p>Wir löschen beide Fotos nach der Prüfung. Schaffen wir sie nicht innerhalb von sieben Tagen, löschen wir sie und bitten dich um neue. Wir löschen sie auch, wenn du dein Konto löschst.</p>
    <p>Das Ergebnis, den Zeitpunkt und den Namen der prüfenden Person speichern wir getrennt von den Fotos. Das gilt auch für das Zugriffsprotokoll.</p>
  </>;
  return (
    <>
      <p>
        We use your ID photo and selfie to check your identity. We store the photos privately.
        Only the SimbaCasa team can open them for review. We log who opened them and when.
      </p>
      <p>
        We delete both photos as soon as our team has reviewed them. If we don’t get to them within seven days, we delete
        them and ask you to send new ones. We also delete them if you delete your account.
      </p>
      <p>
        We record the result of your check, when it was reviewed and who reviewed it. This record and the access log
        are separate from the photos.
      </p>
    </>
  );
}
