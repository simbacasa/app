import type { ReactNode } from "react";

export function FieldWarning({ children, id, announce = true, german = false }: {
  children: ReactNode;
  id?: string;
  announce?: boolean;
  german?: boolean;
}) {
  return <span className="field-validation-message">
    <span className="field-validation-title" aria-hidden="true">
      <svg width="12" height="12" viewBox="0 0 12 12" shapeRendering="crispEdges">
        <path fill="currentColor" d="M5 0h2v2h1v2h1v2h1v2h1v2H1V8h1V6h1V4h1V2h1z" />
        <path fill="var(--color-delete)" d="M5 3h2v3H5zm0 4h2v2H5z" />
      </svg>
      {german ? "Eingabe prüfen" : "Check this field"}
    </span>
    <span id={id} role={announce ? "alert" : undefined} className="field-validation-body">{children}</span>
  </span>;
}
