import { beforeEach, describe, expect, it } from "vitest";
import { seed } from "@/demo/data";
import * as L from "@/demo/logic";
import type { Filters, State } from "@/demo/types";

const F: Filters = { area: "", cond: "", mode: "", fee: "", sort: "recommended" };
let s: State;
beforeEach(() => { s = seed(); });
const t = (id: number) => L.find(s, id)!;

describe("search", () => {
  it("lists only approved therapists with a plan and clicks", () => {
    const names = L.search(s, F).map((x) => x.name);
    expect(names).toContain("Ayesha Khan");
    expect(names).not.toContain("Kashif Raza"); // pending
    expect(names).not.toContain("Imran Shah"); // approved but no plan
  });
  it("filters by area, condition, service and fee; online ignores area", () => {
    const dhaBack = L.search(s, { ...F, area: "DHA", cond: "Back Pain" }).map((x) => x.id);
    expect(dhaBack).toEqual(expect.arrayContaining([1, 8]));
    expect(L.search(s, { ...F, area: "DHA", cond: "Back Pain", fee: "2000" }).every((x) => x.feeMin <= 2000)).toBe(true);
    expect(L.search(s, { ...F, area: "Samanabad", mode: "online" }).length).toBeGreaterThan(0);
    expect(L.search(s, { ...F, cond: "Stroke", area: "Samanabad" })).toHaveLength(0);
  });
  it("sorts by fee and experience", () => {
    const fee = L.search(s, { ...F, sort: "fee" }).map((x) => x.feeMin);
    expect(fee).toEqual([...fee].sort((a, b) => a - b));
    expect(L.search(s, { ...F, sort: "experience" })[0]!.name).toBe("Faisal Mehmood");
  });
});

describe("contact rules", () => {
  it("2 free contacts, phone check on the 3rd, limit of 5, 6th refused and recorded", () => {
    expect(L.contact(s, 1, "whatsapp", "").ok).toBe(true);
    expect(L.contact(s, 2, "whatsapp", "").ok).toBe(true);
    expect(L.contact(s, 3, "whatsapp", "")).toEqual({ ok: false, code: "otp_required" });
    L.verifyPhone(s, "03001234567");
    expect(L.contact(s, 3, "whatsapp", "").ok).toBe(true);
    expect(L.contact(s, 5, "call", "").ok).toBe(true);
    expect(L.contact(s, 6, "whatsapp", "").ok).toBe(true);
    expect(L.contact(s, 7, "whatsapp", "")).toEqual({ ok: false, code: "daily_limit" });
    expect(s.leads.at(-1)).toMatchObject({ st: "blocked", reason: "daily_limit", bill: false });
  });
  it("a repeat tap on the same therapist is saved but not billed", () => {
    const before = t(1).plan!.left;
    const a = L.contact(s, 1, "whatsapp", "Back Pain");
    const b = L.contact(s, 1, "whatsapp", "Back Pain");
    expect(a.ok && a.billed).toBe(true);
    expect(b.ok && b.billed).toBe(false);
    expect(t(1).plan!.left).toBe(before - 1);
  });
  it("a therapist with no clicks left disappears and cannot be contacted", () => {
    L.verifyPhone(s, "0300");
    for (let i = 0; i < 3; i++) { s.me.used = 0; s.leads = s.leads.filter((l) => !(l.mine && l.tid === 9)); expect(L.contact(s, 9, "whatsapp", "").ok).toBe(true); }
    expect(L.listed(t(9))).toBe(false);
    expect(L.planState(t(9))).toBe("exhausted");
    expect(L.contact(s, 9, "whatsapp", "")).toEqual({ ok: false, code: "unavailable" });
  });
  it("uses the bucket that expires first, bonus first on a tie", () => {
    L.redeemCode(s, 1, "bonus5"); // bonus 90 days, plan 63 days: plan expires first
    L.contact(s, 1, "whatsapp", "");
    expect(t(1).plan!.left).toBe(23);
    expect(t(1).bonus!.left).toBe(5);
    t(1).plan!.days = 90; // now equal: bonus goes first
    s.leads = s.leads.filter((l) => !l.mine); s.me.used = 0;
    L.contact(s, 1, "whatsapp", "");
    expect(t(1).bonus!.left).toBe(4);
  });
});

describe("subscriptions and promotions", () => {
  it("expires by days: delisted when days run out, relisted when payment is confirmed", () => {
    L.advanceDays(s, 10); // Bilal had 3 days
    expect(L.planState(t(4))).toBe("expired");
    expect(L.listed(t(4))).toBe(false);
    const pay = s.payments.find((p) => p.tid === 4)!;
    expect(L.confirmPayment(s, pay.id, true).ok).toBe(true);
    expect(L.listed(t(4))).toBe(true);
    expect(t(4).plan).toMatchObject({ left: 30, days: 90 });
  });
  it("payment needs a screenshot and only one can wait", () => {
    expect(L.requestPayment(s, 10, "JazzCash", "")).toMatchObject({ ok: false });
    expect(L.requestPayment(s, 10, "JazzCash", "x.jpg").ok).toBe(true);
    expect(L.requestPayment(s, 10, "JazzCash", "y.jpg")).toMatchObject({ ok: false });
    L.confirmPayment(s, s.payments[0]!.id, true);
    expect(L.listed(t(10))).toBe(true);
  });
  it("first month free: needs verification and 5+ years, only once", () => {
    expect(L.claimTrial(s, 11)).toMatchObject({ ok: false, error: "therapist is not verified" });
    expect(L.approveTherapist(s, 11, true, true).ok).toBe(true);
    expect(L.claimTrial(s, 11)).toMatchObject({ ok: false }); // only 3 years
    expect(L.claimTrial(s, 10).ok).toBe(true); // 8 years, approved, no plan
    expect(t(10).plan).toMatchObject({ total: 10, left: 10, days: 30 });
    t(10).plan = null;
    expect(L.claimTrial(s, 10)).toMatchObject({ ok: false, error: "promotion already used" });
  });
  it("bonus code works once", () => {
    expect(L.redeemCode(s, 2, "nope")).toMatchObject({ ok: false });
    expect(L.redeemCode(s, 2, "BONUS5").ok).toBe(true);
    expect(L.redeemCode(s, 2, "BONUS5")).toMatchObject({ ok: false, error: "promotion already used" });
    expect(L.clicksLeft(t(2))).toBe(35);
  });
});

describe("admin", () => {
  it("approve needs verified registration; reject needs a reason; approved still needs a plan", () => {
    expect(L.approveTherapist(s, 12, false, false)).toMatchObject({ ok: false });
    expect(L.rejectTherapist(s, 12, " ")).toMatchObject({ ok: false });
    expect(L.approveTherapist(s, 12, true, false).ok).toBe(true);
    expect(t(12).status).toBe("active");
    expect(L.listed(t(12))).toBe(false);
    expect(L.rejectTherapist(s, 11, "Documents unreadable").ok).toBe(true);
    expect(t(11).rejectReason).toBe("Documents unreadable");
  });
  it("refund returns the click to the right bucket", () => {
    L.contact(s, 1, "whatsapp", "");
    const lead = s.leads.at(-1)!;
    expect(t(1).plan!.left).toBe(23);
    expect(L.refundClick(s, lead.id).ok).toBe(true);
    expect(t(1).plan!.left).toBe(24);
    expect(L.refundClick(s, lead.id)).toMatchObject({ ok: false });
  });
  it("reports can suspend a therapist, who then disappears; reinstating brings them back", () => {
    expect(L.resolveReport(s, 1, "suspend")).toBe(true);
    expect(t(8).status).toBe("suspended");
    expect(L.listed(t(8))).toBe(false);
    expect(L.setSuspended(s, 8, false)).toBe(true);
    expect(L.listed(t(8))).toBe(true);
  });
  it("gift bonus adds connects", () => {
    L.giftBonus(s, 3, 5);
    expect(t(3).bonus!.left).toBe(5);
  });
});

describe("therapist side", () => {
  it("replying updates average reply time and reply rate; only once", () => {
    const lead = s.leads.find((l) => l.id === 3)!;
    const before = t(1).resp!;
    expect(L.markReplied(s, lead.id, 4)).toBe(true);
    expect(t(1).resp).toBeLessThan(before);
    expect(L.markReplied(s, lead.id, 4)).toBe(false);
  });
  it("registration creates a pending therapist who is not public until approved and subscribed", () => {
    const id = L.registerTherapist(s, { name: "New Doc", father: "Mr X", gender: "male", qual: "DPT", exp: 2, headline: "Back pain", modes: ["home_visit"], areas: ["DHA"], conds: ["Back Pain"], feeMin: 1500, feeMax: 2500, whatsapp: "0300", docs: ["Degree.pdf"] });
    expect(s.doctor).toBe(id);
    expect(L.search(s, F).map((x) => x.id)).not.toContain(id);
    L.approveTherapist(s, id, true, false);
    L.requestPayment(s, id, "Easypaisa", "p.png");
    L.confirmPayment(s, s.payments[0]!.id, true);
    expect(L.search(s, F).map((x) => x.id)).toContain(id);
  });
  it("profile edits are validated", () => {
    const p = { headline: "h", bio: "b", feeMin: 3000, feeMax: 2000, modes: ["online" as const], areas: ["DHA"], conds: ["Back Pain"], hours: "x", whatsapp: "0300" };
    expect(L.saveProfile(s, 1, p)).toMatchObject({ ok: false });
    expect(L.saveProfile(s, 1, { ...p, feeMax: 3500 }).ok).toBe(true);
    expect(t(1).feeMax).toBe(3500);
  });
});

describe("reviews and reports", () => {
  it("a patient can review only a therapist they contacted, once", () => {
    L.contact(s, 2, "whatsapp", "");
    const lead = s.leads.at(-1)!;
    const before = t(2).reviews.length;
    expect(L.submitReview(s, lead.id, 5, "Great")).toBe(true);
    expect(t(2).reviews).toHaveLength(before + 1);
    expect(L.submitReview(s, lead.id, 1, "again")).toBe(false);
    expect(L.submitReview(s, 1, 5, "not mine")).toBe(false);
  });
  it("new day resets the daily limit", () => {
    L.verifyPhone(s, "0300");
    for (const id of [1, 2, 3, 5, 6]) L.contact(s, id, "whatsapp", "");
    expect(L.contact(s, 7, "whatsapp", "").ok).toBe(false);
    L.newDay(s);
    expect(L.contact(s, 7, "whatsapp", "").ok).toBe(true);
  });
  it("simulated contacts use clicks and stop when clicks run out", () => {
    expect(L.simulateContacts(s, 9, 10)).toBe(3);
    expect(L.listed(t(9))).toBe(false);
  });
});
