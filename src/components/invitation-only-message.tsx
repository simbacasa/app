export function InvitationOnlyMessage({ de, headingId }: { de: boolean; headingId?: string }) {
  const title = de ? "SimbaCasa ist eine Community auf Einladung. 🦁" : "SimbaCasa is an invitation-only community. 🦁";
  return <div className="text-sm text-ink-muted">
    {headingId ? <h1 id={headingId} className="v6-h1">{title}</h1> : <strong>{title}</strong>}
    <p>{de ? "Kennst du jemanden aus der Community? Bitte um eine Einladung."
      : "Know someone in the pride? Ask them to invite you."}</p>
  </div>;
}
