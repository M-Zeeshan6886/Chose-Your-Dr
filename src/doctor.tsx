import { useState } from "react";
import { ALL_CONDITIONS, AREAS, BONUS_CODE, MODE_LABEL, PLAN, TRIAL, TRIAL_MIN_EXP } from "./demo/data";
import { advanceDays, claimTrial, clicksLeft, find, listed, markReplied, planState, redeemCode, registerTherapist, requestPayment, saveProfile, simulateContacts, avgRating, type Err, type Ok } from "./demo/logic";
import type { Mode, Therapist } from "./demo/types";
import { Link, go } from "./router";
import { useDemo } from "./store";
import { Rating, ago, rs } from "./ui";

const MODES = Object.keys(MODE_LABEL) as Mode[];

function Checks<T extends string>({ options, value, onChange, label }: { options: readonly T[]; value: T[]; onChange: (v: T[]) => void; label?: (o: T) => string }) {
  return (
    <div className="chk">
      {options.map((o) => (
        <label key={o}><input type="checkbox" checked={value.includes(o)} onChange={() => onChange(value.includes(o) ? value.filter((x) => x !== o) : [...value, o])} />{label ? label(o) : o}</label>
      ))}
    </div>
  );
}

export function Doctor({ q }: { q: URLSearchParams }) {
  const { s, run } = useDemo();
  const [pick, setPick] = useState(1);
  const t = s.doctor == null ? undefined : find(s, s.doctor);
  if (!t) {
    return (
      <div style={{ maxWidth: 520, margin: "40px auto" }} className="panel">
        <h1 style={{ fontSize: "1.6rem" }}>Doctor side</h1>
        <p className="mute">Sign in as one of the demo physiotherapists, or register as a new one.</p>
        <label htmlFor="acc">Demo account</label>
        <select id="acc" value={pick} onChange={(e) => setPick(Number(e.target.value))}>
          {s.therapists.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.status === "active" ? (listed(x) ? "listed" : "no active plan") : x.status})</option>)}
        </select>
        <div className="row" style={{ marginTop: 14 }}>
          <button className="btn" onClick={() => run((d) => { d.doctor = pick; })}>Sign in (demo)</button>
          <Link to="/doctor/register" className="btn o">Register as a new therapist</Link>
        </div>
        <p className="mute sm">Tip: “Imran Shah” is approved but has no plan yet, so you can try buying one. “Bilal Ahmed” has 3 days left.</p>
      </div>
    );
  }
  const tab = q.get("tab") ?? "dashboard";
  return (
    <>
      <div className="top2" style={{ alignItems: "center", marginTop: 18 }}>
        <div><h1 style={{ fontSize: "1.7rem", margin: 0 }}>{t.name}</h1><span className="mute sm">{t.qual} · {t.status === "active" ? "Approved" : t.status}</span></div>
        <button className="ghost" onClick={() => run((d) => { d.doctor = null; })}>Sign out</button>
      </div>
      <nav className="sub">
        {[["dashboard", "Dashboard"], ["plan", "Plan and billing"], ["profile", "My profile"]].map(([k, v]) => <Link key={k} to={`/doctor?tab=${k}`} className={tab === k ? "on" : ""}>{v}</Link>)}
      </nav>
      {t.status === "pending" && <div className="al w"><b>Waiting for verification.</b> The admin is checking your documents. Open the Admin tab and approve this account to continue the story.</div>}
      {t.status === "rejected" && <div className="al e"><b>Application rejected:</b> {t.rejectReason}</div>}
      {t.status === "suspended" && <div className="al e"><b>Your profile is suspended</b> after a report. Contact the admin.</div>}
      {tab === "plan" ? <Plan t={t} /> : tab === "profile" ? <ProfileForm key={t.id} t={t} /> : <Dashboard t={t} />}
    </>
  );
}

function why(t: Therapist) {
  if (t.status !== "active") return `your account is ${t.status}`;
  const p = planState(t);
  return p === "none" ? "you have no plan yet" : p === "expired" ? "your plan ran out of days" : p === "exhausted" ? "your plan ran out of clicks" : "";
}

function Dashboard({ t }: { t: Therapist }) {
  const { s, run, say } = useDemo();
  const leads = s.leads.filter((l) => l.tid === t.id && l.st !== "blocked").slice().reverse();
  const bonus = t.bonus && t.bonus.days > 0 ? t.bonus.left : 0;
  return (
    <>
      {listed(t) ? <div className="al">✓ You are listed and patients can find you.</div> : <div className="al e"><b>You are hidden from patients</b> because {why(t)}. <Link to="/doctor?tab=plan">Go to Plan and billing</Link>.</div>}
      <div className="stats">
        <div className="panel"><span className="mute sm">Clicks left</span><b>{t.plan?.left ?? 0}{t.plan ? ` of ${t.plan.total}` : ""}</b>{t.plan && <div className="bar"><i style={{ width: `${(t.plan.left / t.plan.total) * 100}%` }} /></div>}<span className="sm">Plan ends at days OR clicks, whichever is first</span></div>
        <div className="panel"><span className="mute sm">Bonus connects</span><b>{bonus}</b><span className="sm">Used before plan clicks when they expire first</span></div>
        <div className="panel"><span className="mute sm">Days left</span><b>{t.plan?.days ?? 0}</b><span className="sm">{t.plan ? t.plan.name : "No plan"}</span></div>
        <div className="panel"><span className="mute sm">Average reply time</span><b>{t.resp ? `${t.resp} min` : "New"}</b><span className="sm">{t.rate != null ? `${t.rate}% reply rate` : "No data yet"}</span></div>
        <div className="panel"><span className="mute sm">Rating</span><b style={{ fontSize: "1.1rem" }}><Rating t={t} /></b><span className="sm">{avgRating(t) ? "From real contacts" : ""}</span></div>
      </div>
      <div className="panel">
        <h2>Patient leads</h2>
        <p className="mute sm">1 patient contact = 1 click. No commission on your treatment fees. Reply quickly: your average reply time is shown to patients.</p>
        {leads.length === 0 ? <p className="mute">No leads yet. Open the Patient tab and contact this therapist, or use the demo controls below.</p> : (
          <div className="tbl"><table><thead><tr><th>Condition</th><th>When</th><th>Counted</th><th>Status</th><th /></tr></thead><tbody>
            {leads.map((l) => (
              <tr key={l.id}><td>{l.cond}</td><td>{ago(l.at)}</td>
                <td>{l.bill ? "1 click" : <span className="mute">{l.reason === "admin_refund" ? "Refunded by admin" : "Repeat tap: free"}</span>}</td>
                <td>{l.st === "replied" ? `Replied${l.mins ? ` in ${l.mins} min` : ""}` : "Waiting for reply"}</td>
                <td>{l.st === "sent" && <button className="btn s" onClick={() => { run((d) => markReplied(d, l.id, 3 + Math.floor(Math.random() * 25))); say("Marked as replied. Your average reply time was updated."); }}>I replied</button>}</td></tr>
            ))}
          </tbody></table></div>
        )}
      </div>
      <div className="panel" style={{ marginTop: 14, borderStyle: "dashed" }}>
        <h3>Demo controls <span className="bd w">demo only</span></h3>
        <p className="mute sm">These buttons only exist in the demo, to show the story quickly.</p>
        <div className="row">
          <button className="btn o s" onClick={() => { const n = run((d) => simulateContacts(d, t.id, 5)); say(n ? `${n} patients contacted you` : "Nothing happened: you are not listed", !n); }}>+5 patient contacts</button>
          <button className="btn o s" onClick={() => { const n = run((d) => simulateContacts(d, t.id, 30)); say(n ? `${n} patients contacted you` : "Nothing happened: you are not listed", !n); }}>Use up all clicks</button>
          <button className="btn o s" onClick={() => { run((d) => advanceDays(d, 30)); say("Time moved forward by 30 days"); }}>Move time forward 30 days</button>
        </div>
      </div>
    </>
  );
}

function Plan({ t }: { t: Therapist }) {
  const { s, run, say } = useDemo();
  const [method, setMethod] = useState("JazzCash"), [proof, setProof] = useState(""), [code, setCode] = useState("");
  const pay = s.payments.filter((p) => p.tid === t.id), waiting = pay.some((p) => p.st === "pending");
  const res = (r: Ok | Err) => say(r.ok ? r.message : r.error, !r.ok);
  return (
    <div className="list" style={{ margin: "10px 0" }}>
      <div className="panel">
        <h2>Your plan</h2>
        {t.plan ? <p>{t.plan.name}: <b>{t.plan.left}</b> of {t.plan.total} clicks left · <b>{t.plan.days}</b> days left · {planState(t) === "active" ? <span className="bd">Active</span> : <span className="bd e">{planState(t)}</span>}</p> : <p className="mute">No plan yet. Buy one below to appear in patient search.</p>}
        <p className="mute sm" style={{ margin: 0 }}>Total clicks you can receive now: {clicksLeft(t)}. A plan ends when the days OR the clicks run out, whichever comes first.</p>
      </div>
      <div className="panel">
        <h2>Buy or renew: {PLAN.name}</h2>
        <p><b>{rs(PLAN.price)}</b> · {PLAN.total} patient contacts · {PLAN.days} days · no commission on your fees</p>
        {waiting ? <div className="al w">Payment proof sent. Waiting for the admin to confirm (use the Admin tab).</div> : t.status !== "active" ? <div className="al w">Your account must be approved before you can buy a plan.</div> : (
          <div className="grid">
            <div><label htmlFor="pm">Payment method</label><select id="pm" value={method} onChange={(e) => setMethod(e.target.value)}>{["JazzCash", "Easypaisa", "Bank transfer"].map((m) => <option key={m}>{m}</option>)}</select></div>
            <div><label htmlFor="pf">Payment screenshot</label><input id="pf" type="file" accept="image/*,.pdf" onChange={(e) => setProof(e.target.files?.[0]?.name ?? "")} /></div>
            <button className="btn" onClick={() => res(run((d) => requestPayment(d, t.id, method, proof)))}>Send payment proof</button>
          </div>
        )}
      </div>
      <div className="panel">
        <h2>Promotions</h2>
        <div className="top2" style={{ alignItems: "center", padding: "6px 0" }}>
          <div><b>{TRIAL.name}</b><div className="mute sm">{TRIAL_MIN_EXP}+ years of experience and verified credentials · {TRIAL.total} clicks for {TRIAL.days} days · once only</div></div>
          <button className="btn s" onClick={() => res(run((d) => claimTrial(d, t.id)))}>Claim</button>
        </div>
        <div className="grid" style={{ marginTop: 8 }}>
          <div><label htmlFor="pc">Promo code (try {BONUS_CODE.code})</label><input id="pc" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Enter code" /></div>
          <button className="btn o" onClick={() => { res(run((d) => redeemCode(d, t.id, code))); setCode(""); }}>Redeem code</button>
        </div>
      </div>
      <div className="panel tbl">
        <h2>Payment history</h2>
        {pay.length === 0 ? <p className="mute">No payments yet.</p> : <table><thead><tr><th>When</th><th>Amount</th><th>Method</th><th>Proof</th><th>Status</th></tr></thead><tbody>{pay.map((p) => <tr key={p.id}><td>{ago(p.at)}</td><td>{rs(p.amount)}</td><td>{p.method}</td><td>{p.proof}</td><td><span className={"bd" + (p.st === "confirmed" ? "" : p.st === "pending" ? " w" : " e")}>{p.st}</span></td></tr>)}</tbody></table>}
      </div>
    </div>
  );
}

function ProfileForm({ t }: { t: Therapist }) {
  const { run, say } = useDemo();
  const [f, setF] = useState({ headline: t.headline, bio: t.bio, feeMin: t.feeMin, feeMax: t.feeMax, modes: t.modes, areas: t.areas, conds: t.conds, hours: t.hours, whatsapp: t.whatsapp });
  return (
    <div className="panel" style={{ margin: "10px 0" }}>
      <h2>My public profile</h2>
      <p className="mute sm">What patients see. Your CNIC and documents are never shown.</p>
      <div className="grid">
        <div><label htmlFor="hl">Headline</label><input id="hl" value={f.headline} onChange={(e) => setF({ ...f, headline: e.target.value })} /></div>
        <div><label htmlFor="fmn">Fee from (Rs)</label><input id="fmn" type="number" value={f.feeMin} onChange={(e) => setF({ ...f, feeMin: Number(e.target.value) })} /></div>
        <div><label htmlFor="fmx">Fee to (Rs)</label><input id="fmx" type="number" value={f.feeMax} onChange={(e) => setF({ ...f, feeMax: Number(e.target.value) })} /></div>
        <div><label htmlFor="wa">WhatsApp number</label><input id="wa" value={f.whatsapp} onChange={(e) => setF({ ...f, whatsapp: e.target.value })} /></div>
      </div>
      <label htmlFor="bio" style={{ marginTop: 12 }}>About you</label><textarea id="bio" value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} />
      <label htmlFor="hr" style={{ marginTop: 12 }}>Working hours</label><input id="hr" value={f.hours} onChange={(e) => setF({ ...f, hours: e.target.value })} />
      <h3 style={{ marginTop: 16 }}>Services</h3><Checks options={MODES} value={f.modes} onChange={(modes) => setF({ ...f, modes })} label={(m) => MODE_LABEL[m]} />
      <h3 style={{ marginTop: 16 }}>Areas you visit</h3><Checks options={AREAS} value={f.areas} onChange={(areas) => setF({ ...f, areas })} />
      <h3 style={{ marginTop: 16 }}>Conditions you treat</h3><Checks options={ALL_CONDITIONS} value={f.conds} onChange={(conds) => setF({ ...f, conds })} />
      <div className="row" style={{ marginTop: 18 }}>
        <button className="btn" onClick={() => { const r = run((d) => saveProfile(d, t.id, f)); say(r.ok ? r.message : r.error, !r.ok); }}>Save profile</button>
        {listed(t) && <Link to={`/therapist/${t.id}`} className="btn o">View as a patient</Link>}
      </div>
    </div>
  );
}

export function Register() {
  const { run, say } = useDemo();
  const [f, setF] = useState({ name: "", father: "", gender: "male" as "male" | "female", qual: "DPT", exp: 2, headline: "", feeMin: 1500, feeMax: 2500, whatsapp: "", modes: ["home_visit"] as Mode[], areas: [] as string[], conds: [] as string[] });
  const [docs, setDocs] = useState<Record<string, string>>({});
  const [err, setErr] = useState("");
  const upd = (p: Partial<typeof f>) => setF({ ...f, ...p });
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!f.name.trim() || !f.father.trim() || !f.whatsapp.trim()) return setErr("Please fill in your name, father’s name and WhatsApp number.");
    if (f.feeMax < f.feeMin) return setErr("Maximum fee must be at least the minimum fee.");
    if (!f.modes.length || !f.areas.length || !f.conds.length) return setErr("Choose at least one service, area and condition.");
    if (!docs.degree || !docs.cnic) return setErr("Please attach your degree and your CNIC.");
    run((d) => registerTherapist(d, { ...f, docs: Object.values(docs).filter(Boolean) }));
    say("Application sent. The admin will verify your documents."); go("/doctor");
  }
  return (
    <form className="panel" onSubmit={submit} style={{ margin: "20px 0" }}>
      <h1 style={{ fontSize: "1.6rem" }}>Register as a physiotherapist</h1>
      <p className="mute">Registration is free. You pay only for a plan after you are verified.</p>
      <div className="grid">
        <div><label htmlFor="n">Full name</label><input id="n" value={f.name} onChange={(e) => upd({ name: e.target.value })} /></div>
        <div><label htmlFor="fa">Father’s name</label><input id="fa" value={f.father} onChange={(e) => upd({ father: e.target.value })} /></div>
        <div><label htmlFor="g">Gender</label><select id="g" value={f.gender} onChange={(e) => upd({ gender: e.target.value as "male" | "female" })}><option value="male">Male</option><option value="female">Female</option></select></div>
        <div><label htmlFor="q">Qualification</label><input id="q" value={f.qual} onChange={(e) => upd({ qual: e.target.value })} /></div>
        <div><label htmlFor="e">Years of experience</label><input id="e" type="number" min={0} value={f.exp} onChange={(e) => upd({ exp: Number(e.target.value) })} /></div>
        <div><label htmlFor="w">WhatsApp number</label><input id="w" value={f.whatsapp} onChange={(e) => upd({ whatsapp: e.target.value })} placeholder="0300 1234567" /></div>
        <div><label htmlFor="mn">Fee from (Rs)</label><input id="mn" type="number" value={f.feeMin} onChange={(e) => upd({ feeMin: Number(e.target.value) })} /></div>
        <div><label htmlFor="mx">Fee to (Rs)</label><input id="mx" type="number" value={f.feeMax} onChange={(e) => upd({ feeMax: Number(e.target.value) })} /></div>
      </div>
      <label htmlFor="h" style={{ marginTop: 12 }}>Short headline</label><input id="h" value={f.headline} onChange={(e) => upd({ headline: e.target.value })} placeholder="e.g. Back pain and posture specialist" />
      <h3 style={{ marginTop: 16 }}>Services</h3><Checks options={MODES} value={f.modes} onChange={(modes) => upd({ modes })} label={(m) => MODE_LABEL[m]} />
      <h3 style={{ marginTop: 16 }}>Areas you visit</h3><Checks options={AREAS} value={f.areas} onChange={(areas) => upd({ areas })} />
      <h3 style={{ marginTop: 16 }}>Conditions you treat</h3><Checks options={ALL_CONDITIONS} value={f.conds} onChange={(conds) => upd({ conds })} />
      <h3 style={{ marginTop: 16 }}>Documents (kept private)</h3>
      <div className="grid">
        {[["degree", "Degree certificate"], ["cnic", "CNIC (front and back)"], ["license", "Registration / licence (optional)"]].map(([k, l]) => (
          <div key={k}><label htmlFor={"d" + k}>{l}</label><input id={"d" + k} type="file" accept="image/*,.pdf" onChange={(e) => setDocs({ ...docs, [k as string]: e.target.files?.[0]?.name ?? "" })} /></div>
        ))}
      </div>
      {err && <div className="al e" role="alert">{err}</div>}
      <div className="row" style={{ marginTop: 18 }}><button className="btn" type="submit">Submit application</button><Link to="/doctor" className="btn o">Cancel</Link></div>
    </form>
  );
}
