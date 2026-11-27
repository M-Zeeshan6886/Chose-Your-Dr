import { useState } from "react";
import { AREAS, CITY, CONDITIONS, DAYS, LIMIT, MODE_LABEL } from "./demo/data";
import { find, newDay, reportTherapist, search, submitReview } from "./demo/logic";
import type { Filters } from "./demo/types";
import { Link, go } from "./router";
import { useDemo } from "./store";
import { Badges, ContactButtons, Modal, Pager, Rating, TherapistCard, ago, feeText } from "./ui";

const SORTS: [string, string][] = [["recommended", "Recommended"], ["experience", "Most experienced"], ["fee", "Lowest fee"], ["response", "Fastest reply"], ["rating", "Best rated"]];
const store = (k: string, v?: string) => { try { if (v === undefined) return localStorage.getItem(k) ?? ""; localStorage.setItem(k, v); } catch { /* ignore */ } return ""; };

export function SearchForm({ initial }: { initial: Partial<Filters> }) {
  const [f, setF] = useState<Filters>({ area: "", cond: "", mode: "", fee: "", sort: "recommended", ...initial });
  const set = (k: keyof Filters, v: string) => setF({ ...f, [k]: v });
  function submit(e: React.FormEvent) {
    e.preventDefault();
    store("cyd_cond", f.cond); store("cyd_loc", JSON.stringify({ area: f.area }));
    const q = new URLSearchParams(Object.entries(f).filter(([, v]) => v));
    go("/therapists?" + q.toString());
  }
  return (
    <form className="panel" onSubmit={submit} aria-label="Find a physiotherapist">
      <div className="grid">
        <div><label>City</label><select disabled><option>{CITY}</option></select></div>
        <div><label htmlFor="fa">Area</label><select id="fa" value={f.area} onChange={(e) => set("area", e.target.value)}><option value="">Any area</option>{AREAS.map((a) => <option key={a}>{a}</option>)}</select></div>
        <div><label htmlFor="fc">Condition</label><select id="fc" value={f.cond} onChange={(e) => set("cond", e.target.value)}><option value="">Any condition</option>{CONDITIONS.map((g) => <optgroup key={g.cat} label={g.cat}>{g.items.map((i) => <option key={i}>{i}</option>)}</optgroup>)}</select></div>
        <div><label htmlFor="fm">Service</label><select id="fm" value={f.mode} onChange={(e) => set("mode", e.target.value)}><option value="">Any service</option>{Object.entries(MODE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <div><label htmlFor="ff">Max fee per session</label><select id="ff" value={f.fee} onChange={(e) => set("fee", e.target.value)}><option value="">Any fee</option>{[2000, 3000, 4000].map((n) => <option key={n} value={n}>Up to Rs {n.toLocaleString("en-PK")}</option>)}</select></div>
        <button className="btn" type="submit">Find physiotherapists</button>
      </div>
    </form>
  );
}

function LocationPopup() {
  const [open, setOpen] = useState(() => !store("cyd_loc") && !sessionStorage.getItem("cyd_skip"));
  const [area, setArea] = useState("");
  if (!open) return null;
  return (
    <Modal onClose={() => { sessionStorage.setItem("cyd_skip", "1"); setOpen(false); }}>
      <h2>Where do you need a physiotherapist?</h2>
      <p className="mute">We will show physiotherapists who cover your area.</p>
      <label>City</label><select disabled><option>{CITY}</option></select>
      <label htmlFor="pa" style={{ marginTop: 10 }}>Area</label>
      <select id="pa" value={area} onChange={(e) => setArea(e.target.value)}><option value="">Select your area</option>{AREAS.map((a) => <option key={a}>{a}</option>)}</select>
      <div className="row" style={{ marginTop: 16 }}>
        <button className="btn" disabled={!area} onClick={() => { store("cyd_loc", JSON.stringify({ area })); setOpen(false); go("/therapists?area=" + encodeURIComponent(area)); }}>Show physiotherapists</button>
        <button className="btn o" onClick={() => { sessionStorage.setItem("cyd_skip", "1"); setOpen(false); }}>Skip</button>
      </div>
    </Modal>
  );
}

export function Home() {
  return (
    <>
      <LocationPopup />
      <section className="hero">
        <h1>Your care. Your choice.</h1>
        <p className="mute" style={{ maxWidth: "58ch", margin: 0 }}>Find a physiotherapist near you, check their credentials, compare experience and fees, then contact the one you prefer directly on WhatsApp. No call centre. No assigned therapist. Free for patients.</p>
        <div className="trust"><span>Verified credentials</span><span>Direct WhatsApp contact</span><span>No commission</span><span>Free for patients</span></div>
        <div style={{ marginTop: 16 }}><SearchForm initial={{}} /></div>
      </section>
      <h2>Browse by condition</h2>
      <div className="chips">
        {["Back Pain", "Neck Pain", "Knee OA", "Stroke", "Frozen Shoulder", "Sciatica", "Post-operative", "Pediatric physiotherapy"].map((c) => <Link key={c} className="chip" to={"/therapists?cond=" + encodeURIComponent(c)}>{c}</Link>)}
      </div>
      <h2 style={{ marginTop: 28 }}>How it works</h2>
      <div className="steps">
        <div className="panel"><b>1. Search</b><div className="mute sm">Pick your area and condition.</div></div>
        <div className="panel"><b>2. Compare</b><div className="mute sm">Verified badges, experience, fees, reply time and reviews.</div></div>
        <div className="panel"><b>3. Choose</b><div className="mute sm">Tap WhatsApp. You and the therapist agree the time and fee directly.</div></div>
      </div>
    </>
  );
}

export function Results({ q }: { q: URLSearchParams }) {
  const { s } = useDemo();
  const f: Filters = { area: q.get("area") ?? "", cond: q.get("cond") ?? "", mode: q.get("mode") ?? "", fee: q.get("fee") ?? "", sort: q.get("sort") ?? "recommended" };
  const all = search(s, f), per = 6, pages = Math.max(1, Math.ceil(all.length / per));
  const page = Math.min(pages, Math.max(1, Number(q.get("page")) || 1));
  const href = (over: Record<string, string | number>) => "/therapists?" + new URLSearchParams(Object.entries({ ...f, page: 1, ...over }).filter(([, v]) => v !== "" && v !== undefined).map(([k, v]) => [k, String(v)])).toString();
  return (
    <>
      <h1 style={{ fontSize: "1.8rem", marginTop: 22 }}>Physiotherapists</h1>
      <SearchForm key={q.toString()} initial={f} />
      <div className="top2" style={{ alignItems: "center", margin: "16px 0 4px" }}>
        <b>{all.length} physiotherapist{all.length === 1 ? "" : "s"} found</b>
        <span className="chips sm">{SORTS.map(([k, v]) => <Link key={k} to={href({ sort: k })} className={"chip" + (f.sort === k ? "" : " off")}>{v}</Link>)}</span>
      </div>
      <p className="mute sm">Order never depends on payment. You have contacted <b>{s.me.used} of {LIMIT}</b> physiotherapists today.</p>
      {all.length === 0 ? (
        <div className="panel empty"><h3>No physiotherapists match yet</h3><p className="mute">Try another area, remove the fee limit, or choose “Any condition”.</p><Link to="/therapists" className="btn">Clear all filters</Link></div>
      ) : (
        <div className="list">{all.slice((page - 1) * per, page * per).map((t) => <TherapistCard key={t.id} t={t} />)}</div>
      )}
      <Pager page={page} pages={pages} to={(p) => href({ page: p })} />
    </>
  );
}

function ReportModal({ tid, onClose }: { tid: number; onClose: () => void }) {
  const { run, say } = useDemo();
  const [reason, setReason] = useState("Misleading profile"), [details, setDetails] = useState("");
  return (
    <Modal onClose={onClose}>
      <h2>Report this profile</h2>
      <p className="mute sm">Tell us what is wrong. The admin reviews every report.</p>
      <label htmlFor="rr">Reason</label>
      <select id="rr" value={reason} onChange={(e) => setReason(e.target.value)}>{["Misleading profile", "Fake credentials", "Misconduct", "Overcharging", "Other"].map((r) => <option key={r}>{r}</option>)}</select>
      <label htmlFor="rd" style={{ marginTop: 10 }}>Details</label>
      <textarea id="rd" value={details} onChange={(e) => setDetails(e.target.value)} />
      <div className="row" style={{ marginTop: 14 }}>
        <button className="btn" onClick={() => { run((d) => reportTherapist(d, tid, reason, details || "No details given")); say("Thank you. The admin will review this report."); onClose(); }}>Send report</button>
        <button className="btn o" onClick={onClose}>Cancel</button>
      </div>
    </Modal>
  );
}

export function Profile({ id }: { id: number }) {
  const { s } = useDemo();
  const [rep, setRep] = useState(false);
  const t = find(s, id);
  if (!t || (t.status !== "active")) return <div className="panel empty" style={{ marginTop: 40 }}><h2>Profile not available</h2><p className="mute">This physiotherapist is not available.</p><Link to="/therapists" className="btn">Find a physiotherapist</Link></div>;
  const shown = t;
  return (
    <>
      <p style={{ marginTop: 18 }}><Link to="/therapists">← Back to results</Link></p>
      <div className="two">
        <div className="list" style={{ margin: 0 }}>
          <section className="panel">
            <h1 style={{ fontSize: "1.9rem" }}>{shown.name}</h1>
            <div className="mute">{shown.qual} · {shown.headline}</div>
            <div style={{ marginTop: 10 }}><Badges t={shown} /></div>
            <div className="stats">
              <div className="panel"><span className="mute sm">Experience</span><b>{shown.exp} years</b></div>
              <div className="panel"><span className="mute sm">Fee per session</span><b style={{ fontSize: "1.1rem" }}>{feeText(shown)}</b></div>
              <div className="panel"><span className="mute sm">Reply time</span><b>{shown.resp ? `~${shown.resp} min` : "New"}</b></div>
              <div className="panel"><span className="mute sm">Rating</span><b style={{ fontSize: "1.1rem" }}><Rating t={shown} /></b></div>
            </div>
            {shown.rate != null && <p className="mute sm" style={{ margin: 0 }}>Replies to {shown.rate}% of patients</p>}
          </section>
          <section className="panel"><h2>About</h2><p style={{ margin: 0 }}>{shown.bio}</p></section>
          <section className="panel"><h2>Treats</h2><div className="chips">{shown.conds.map((c) => <span key={c} className="chip">{c}</span>)}</div></section>
          <section className="panel">
            <h2>Services and areas</h2>
            <p><b>{shown.modes.map((m) => MODE_LABEL[m]).join(" · ")}</b></p>
            <p className="mute">Visits: {shown.areas.join(", ")}</p>
            {shown.clinic && <p className="mute">Clinic: {shown.clinic}</p>}
            <p className="mute" style={{ margin: 0 }}>Hours: {shown.hours} ({DAYS.length} days a week)</p>
          </section>
          <section className="panel">
            <h2>Patient reviews</h2>
            {shown.reviews.length === 0 && <p className="mute">No reviews yet.</p>}
            {shown.reviews.map((r, i) => <div key={i} style={{ padding: "8px 0", borderBottom: "1px solid var(--line)" }}><b style={{ color: "var(--warn)" }}>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</b> <span className="mute sm">{r.by} · {ago(r.at)}</span><div>{r.comment}</div></div>)}
          </section>
        </div>
        <aside className="panel" style={{ position: "sticky", top: 70 }}>
          <h2>Contact {shown.name.split(" ")[0]}</h2>
          <p className="mute sm">Talk to the physiotherapist directly. Agree the visit time and fee between you. It is free for you.</p>
          <ContactButtons t={shown} />
          <p className="mute sm" style={{ marginTop: 14 }}>You can contact up to {LIMIT} physiotherapists per day.</p>
          <button className="ghost" onClick={() => setRep(true)}>Report this profile</button>
        </aside>
      </div>
      {rep && <ReportModal tid={shown.id} onClose={() => setRep(false)} />}
    </>
  );
}

function ReviewModal({ leadId, name, onClose }: { leadId: number; name: string; onClose: () => void }) {
  const { run, say } = useDemo();
  const [stars, setStars] = useState(0), [text, setText] = useState("");
  return (
    <Modal onClose={onClose}>
      <h2>Rate {name}</h2>
      <div className="stars" role="radiogroup" aria-label="Rating">{[1, 2, 3, 4, 5].map((n) => <button key={n} aria-label={`${n} stars`} onClick={() => setStars(n)}>{n <= stars ? "★" : "☆"}</button>)}</div>
      <label htmlFor="rv" style={{ marginTop: 8 }}>Your comment</label>
      <textarea id="rv" value={text} onChange={(e) => setText(e.target.value)} placeholder="How was your experience?" />
      <div className="row" style={{ marginTop: 14 }}>
        <button className="btn" disabled={!stars} onClick={() => { run((d) => submitReview(d, leadId, stars, text || "No comment")); say("Thank you for your review!"); onClose(); }}>Submit review</button>
        <button className="btn o" onClick={onClose}>Cancel</button>
      </div>
    </Modal>
  );
}

export function MyContacts() {
  const { s, run, say } = useDemo();
  const [rv, setRv] = useState<{ id: number; name: string } | null>(null);
  const mine = s.leads.filter((l) => l.mine).slice().reverse();
  return (
    <>
      <h1 style={{ fontSize: "1.8rem", marginTop: 22 }}>My contacts</h1>
      <div className="panel">
        <div className="top2" style={{ alignItems: "center" }}>
          <div>Contacted today: <b>{s.me.used} of {LIMIT}</b> · Phone check: <b>{s.me.phone ? "done" : "not yet"}</b></div>
          <button className="btn o s" onClick={() => { run((d) => newDay(d)); say("It is a new day: your daily limit is reset"); }}>Pretend it is tomorrow</button>
        </div>
        <p className="mute sm" style={{ marginBottom: 0 }}>You can review a physiotherapist only after you contacted them, so reviews are real.</p>
      </div>
      {mine.length === 0 ? <div className="panel empty" style={{ marginTop: 14 }}><p className="mute">No contacts yet.</p><Link to="/therapists" className="btn">Find a physiotherapist</Link></div> : (
        <div className="panel tbl" style={{ marginTop: 14 }}>
          <table><thead><tr><th>Physiotherapist</th><th>When</th><th>How</th><th>Status</th><th /></tr></thead><tbody>
            {mine.map((l) => { const t = find(s, l.tid); return (
              <tr key={l.id}>
                <td>{t ? <Link to={`/therapist/${t.id}`}>{t.name}</Link> : "?"}</td><td>{ago(l.at)}</td><td>{l.ch === "call" ? "Call" : "WhatsApp"}</td>
                <td>{l.st === "blocked" ? <span className="bd e">Blocked: daily limit</span> : l.st === "replied" ? <span className="bd">Replied</span> : <span className="bd w">Waiting for reply</span>}</td>
                <td>{l.st !== "blocked" && (l.reviewed ? <span className="mute sm">Reviewed ✓</span> : <button className="btn s" onClick={() => t && setRv({ id: l.id, name: t.name })}>Write a review</button>)}</td>
              </tr>); })}
          </tbody></table>
        </div>
      )}
      {rv && <ReviewModal leadId={rv.id} name={rv.name} onClose={() => setRv(null)} />}
    </>
  );
}

