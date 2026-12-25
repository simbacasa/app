export function JoiningPaymentStatus({ de }: { de: boolean }) {
  return <p role="status">{de ? "Die Zahlungsbestätigung steht noch aus. Lade diese Seite später erneut."
    : "The payment confirmation is still pending. Check this page again in a moment."}</p>;
}
