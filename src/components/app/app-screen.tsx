import { ViewTransition } from "react";

/**
 * One screen of the customer app. Tab switches crossfade; going deeper slides left, coming back slides
 * right (see the view-transition rules in globals.css). Layouts persist, so this lives in each page.
 */
export function AppScreen({ children, className = "", style, label }: { children: React.ReactNode; className?: string; style?: React.CSSProperties; label?: string }) {
  const motion = { tab: "tab-fade", "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" };
  return <ViewTransition enter={motion} exit={motion} default="none">
    <main className={`rola ${className}`} style={style} aria-label={label}>{children}</main>
  </ViewTransition>;
}
