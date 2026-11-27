import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { seed } from "./demo/data";
import type { State } from "./demo/types";

const KEY = "cyd_demo_state_v1";
function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const p = JSON.parse(raw) as State; if (p.v === 1) return p; }
  } catch { /* ignore */ }
  return seed();
}

type Toast = { msg: string; err: boolean } | null;
type Ctx = {
  s: State;
  /** Change the data: runs one business rule on a copy of the state, saves it, returns the rule's result. */
  run: <T>(fn: (draft: State) => T) => T;
  say: (msg: string, err?: boolean) => void;
  reset: () => void;
  toast: Toast;
};
const C = createContext<Ctx | null>(null);

export function DemoProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<State>(load);
  const ref = useRef(s);
  const [toast, setToast] = useState<Toast>(null);
  const timer = useRef<number>(0);

  const save = (n: State) => { ref.current = n; setS(n); try { localStorage.setItem(KEY, JSON.stringify(n)); } catch { /* ignore */ } };
  const run = useCallback(<T,>(fn: (d: State) => T): T => { const d = structuredClone(ref.current); const out = fn(d); save(d); return out; }, []);
  const say = useCallback((msg: string, err = false) => {
    setToast({ msg, err }); window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setToast(null), 3400);
  }, []);
  const reset = useCallback(() => {
    try { localStorage.removeItem(KEY); localStorage.removeItem("cyd_loc"); localStorage.removeItem("cyd_cond"); } catch { /* ignore */ }
    save(seed()); location.hash = "/"; say("Demo reset to the starting data");
  }, [say]);

  return <C.Provider value={{ s, run, say, reset, toast }}>{children}</C.Provider>;
}

export function useDemo(): Ctx {
  const c = useContext(C);
  if (!c) throw new Error("useDemo must be used inside DemoProvider");
  return c;
}
