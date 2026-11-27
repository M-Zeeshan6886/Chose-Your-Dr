import { useEffect, useState, type ReactNode } from "react";
import { MODE_LABEL, LIMIT, OTP_FROM } from "./demo/data";
import { avgRating, contact, find, listed, verifyPhone } from "./demo/logic";
import type { Therapist } from "./demo/types";
import { Link } from "./router";
import { useDemo } from "./store";

export const rs = (n: number) => "Rs " + n.toLocaleString("en-PK");
export const feeText = (t: Therapist) => `${rs(t.feeMin)} – ${t.feeMax.toLocaleString("en-PK")}`;
export function ago(ts: number) {
  const m = Math.max(0, Math.round((Date.now() - ts) / 60_000));
  if (m < 2) return "just now";
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} h ago`;
  return `${Math.round(m / 1440)} days ago`;
}

export function Modal({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  useEffect(() => { const f = (e: KeyboardEvent) => e.key === "Escape" && onClose(); addEventListener("keydown", f); return () => removeEventListener("keydown", f); }, [onClose]);
  return (
    <div className="ov" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="md" role="dialog" aria-modal="true">{children}</div>
    </div>
  );
}

export const Badges = ({ t }: { t: Therapist }) => (
  <span>
    {t.regVerified ? <span className="bd">✓ Registration verified</span> : <span className="bd w">Registration not verified</span>}
    {t.expVerified ? <span className="bd">✓ Experience verified</span> : <span className="bd w">Experience self-reported</span>}
  </span>
);

export const Rating = ({ t }: { t: Therapist }) => {
  const r = avgRating(t);
  return <span className="mute sm">{r ? `★ ${r.toFixed(1)} (${t.reviews.length} reviews)` : "No reviews yet"}</span>;
};

export function Pager({ page, pages, to }: { page: number; pages: number; to: (p: number) => string }) {
  if (pages <= 1) return null;
  return (
    <div className="top2" style={{ alignItems: "center" }}>
      {page > 1 ? <Link className="btn o s" to={to(page - 1)}>← Previous</Link> : <span />}
      <span className="mute">Page {page} of {pages}</span>
      {page < pages ? <Link className="btn o s" to={to(page + 1)}>Next →</Link> : <span />}
    </div>
  );
}

/** WhatsApp / Call. Applies the real rules: daily limit of 5, phone check from the 3rd contact, billing. */
export function ContactButtons({ t, small }: { t: Therapist; small?: boolean }) {
  const { run, say } = useDemo();
  const [m, setM] = useState<ReactNode>(null);
  const close = () => setM(null);
  const cond = () => { try { return localStorage.getItem("cyd_cond") ?? ""; } catch { return ""; } };

  function tap(ch: "whatsapp" | "call") {
    const r = run((d) => { const out = contact(d, t.id, ch, cond()); return { out, name: find(d, t.id)?.name ?? "", used: d.me.used, clicks: out.ok ? out.left : 0 }; });
    const o = r.out;
    if (o.ok) {
      setM(
        <Modal onClose={close}>
          <h2>{ch === "call" ? "Calling now" : "WhatsApp opens now"}</h2>
          <p className="mute">In the live app the patient’s phone opens {ch === "call" ? "the dialler" : "WhatsApp"} with {t.name}’s number{ch === "call" ? "." : " and this message:"}</p>
          {ch === "whatsapp" && <div className="al">“Hello {t.name}, I found your profile on Choose Your Dr.{cond() ? ` I need physiotherapy for ${cond()}.` : ""} Are you available?”</div>}
          <p className="mute sm">You have contacted {r.used} of {LIMIT} physiotherapists today.</p>
          <div className="al w sm"><b>Behind the scenes:</b> {o.billed ? `${t.name} used 1 click (${o.left} left).` : "Repeat tap on the same therapist: saved but not billed."} {o.delisted ? "Their clicks ran out, so they are now hidden from search." : "Open the Doctor tab to see this lead arrive."}</div>
          <div className="row" style={{ marginTop: 12 }}><button className="btn" onClick={close}>Done</button></div>
        </Modal>,
      );
    } else if (o.code === "otp_required") setM(<OtpModal t={t} ch={ch} onClose={close} again={() => { close(); tap(ch); }} />);
    else if (o.code === "daily_limit")
      setM(<Modal onClose={close}><h2>Daily limit reached</h2><p>To protect physiotherapists from spam, one person can contact up to {LIMIT} per day. Please try again tomorrow.</p><p className="mute sm">Demo tip: My contacts, then “Pretend it is tomorrow”.</p><button className="btn" onClick={close}>OK</button></Modal>);
    else say("This physiotherapist is not available right now", true);
  }

  function OtpModal({ ch, onClose, again }: { t: Therapist; ch: "whatsapp" | "call"; onClose: () => void; again: () => void }) {
    const [phone, setPhone] = useState(""), [sent, setSent] = useState(""), [code, setCode] = useState(""), [err, setErr] = useState("");
    return (
      <Modal onClose={onClose}>
        <h2>Verify your phone number</h2>
        <p className="mute sm">To protect physiotherapists from spam, we ask for a quick phone check from your {OTP_FROM}rd contact in a day.</p>
        {!sent ? (
          <>
            <label htmlFor="ph">Mobile number</label>
            <input id="ph" type="tel" placeholder="0300 1234567" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <div className="row" style={{ marginTop: 14 }}>
              <button className="btn" disabled={phone.replace(/\D/g, "").length < 10} onClick={() => setSent(String(100000 + Math.floor(Math.random() * 900000)))}>Send code</button>
              <button className="btn o" onClick={onClose}>Cancel</button>
            </div>
          </>
        ) : (
          <>
            <div className="al w sm">Demo: your code is <b>{sent}</b> (the live app sends it by SMS or WhatsApp)</div>
            <label htmlFor="cd">6 digit code</label>
            <input id="cd" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
            {err && <div className="al e" role="alert">{err}</div>}
            <div className="row" style={{ marginTop: 14 }}>
              <button className="btn" disabled={code.length !== 6} onClick={() => { if (code !== sent) return setErr("Wrong code. Please try again."); run((d) => verifyPhone(d, phone)); void ch; again(); }}>Verify and continue</button>
              <button className="btn o" onClick={onClose}>Cancel</button>
            </div>
          </>
        )}
      </Modal>
    );
  }

  const z = small ? "btn s" : "btn";
  return (
    <div>
      <div className="row"><button className={z + " wa"} onClick={() => tap("whatsapp")}>WhatsApp</button><button className={z + " o"} onClick={() => tap("call")}>Call</button></div>
      {m}
    </div>
  );
}

export function TherapistCard({ t }: { t: Therapist }) {
  return (
    <article className="panel">
      <div className="top2">
        <div>
          <h3><Link to={`/therapist/${t.id}`} className="">{t.name}</Link></h3>
          <div className="mute sm">{t.qual} · {t.headline}</div>
        </div>
        <div className="r"><b>{feeText(t)}</b><div><Rating t={t} /></div></div>
      </div>
      <div style={{ margin: "8px 0" }}><Badges t={t} /></div>
      <div className="mute sm">{t.exp} years · {t.modes.map((m) => MODE_LABEL[m]).join(" · ")} · {t.resp ? `Usually replies in about ${t.resp} min` : "New: no reply data yet"}</div>
      <div className="mute sm" style={{ margin: "4px 0 12px" }}>Covers: {t.areas.join(", ")}</div>
      <div className="top2" style={{ alignItems: "center" }}><ContactButtons t={t} small /><Link to={`/therapist/${t.id}`} className="btn o s">View profile</Link></div>
    </article>
  );
}

export const isListed = listed;
