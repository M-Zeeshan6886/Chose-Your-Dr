import { useState } from "react";
import { approveTherapist, clicksLeft, confirmPayment, find, giftBonus, listed, planState, refundClick, rejectTherapist, resolveReport, setSuspended, stats, type Err, type Ok } from "./demo/logic";
import type { Therapist } from "./demo/types";
import { Link } from "./router";
import { useDemo } from "./store";
import { Modal, ago, rs } from "./ui";

const TABS: [string, string][] = [["overview", "Overview"], ["verify", "Verification"], ["payments", "Payments"], ["therapists", "Therapists"], ["leads", "Leads"], ["reports", "Reports"]];

export function Admin({ q }: { q: URLSearchParams }) {
  const { s } = useDemo();
  const tab = q.get("tab") ?? "overview", st = stats(s);
  const badge: Record<string, number> = { verify: st.pending, payments: st.waiting, reports: st.openReports };
  return (
    <>
      <h1 style={{ fontSize: "1.7rem", marginTop: 20 }}>Admin panel</h1>
      <nav className="sub">{TABS.map(([k, v]) => <Link key={k} to={`/admin?tab=${k}`} className={tab === k ? "on" : ""}>{v}{badge[k] ? ` (${badge[k]})` : ""}</Link>)}</nav>
      {tab === "verify" ? <Verify /> : tab === "payments" ? <Payments /> : tab === "therapists" ? <Therapists /> : tab === "leads" ? <Leads /> : tab === "reports" ? <Reports /> : <Overview />}
    </>
  );
}

function Overview() {
  const { s } = useDemo();
  const st = stats(s);
  return (
    <>
      <div className="stats">
        {[["Listed therapists", st.listed], ["Waiting for verification", st.pending], ["Leads (patient contacts)", st.leads], ["Billable clicks used", st.billable], ["Revenue confirmed", rs(st.revenue)], ["Payments to confirm", st.waiting], ["Open reports", st.openReports]].map(([l, v]) => <div key={l} className="panel"><span className="mute sm">{l}</span><b>{v}</b></div>)}
      </div>
      <div className="panel"><h2>Recent activity</h2>{s.log.slice(0, 12).map((l, i) => <div key={i} style={{ padding: "5px 0", borderBottom: "1px solid var(--line)" }}><span className="mute sm">{ago(l.at)}</span> · {l.text}</div>)}</div>
    </>
  );
}

function Verify() {
  const { s, run, say } = useDemo();
  const res = (r: Ok | Err) => say(r.ok ? r.message : r.error, !r.ok);
  const [view, setView] = useState<string | null>(null);
  const [reg, setReg] = useState<Record<number, boolean>>({}), [exp, setExp] = useState<Record<number, boolean>>({}), [why, setWhy] = useState<Record<number, string>>({});
  const pend = s.therapists.filter((t) => t.status === "pending");
  return (
    <div className="list" style={{ margin: "10px 0" }}>
      {pend.length === 0 && <div className="panel empty"><p className="mute">Nobody is waiting for verification. Register a new therapist from the Doctor tab to see one here.</p></div>}
      {pend.map((t) => (
        <div key={t.id} className="panel">
          <div className="top2"><div><h3>{t.name}</h3><div className="mute sm">{t.qual} · {t.exp} years · {t.areas.join(", ")} · {t.modes.length} service(s)</div><div className="mute sm">Father: {t.father} · WhatsApp {t.whatsapp}</div></div>
            {t.exp >= 5 && <span className="bd">Eligible for first month free</span>}</div>
          <div className="row" style={{ margin: "10px 0" }}>{t.docs.map((d) => <button key={d.name} className="chip off" onClick={() => setView(d.name)}>📄 {d.name}</button>)}</div>
          <div className="chk"><label><input type="checkbox" checked={!!reg[t.id]} onChange={(e) => setReg({ ...reg, [t.id]: e.target.checked })} />Registration and degree checked</label><label><input type="checkbox" checked={!!exp[t.id]} onChange={(e) => setExp({ ...exp, [t.id]: e.target.checked })} />Experience checked</label></div>
          <div className="grid" style={{ marginTop: 12 }}>
            <button className="btn" onClick={() => res(run((d) => approveTherapist(d, t.id, !!reg[t.id], !!exp[t.id])))}>Approve</button>
            <input aria-label="Rejection reason" placeholder="Reason, if rejecting" value={why[t.id] ?? ""} onChange={(e) => setWhy({ ...why, [t.id]: e.target.value })} />
            <button className="btn red" onClick={() => res(run((d) => rejectTherapist(d, t.id, why[t.id] ?? "")))}>Reject</button>
          </div>
          <p className="mute sm" style={{ marginBottom: 0 }}>Approved therapists are still hidden until they buy a plan or claim a promotion.</p>
        </div>
      ))}
      {view && <Modal onClose={() => setView(null)}><h2>{view}</h2><div className="al w">Demo: in the live app the uploaded file opens here. Only the admin can see documents and CNIC.</div><button className="btn" onClick={() => setView(null)}>Close</button></Modal>}
    </div>
  );
}

function Payments() {
  const { s, run, say } = useDemo();
  const res = (r: Ok | Err) => say(r.ok ? r.message : r.error, !r.ok);
  const pend = s.payments.filter((p) => p.st === "pending"), done = s.payments.filter((p) => p.st !== "pending");
  return (
    <>
      <div className="panel" style={{ marginTop: 10 }}>
        <h2>Payments to confirm</h2>
        {pend.length === 0 ? <p className="mute">Nothing waiting. In the Doctor tab, open Plan and billing and send a payment proof.</p> : pend.map((p) => (
          <div key={p.id} className="top2" style={{ padding: "10px 0", borderBottom: "1px solid var(--line)", alignItems: "center" }}>
            <div><b>{find(s, p.tid)?.name}</b> sent {rs(p.amount)} by {p.method}<div className="mute sm">Screenshot: {p.proof} · {ago(p.at)}</div></div>
            <div className="row"><button className="btn s" onClick={() => res(run((d) => confirmPayment(d, p.id, true)))}>Confirm: activate plan</button><button className="btn red s" onClick={() => res(run((d) => confirmPayment(d, p.id, false)))}>Reject</button></div>
          </div>
        ))}
      </div>
      <div className="panel tbl" style={{ marginTop: 14 }}><h2>History</h2>
        {done.length === 0 ? <p className="mute">No history yet.</p> : <table><thead><tr><th>Therapist</th><th>Amount</th><th>Method</th><th>Status</th><th>When</th></tr></thead><tbody>{done.map((p) => <tr key={p.id}><td>{find(s, p.tid)?.name}</td><td>{rs(p.amount)}</td><td>{p.method}</td><td><span className={"bd" + (p.st === "confirmed" ? "" : " e")}>{p.st}</span></td><td>{ago(p.at)}</td></tr>)}</tbody></table>}
      </div>
    </>
  );
}

function statusChip(t: Therapist) {
  if (t.status !== "active") return <span className={"bd" + (t.status === "pending" ? " w" : " e")}>{t.status}</span>;
  if (listed(t)) return <span className="bd">Listed</span>;
  return <span className="bd e">Hidden: {planState(t)}</span>;
}

function Therapists() {
  const { s, run, say } = useDemo();
  return (
    <div className="panel tbl" style={{ marginTop: 10 }}>
      <table><thead><tr><th>Therapist</th><th>Status</th><th>Clicks left</th><th>Days left</th><th>Experience</th><th /></tr></thead><tbody>
        {s.therapists.map((t) => (
          <tr key={t.id}>
            <td><b>{t.name}</b><div className="mute sm">{t.qual}</div></td><td>{statusChip(t)}</td>
            <td>{t.plan ? `${clicksLeft(t)} (plan ${t.plan.left} + bonus ${clicksLeft(t) - t.plan.left})` : "—"}</td><td>{t.plan?.days ?? "—"}</td><td>{t.exp} yrs {t.expVerified ? "✓" : ""}</td>
            <td><div className="row">
              {t.status === "active" && <button className="btn o s" onClick={() => { run((d) => giftBonus(d, t.id, 5)); say(`5 bonus connects given to ${t.name}`); }}>+5 bonus</button>}
              {t.status === "active" && <button className="btn red s" onClick={() => { run((d) => setSuspended(d, t.id, true)); say(`${t.name} suspended`); }}>Suspend</button>}
              {t.status === "suspended" && <button className="btn s" onClick={() => { run((d) => setSuspended(d, t.id, false)); say(`${t.name} reinstated`); }}>Reinstate</button>}
            </div></td>
          </tr>
        ))}
      </tbody></table>
    </div>
  );
}

function Leads() {
  const { s, run, say } = useDemo();
  const res = (r: Ok | Err) => say(r.ok ? r.message : r.error, !r.ok);
  const leads = s.leads.slice().reverse();
  return (
    <div className="panel tbl" style={{ marginTop: 10 }}>
      <p className="mute sm" style={{ marginTop: 0 }}>Every patient tap on WhatsApp or Call is a lead. Spam or fake leads can be refunded: the click goes back to the therapist.</p>
      <table><thead><tr><th>When</th><th>Therapist</th><th>Patient</th><th>Condition</th><th>Billing</th><th>Status</th><th /></tr></thead><tbody>
        {leads.map((l) => (
          <tr key={l.id}><td>{ago(l.at)}</td><td>{find(s, l.tid)?.name}</td><td>{l.mine ? "You (demo patient)" : "Other patient"}</td><td>{l.cond}</td>
            <td>{l.bill ? <span className="bd">1 click</span> : <span className="bd w">Free: {l.reason === "duplicate_24h" ? "repeat tap" : l.reason === "admin_refund" ? "refunded" : l.reason === "daily_limit" ? "blocked" : "—"}</span>}</td>
            <td>{l.st}</td>
            <td>{l.bill && <button className="btn red s" onClick={() => res(run((d) => refundClick(d, l.id)))}>Refund click</button>}</td></tr>
        ))}
      </tbody></table>
    </div>
  );
}

function Reports() {
  const { s, run, say } = useDemo();
  const open = s.reports.filter((r) => r.st === "open"), closed = s.reports.filter((r) => r.st !== "open");
  const act = (id: number, a: "resolved" | "dismissed" | "suspend", msg: string) => { run((d) => resolveReport(d, id, a)); say(msg); };
  return (
    <>
      <div className="panel" style={{ marginTop: 10 }}>
        <h2>Open reports</h2>
        {open.length === 0 ? <p className="mute">No open reports. Patients can report a profile from the therapist’s page.</p> : open.map((r) => (
          <div key={r.id} style={{ padding: "10px 0", borderBottom: "1px solid var(--line)" }}>
            <b>{find(s, r.tid)?.name}</b> · <span className="bd w">{r.reason}</span> <span className="mute sm">{ago(r.at)}</span>
            <div className="mute">{r.details}</div>
            <div className="row" style={{ marginTop: 8 }}>
              <button className="btn o s" onClick={() => act(r.id, "dismissed", "Report dismissed")}>Dismiss</button>
              <button className="btn s" onClick={() => act(r.id, "resolved", "Marked as resolved")}>Resolve</button>
              <button className="btn red s" onClick={() => act(r.id, "suspend", "Therapist suspended and hidden from patients")}>Suspend therapist</button>
            </div>
          </div>
        ))}
      </div>
      {closed.length > 0 && <div className="panel" style={{ marginTop: 14 }}><h2>Closed</h2>{closed.map((r) => <div key={r.id} style={{ padding: "6px 0" }}>{find(s, r.tid)?.name}: {r.reason} <span className="bd">{r.st}</span></div>)}</div>}
    </>
  );
}
