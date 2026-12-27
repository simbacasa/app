export const CONFIRM_DRAFT_DATES = "Check the dates we filled in.";

export function ConfirmDraftDates({ onConfirm }: { onConfirm: () => void }) {
  return <div id="publishing-confirm-dates" className="mb-3 space-y-2 border border-petrol bg-petrol-tint px-3 py-2 text-sm text-petrol">
    <p>Your text left some of the dates open. We filled in the next ones that fit. Are they right?</p>
    <button type="button" className="btn btn-secondary" onClick={onConfirm}>Yes, they’re right</button>
    <p className="text-xs text-ink-muted">If not, just change them below.</p>
  </div>;
}
