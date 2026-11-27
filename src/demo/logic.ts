import { ALL_CONDITIONS, BONUS_CODE, LIMIT, OTP_FROM, PLAN, TRIAL, TRIAL_MIN_EXP } from "./data";
import type { Filters, Lead, Mode, State, Therapist } from "./types";

/**
 * ALL business rules of the demo, as plain functions on the state.
 * They mirror the real system: 1 billable contact = 1 click, a plan ends at days OR clicks,
 * a therapist is listed only if approved + plan active + clicks left, 5 contacts a day, phone check from the 3rd.
 */
const DAY = 86_400_000;
export const find = (s: State, id: number) => s.therapists.find((t) => t.id === id);
const note = (s: State, text: string) => { s.log.unshift({ at: Date.now(), text }); s.log.length = Math.min(s.log.length, 30); };

export const planLeft = (t: Therapist) => t.plan?.left ?? 0;
export const clicksLeft = (t: Therapist) => planLeft(t) + (t.bonus && t.bonus.days > 0 ? t.bonus.left : 0);
export const listed = (t: Therapist) => t.status === "active" && !!t.plan && t.plan.days > 0 && t.plan.left > 0;
export const avgRating = (t: Therapist) => (t.reviews.length ? t.reviews.reduce((a, r) => a + r.rating, 0) / t.reviews.length : null);
export const planState = (t: Therapist) =>
  !t.plan ? "none" : t.plan.days <= 0 ? "expired" : t.plan.left <= 0 ? "exhausted" : "active";

// ---------- patient: search ----------
export function search(s: State, f: Filters): Therapist[] {
  const r = s.therapists.filter(
    (t) =>
      listed(t) &&
      (!f.area || f.mode === "online" || t.areas.includes(f.area)) &&
      (!f.cond || t.conds.includes(f.cond)) &&
      (!f.mode || t.modes.includes(f.mode as Mode)) &&
      (!f.fee || t.feeMin <= Number(f.fee)),
  );
  const v = (b: boolean) => (b ? 1 : 0);
  const by: Record<string, (a: Therapist, b: Therapist) => number> = {
    recommended: (a, b) => v(b.regVerified) + v(b.expVerified) - v(a.regVerified) - v(a.expVerified) || (a.resp ?? 999) - (b.resp ?? 999),
    experience: (a, b) => b.exp - a.exp,
    fee: (a, b) => a.feeMin - b.feeMin,
    response: (a, b) => (a.resp ?? 999) - (b.resp ?? 999),
    rating: (a, b) => (avgRating(b) ?? 0) - (avgRating(a) ?? 0),
  };
  return r.sort(by[f.sort] ?? by.recommended!);
}

// ---------- patient: contact (the lead) ----------
export type ContactResult =
  | { ok: true; lead: Lead; billed: boolean; left: number; delisted: boolean }
  | { ok: false; code: "daily_limit" | "otp_required" | "unavailable" };

function useClick(t: Therapist): "plan" | "bonus" | null {
  const bonusOk = !!t.bonus && t.bonus.left > 0 && t.bonus.days > 0;
  // the bucket that expires first is used first; on a tie, bonus first
  if (bonusOk && t.plan && t.bonus!.days <= t.plan.days) { t.bonus!.left--; return "bonus"; }
  if (t.plan && t.plan.left > 0) { t.plan.left--; return "plan"; }
  if (bonusOk) { t.bonus!.left--; return "bonus"; }
  return null;
}

export function contact(s: State, tid: number, ch: "whatsapp" | "call", cond: string): ContactResult {
  const t = find(s, tid);
  if (!t || !listed(t)) return { ok: false, code: "unavailable" };
  const base = { id: s.seq++, tid, cond: cond || "General", at: Date.now(), ch, mine: true };
  if (s.me.used >= LIMIT) {
    s.leads.push({ ...base, st: "blocked", bill: false, reason: "daily_limit" });
    return { ok: false, code: "daily_limit" };
  }
  if (s.me.used >= OTP_FROM - 1 && !s.me.phone) return { ok: false, code: "otp_required" };
  s.me.used++;
  const dup = s.leads.some((l) => l.mine && l.tid === tid && l.st !== "blocked" && Date.now() - l.at < DAY);
  const lead: Lead = { ...base, st: "sent", bill: !dup, reason: dup ? "duplicate_24h" : undefined };
  if (!dup) lead.bucket = useClick(t) ?? undefined;
  s.leads.push(lead);
  note(s, `Patient contacted ${t.name}${dup ? " (repeat tap, not billed)" : ""}`);
  return { ok: true, lead, billed: !dup, left: clicksLeft(t), delisted: !listed(t) };
}

export function verifyPhone(s: State, phone: string) { s.me.phone = phone; note(s, "Patient verified a phone number"); }
export function newDay(s: State) { s.me.used = 0; s.leads.forEach((l) => { if (l.mine) l.at -= DAY; }); note(s, "Pretended it is a new day for the patient"); }

export function submitReview(s: State, leadId: number, rating: number, comment: string, by = "You") {
  const l = s.leads.find((x) => x.id === leadId);
  const t = l && find(s, l.tid);
  if (!l || !t || !l.mine || l.reviewed || l.st === "blocked") return false;
  t.reviews.unshift({ rating, comment, at: Date.now(), by });
  l.reviewed = true;
  note(s, `New review for ${t.name}: ${rating} stars`);
  return true;
}

export function reportTherapist(s: State, tid: number, reason: string, details: string) {
  s.reports.unshift({ id: s.seq++, tid, reason, details, st: "open", at: Date.now() });
  note(s, `Profile reported: ${find(s, tid)?.name} (${reason})`);
}

// ---------- therapist ----------
export function markReplied(s: State, leadId: number, mins: number) {
  const l = s.leads.find((x) => x.id === leadId);
  const t = l && find(s, l.tid);
  if (!l || !t || l.st !== "sent") return false;
  l.st = "replied"; l.mins = mins;
  t.resp = t.resp == null ? mins : Math.round((t.resp * 3 + mins) / 4);
  t.rate = Math.min(100, Math.round((t.rate ?? 60) * 0.9 + 10));
  note(s, `${t.name} replied in ${mins} min`);
  return true;
}

export type Err = { ok: false; error: string };
export type Ok = { ok: true; message: string };

export function requestPayment(s: State, tid: number, method: string, proof: string): Ok | Err {
  if (!proof) return { ok: false, error: "Please attach the payment screenshot." };
  if (s.payments.some((p) => p.tid === tid && p.st === "pending")) return { ok: false, error: "A payment is already waiting for admin." };
  s.payments.unshift({ id: s.seq++, tid, amount: PLAN.price, method, proof, st: "pending", at: Date.now() });
  note(s, `${find(s, tid)?.name} sent a payment of Rs ${PLAN.price}`);
  return { ok: true, message: "Payment proof sent. The admin will confirm it." };
}

export function claimTrial(s: State, tid: number): Ok | Err {
  const t = find(s, tid);
  if (!t) return { ok: false, error: "Therapist not found" };
  if (t.status !== "active" || !t.regVerified) return { ok: false, error: "therapist is not verified" };
  if (t.exp < TRIAL_MIN_EXP) return { ok: false, error: `not enough experience for this promotion (${TRIAL_MIN_EXP}+ years needed)` };
  if (t.usedTrial) return { ok: false, error: "promotion already used" };
  if (t.plan && t.plan.days > 0 && t.plan.left > 0) return { ok: false, error: "you already have an active plan" };
  t.plan = { ...TRIAL, left: TRIAL.total };
  t.usedTrial = true;
  note(s, `${t.name} started the free first month`);
  return { ok: true, message: "First month free started. You are listed now." };
}

export function redeemCode(s: State, tid: number, code: string): Ok | Err {
  const t = find(s, tid);
  if (!t) return { ok: false, error: "Therapist not found" };
  if (code.trim().toUpperCase() !== BONUS_CODE.code) return { ok: false, error: "This code is not valid." };
  if (t.promos.includes(BONUS_CODE.code)) return { ok: false, error: "promotion already used" };
  t.promos.push(BONUS_CODE.code);
  t.bonus = { total: (t.bonus?.left ?? 0) + BONUS_CODE.clicks, left: (t.bonus?.left ?? 0) + BONUS_CODE.clicks, days: BONUS_CODE.days };
  note(s, `${t.name} redeemed ${BONUS_CODE.code}: +${BONUS_CODE.clicks} connects`);
  return { ok: true, message: `${BONUS_CODE.clicks} bonus connects added.` };
}

export type Profile = Pick<Therapist, "headline" | "bio" | "feeMin" | "feeMax" | "modes" | "areas" | "conds" | "hours" | "whatsapp">;
export function saveProfile(s: State, tid: number, p: Profile): Ok | Err {
  const t = find(s, tid);
  if (!t) return { ok: false, error: "Therapist not found" };
  if (p.feeMax < p.feeMin) return { ok: false, error: "Maximum fee must be at least the minimum fee." };
  if (!p.modes.length || !p.areas.length || !p.conds.length) return { ok: false, error: "Choose at least one service, area and condition." };
  Object.assign(t, p);
  return { ok: true, message: "Profile saved. Patients see the change now." };
}

export type Registration = {
  name: string; father: string; gender: "female" | "male"; qual: string; exp: number; headline: string;
  modes: Mode[]; areas: string[]; conds: string[]; feeMin: number; feeMax: number; whatsapp: string; docs: string[];
};
export function registerTherapist(s: State, r: Registration): number {
  const id = s.seq++;
  s.therapists.push({
    id, name: r.name, father: r.father, gender: r.gender, qual: r.qual, exp: r.exp, headline: r.headline || "New physiotherapist",
    bio: r.headline, modes: r.modes, areas: r.areas, conds: r.conds, feeMin: r.feeMin, feeMax: r.feeMax, whatsapp: r.whatsapp, clinic: "",
    hours: "Mon to Sat, 10:00 to 14:00", regVerified: false, expVerified: false, status: "pending", resp: null, rate: null,
    docs: r.docs.map((name) => ({ name, ok: false })), plan: null, bonus: null, usedTrial: false, promos: [], reviews: [],
  });
  s.doctor = id;
  note(s, `${r.name} registered and waits for verification`);
  return id;
}

// ---------- demo controls (not in the real product) ----------
export function simulateContacts(s: State, tid: number, n: number) {
  const t = find(s, tid);
  let made = 0;
  for (let i = 0; i < n && t && listed(t); i++) {
    const bucket = useClick(t) ?? undefined;
    s.leads.push({ id: s.seq++, tid, cond: t.conds[i % t.conds.length] ?? "General", at: Date.now() - i * 60_000, ch: "whatsapp", mine: false, st: "sent", bill: true, bucket });
    made++;
  }
  if (t && made) note(s, `${made} other patients contacted ${t.name}`);
  return made;
}
export function advanceDays(s: State, n: number) {
  s.therapists.forEach((t) => {
    if (t.plan) t.plan.days = Math.max(0, t.plan.days - n);
    if (t.bonus) t.bonus.days = Math.max(0, t.bonus.days - n);
  });
  note(s, `Time moved forward by ${n} days`);
}

// ---------- admin ----------
export function approveTherapist(s: State, id: number, reg: boolean, exp: boolean): Ok | Err {
  const t = find(s, id);
  if (!t || t.status !== "pending") return { ok: false, error: "Not waiting for verification" };
  if (!reg) return { ok: false, error: "Registration must be verified before approval." };
  t.status = "active"; t.regVerified = true; t.expVerified = exp; t.docs.forEach((d) => (d.ok = true));
  note(s, `Admin approved ${t.name}`);
  return { ok: true, message: `${t.name} approved. They are listed once they have a plan.` };
}
export function rejectTherapist(s: State, id: number, reason: string): Ok | Err {
  const t = find(s, id);
  if (!t || t.status !== "pending") return { ok: false, error: "Not waiting for verification" };
  if (!reason.trim()) return { ok: false, error: "Please write a reason." };
  t.status = "rejected"; t.rejectReason = reason.trim();
  note(s, `Admin rejected ${t.name}`);
  return { ok: true, message: "Rejected." };
}
export function confirmPayment(s: State, id: number, accept: boolean): Ok | Err {
  const p = s.payments.find((x) => x.id === id);
  const t = p && find(s, p.tid);
  if (!p || !t || p.st !== "pending") return { ok: false, error: "Payment not found" };
  if (!accept) { p.st = "rejected"; note(s, `Admin rejected the payment of ${t.name}`); return { ok: true, message: "Payment rejected." }; }
  p.st = "confirmed";
  t.plan = { name: PLAN.name, price: PLAN.price, total: PLAN.total, left: PLAN.total, days: PLAN.days };
  note(s, `Admin confirmed the payment of ${t.name}: plan active`);
  return { ok: true, message: `${t.name}: plan active, ${PLAN.total} clicks for ${PLAN.days} days.` };
}
export function giftBonus(s: State, tid: number, n: number) {
  const t = find(s, tid);
  if (!t) return;
  const left = (t.bonus?.left ?? 0) + n;
  t.bonus = { total: left, left, days: 90 };
  note(s, `Admin gave ${n} bonus connects to ${t.name}`);
}
export function refundClick(s: State, leadId: number): Ok | Err {
  const l = s.leads.find((x) => x.id === leadId);
  const t = l && find(s, l.tid);
  if (!l || !t || !l.bill) return { ok: false, error: "Nothing to refund" };
  l.bill = false; l.reason = "admin_refund";
  if (l.bucket === "bonus" && t.bonus) t.bonus.left++; else if (t.plan) t.plan.left = Math.min(t.plan.total, t.plan.left + 1);
  note(s, `Admin refunded a click to ${t.name}`);
  return { ok: true, message: "Click returned to the therapist." };
}
export function setSuspended(s: State, id: number, on: boolean) {
  const t = find(s, id);
  if (!t || (on && t.status !== "active") || (!on && t.status !== "suspended")) return false;
  t.status = on ? "suspended" : "active";
  note(s, `Admin ${on ? "suspended" : "reinstated"} ${t.name}`);
  return true;
}
export function resolveReport(s: State, id: number, action: "resolved" | "dismissed" | "suspend") {
  const r = s.reports.find((x) => x.id === id);
  if (!r || r.st !== "open") return false;
  if (action === "suspend") { setSuspended(s, r.tid, true); r.st = "resolved"; } else r.st = action;
  note(s, `Report ${action === "dismissed" ? "dismissed" : "resolved"} for ${find(s, r.tid)?.name}`);
  return true;
}

export const stats = (s: State) => ({
  listed: s.therapists.filter(listed).length,
  pending: s.therapists.filter((t) => t.status === "pending").length,
  leads: s.leads.filter((l) => l.st !== "blocked").length,
  billable: s.leads.filter((l) => l.bill).length,
  revenue: s.payments.filter((p) => p.st === "confirmed").reduce((a, p) => a + p.amount, 0),
  waiting: s.payments.filter((p) => p.st === "pending").length,
  openReports: s.reports.filter((r) => r.st === "open").length,
});
export { ALL_CONDITIONS };
