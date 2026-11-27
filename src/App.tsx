import { useState } from "react";
import { Admin } from "./admin";
import { Doctor, Register } from "./doctor";
import { Home, MyContacts, Profile, Results } from "./patient";
import { Link, useRoute } from "./router";
import { DemoProvider, useDemo } from "./store";

function Logo() {
  return (
    <svg width="30" height="30" viewBox="0 0 48 48" aria-hidden="true">
      <defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3fc6b2" /><stop offset="1" stopColor="#1b8f80" /></linearGradient></defs>
      <circle cx="24" cy="24" r="22" fill="url(#lg)" /><circle cx="24" cy="15" r="5" fill="#fff" />
      <path d="M13 32c2-8 7-12 11-12s9 4 11 12" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <path d="M9 38c8 6 22 6 30 0" fill="none" stroke="#4d5764" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

type Mode = "dark" | "light" | "auto";
function ThemeToggle() {
  const [m, setM] = useState<Mode>(() => (document.documentElement.dataset.mode as Mode) || "dark");
  const next: Record<Mode, Mode> = { dark: "light", light: "auto", auto: "dark" };
  const icon: Record<Mode, string> = { dark: "☾ Dark", light: "☀ Light", auto: "◐ Auto" };
  function apply(n: Mode) {
    const dark = n === "dark" || (n === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light"; document.documentElement.dataset.mode = n;
    try { localStorage.setItem("cyd_theme", n); } catch { /* ignore */ }
    setM(n);
  }
  return <button className="ghost" aria-label={`Colour theme: ${m}. Press to change.`} onClick={() => apply(next[m])}>{icon[m]}</button>;
}

function Shell() {
  const { path, q } = useRoute();
  const { s, reset, toast } = useDemo();
  const side = path.startsWith("/doctor") ? "doctor" : path.startsWith("/admin") ? "admin" : "patient";
  const sub = path === "/my-contacts" ? "mine" : "find";
  return (
    <>
      <header className="top"><div className="wrap">
        <Link to="/" className="logo"><Logo /><span>Choose Your <em>Dr</em></span></Link>
        <nav className="tabs" aria-label="Platform sides">
          <Link to="/" className={"tab" + (side === "patient" ? " on" : "")}>Patient</Link>
          <Link to="/doctor" className={"tab" + (side === "doctor" ? " on" : "")}>Doctor</Link>
          <Link to="/admin" className={"tab" + (side === "admin" ? " on" : "")}>Admin</Link>
        </nav>
        <div className="row"><ThemeToggle /><button className="ghost" onClick={reset}>Reset demo</button></div>
      </div></header>
      <div className="banner"><div className="wrap"><b>Interactive demo.</b> Dummy data, saved only in this browser. The three tabs show the three sides of the platform and they work together: a patient contact reaches the doctor, and the admin controls who is listed.</div></div>
      <main className="wrap">
        {side === "patient" && (
          <nav className="sub"><Link to="/therapists" className={sub === "find" ? "on" : ""}>Find a physio</Link><Link to="/my-contacts" className={sub === "mine" ? "on" : ""}>My contacts ({s.leads.filter((l) => l.mine && l.st !== "blocked").length})</Link></nav>
        )}
        {path === "/" ? <Home /> : path === "/therapists" ? <Results q={q} /> : path.startsWith("/therapist/") ? <Profile id={Number(path.split("/")[2])} /> : path === "/my-contacts" ? <MyContacts /> : path === "/doctor/register" ? <Register /> : path === "/doctor" ? <Doctor q={q} /> : path === "/admin" ? <Admin q={q} /> : <div className="panel empty" style={{ marginTop: 40 }}><h2>Page not found</h2><Link to="/" className="btn">Go home</Link></div>}
      </main>
      <footer className="foot"><div className="wrap">Choose Your Dr connects patients with independent physiotherapists. We do not assign therapists and we take no commission. This is a demo with dummy data.</div></footer>
      {toast && <div className={"tt" + (toast.err ? " err" : "")} role="status">{toast.msg}</div>}
    </>
  );
}

export default function App() {
  return <DemoProvider><Shell /></DemoProvider>;
}
