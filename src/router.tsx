import { useEffect, useState, type ReactNode } from "react";

/** Tiny hash router (#/path?query): no library, works on any static host with no server settings. */
export function useRoute() {
  const [h, setH] = useState(location.hash);
  useEffect(() => { const f = () => setH(location.hash); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  const raw = h.replace(/^#/, "") || "/";
  const [path = "/", qs = ""] = raw.split("?");
  return { path, q: new URLSearchParams(qs) };
}
export const go = (to: string) => { location.hash = to; window.scrollTo(0, 0); };
export const Link = ({ to, className, children }: { to: string; className?: string; children: ReactNode }) => (
  <a href={"#" + to} className={className} onClick={() => window.scrollTo(0, 0)}>{children}</a>
);
