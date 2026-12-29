const TEXT_INPUT = /^(text|search|email|url|tel|password|number)$/;

function textField(element: Element | null): HTMLElement | null {
  if (element instanceof HTMLTextAreaElement) return element;
  return element instanceof HTMLInputElement && TEXT_INPUT.test(element.type) ? element : null;
}

/** The main button of the bottom bar, which globals.css shows in the title bar. */
const MAIN_BUTTON = "[data-dialog-footer] :is(.btn-primary, .publishing-primary)";

/** The tallest view seen for each screen width, which is the one without a keyboard. */
const tallest = new Map<number, number>();

/** What names the field on screen: its label, or the heading of its section. */
function fieldTop(field: HTMLElement) {
  const labels = (field as HTMLInputElement | HTMLTextAreaElement).labels;
  const name = labels?.length ? labels[0] : field.closest("section")?.querySelector("h2, h3");
  const top = field.getBoundingClientRect().top;
  const nameTop = name?.getBoundingClientRect().top ?? top;
  // A label only for screen readers, or a heading far above, says nothing here.
  return nameTop < top && top - nameTop < 120 ? nameTop : top;
}

/**
 * Marks a form window with data-typing while a phone's keyboard is open, so
 * its bars can step aside, and brings the chosen field to the top once.
 *
 * Safari shrinks only the visual viewport and Chrome on iPhone the whole view,
 * so the height is compared with the tallest one seen. The mark follows that
 * height more than the focus: moving between fields must not bring the bars
 * back for a moment, and Android can close the keyboard without leaving the field.
 */
export function followKeyboard(dialog: HTMLElement) {
  const viewport = window.visualViewport;
  if (!viewport) return () => {};
  let typing = false;
  let aligned: HTMLElement | null = null;
  let frame = 0;
  let leaving: ReturnType<typeof setTimeout> | undefined;

  /** The returning bars must not cover the text someone has just written. */
  function keepInView(field: HTMLElement) {
    const body = field.closest("[data-dialog-body]");
    if (!body) return;
    const frame = body.getBoundingClientRect();
    const hidden = field.getBoundingClientRect().bottom + 12 - frame.bottom;
    const room = fieldTop(field) - 12 - frame.top;
    if (hidden > 0 && room > 0) body.scrollTop += Math.min(hidden, room);
  }

  function align() {
    const field = textField(document.activeElement);
    // Only once for each field. The page must stay still while someone types.
    if (!typing || !field || field === aligned || !dialog.contains(field)) return;
    aligned = field;
    const body = field.closest("[data-dialog-body]");
    if (body) body.scrollTop += fieldTop(field) - body.getBoundingClientRect().top - 12;
  }

  function sync() {
    if (!viewport) return;
    const height = viewport.height * viewport.scale;
    const width = Math.round(viewport.width * viewport.scale);
    const full = Math.max(tallest.get(width) ?? 0, window.innerHeight, document.documentElement.clientHeight, height);
    tallest.set(width, full);
    show(full - height > 100 && (typing || Boolean(textField(document.activeElement))));
  }

  function show(next: boolean) {
    typing = next;
    dialog.toggleAttribute("data-typing", typing);
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      if (typing) return align();
      if (aligned) keepInView(aligned);
      aligned = null;
    });
  }

  // The view can also be short for another reason, such as a split screen.
  function leave() {
    clearTimeout(leaving);
    leaving = setTimeout(() => { if (typing && !textField(document.activeElement)) show(false); }, 400);
  }

  // The keyboard closes, so that what happens next is in view. A form that
  // finds a mistake focuses that field afterwards and keeps the keyboard.
  function act(event: MouseEvent) {
    if (typing && event.target instanceof Element && event.target.closest(MAIN_BUTTON)) textField(document.activeElement)?.blur();
  }

  sync();
  dialog.addEventListener("click", act);
  viewport.addEventListener("resize", sync);
  dialog.addEventListener("focusin", sync);
  dialog.addEventListener("focusout", leave);
  return () => {
    cancelAnimationFrame(frame);
    clearTimeout(leaving);
    dialog.removeEventListener("click", act);
    viewport.removeEventListener("resize", sync);
    dialog.removeEventListener("focusin", sync);
    dialog.removeEventListener("focusout", leave);
    dialog.removeAttribute("data-typing");
  };
}
