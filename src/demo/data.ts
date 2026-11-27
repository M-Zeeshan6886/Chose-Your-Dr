import type { Mode, State, Status, Therapist } from "./types";

export const CITY = "Lahore";
export const AREAS = ["DHA", "Gulberg", "Johar Town", "Model Town", "Bahria Town", "Wapda Town", "Iqbal Town", "Cantt", "Samanabad", "Faisal Town"];
export const CONDITIONS = [
  { cat: "Pain", items: ["Back Pain", "Neck Pain", "Shoulder Pain", "Frozen Shoulder", "Sciatica", "Knee OA", "Hip Pain", "Ankle Pain"] },
  { cat: "Rehab", items: ["Fracture Rehab", "Knee Replacement", "Post-operative"] },
  { cat: "Neuro Rehab", items: ["Stroke", "Cerebral Palsy", "Paralysis", "Multiple Sclerosis"] },
  { cat: "Pediatric and Geriatric", items: ["Pediatric physiotherapy", "Geriatric rehab", "Fall prevention"] },
];
export const ALL_CONDITIONS = CONDITIONS.flatMap((g) => g.items);
export const MODE_LABEL: Record<Mode, string> = { home_visit: "Home visit", clinic_visit: "Clinic visit", online: "Online" };
export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const LIMIT = 5; // contacts per person per day
export const OTP_FROM = 3; // phone check from the 3rd contact
export const PLAN = { name: "Quarterly Standard", price: 3000, total: 30, days: 90 };
export const TRIAL = { name: "First month free", price: 0, total: 10, days: 30 };
export const TRIAL_MIN_EXP = 5;
export const BONUS_CODE = { code: "BONUS5", clicks: 5, days: 90 };

const NAMES = ["Sara, DHA", "Usman, Gulberg", "Nadia, Johar Town", "Bilal, Model Town", "Hina, Cantt"];
const COMMENTS = ["Very professional and always on time.", "Explained every exercise clearly.", "My pain improved within two weeks.", "Patient and caring with my father.", "Worth every rupee, highly recommended."];
const HOURS = "Mon to Sat, 10:00 to 14:00 and 17:00 to 20:00";

type Row = [number, string, "female" | "male", string, number, string, Mode[], number, number, string[], string[], boolean, boolean, number | null, number | null, number[], number, number, Status];

function build(r: Row, now: number): Therapist {
  const [id, name, gender, qual, exp, headline, modes, feeMin, feeMax, areas, conds, reg, expv, resp, rate, ratings, left, days, status] = r;
  return {
    id, name, father: "Late Mr. " + name.split(" ")[1], gender, qual, exp, headline,
    bio: `${headline}. I assess every patient first, explain the plan clearly and teach exercises you can continue at home.`,
    modes, areas, conds, feeMin, feeMax, whatsapp: "0300 1000" + String(id).padStart(3, "0"),
    clinic: modes.includes("clinic_visit") ? "Demo Clinic, " + areas[0] + ", Lahore" : "", hours: HOURS,
    regVerified: reg, expVerified: expv, status, resp, rate,
    docs: [{ name: "Degree.pdf", ok: reg }, { name: "Registration.pdf", ok: reg }, { name: "CNIC.jpg", ok: reg }],
    plan: status === "active" && left > 0 ? { name: PLAN.name, price: PLAN.price, total: 30, left, days } : null,
    bonus: null, usedTrial: false, promos: [],
    reviews: ratings.map((rating, i) => ({ rating, comment: COMMENTS[(id + i) % COMMENTS.length] ?? "", by: NAMES[(id + i) % NAMES.length] ?? "Patient", at: now - (5 + i * 9) * 86_400_000 })),
  };
}

export function seed(): State {
  const now = Date.now();
  const H = ["home_visit"] as Mode[];
  const rows: Row[] = [
    [1, "Ayesha Khan", "female", "DPT, MS-NMPT", 9, "Orthopedic and spine specialist", ["home_visit", "online"], 2500, 4000, ["DHA", "Gulberg", "Model Town"], ["Back Pain", "Neck Pain", "Sciatica", "Post-operative", "Hip Pain"], true, true, 12, 96, [5, 5, 4], 24, 63, "active"],
    [2, "Hamza Ali", "male", "DPT", 6, "Sports injury and knee rehab", ["home_visit", "clinic_visit"], 2000, 3500, ["Johar Town", "Wapda Town", "Iqbal Town"], ["Knee OA", "Ankle Pain", "Post-operative", "Knee Replacement"], true, true, 25, 90, [5, 4, 5], 30, 80, "active"],
    [3, "Sana Malik", "female", "DPT, PhD", 14, "Neuro rehabilitation: stroke and cerebral palsy", H, 3500, 5000, ["DHA", "Cantt", "Gulberg"], ["Stroke", "Cerebral Palsy", "Paralysis", "Multiple Sclerosis", "Pediatric physiotherapy"], true, true, 40, 85, [5, 5, 5], 30, 70, "active"],
    [4, "Bilal Ahmed", "male", "DPT", 3, "Back pain and posture", ["home_visit", "online"], 1500, 2500, ["Johar Town", "Faisal Town"], ["Back Pain", "Neck Pain", "Frozen Shoulder", "Shoulder Pain"], true, false, 60, 70, [4, 4, 5], 6, 3, "active"],
    [5, "Maryam Siddiqui", "female", "DPT", 7, "Geriatric care and balance", H, 2000, 3000, ["Model Town", "Samanabad", "Iqbal Town"], ["Geriatric rehab", "Fall prevention", "Knee OA", "Hip Pain"], true, true, 20, 92, [5, 5, 4], 30, 55, "active"],
    [6, "Usman Tariq", "male", "DPT", 11, "Rehab after knee and hip replacement", ["home_visit", "clinic_visit", "online"], 3000, 4500, ["DHA", "Bahria Town", "Cantt"], ["Knee Replacement", "Post-operative", "Fracture Rehab", "Hip Pain"], true, true, 18, 94, [5, 5, 4], 30, 75, "active"],
    [7, "Zainab Hussain", "female", "DPT", 5, "Pediatric physiotherapy", ["home_visit", "clinic_visit"], 2500, 3500, ["Gulberg", "Johar Town", "Wapda Town"], ["Pediatric physiotherapy", "Cerebral Palsy"], true, true, 35, 88, [4, 5, 5], 30, 45, "active"],
    [8, "Faisal Mehmood", "male", "DPT, MS", 16, "Spine and neck specialist", ["home_visit", "online"], 4000, 5000, ["DHA", "Gulberg", "Cantt", "Model Town"], ["Back Pain", "Neck Pain", "Sciatica", "Frozen Shoulder"], true, true, 30, 80, [5, 4, 5], 30, 60, "active"],
    [9, "Test: only 3 clicks left", "male", "DPT", 4, "Demo: contact this one 3 times to watch it run out", H, 1800, 2600, ["DHA", "Johar Town"], ["Back Pain", "Knee OA"], true, true, 45, 75, [4, 4, 5], 3, 40, "active"],
    [10, "Imran Shah", "male", "DPT", 8, "Approved, has not bought a plan yet", H, 2200, 3200, ["Bahria Town", "Wapda Town"], ["Back Pain", "Post-operative"], true, true, null, null, [], 0, 0, "active"],
    [11, "Kashif Raza", "male", "DPT", 3, "Applied today", H, 1800, 2500, ["DHA", "Johar Town"], ["Back Pain"], false, false, null, null, [], 0, 0, "pending"],
    [12, "Sadia Noor", "female", "DPT, MS", 12, "Applied today", ["home_visit", "online"], 3000, 4500, ["Gulberg", "Model Town"], ["Sciatica", "Neck Pain"], false, false, null, null, [], 0, 0, "pending"],
  ];
  const therapists = rows.map((r) => build(r, now));
  const min = 60_000;
  return {
    v: 1, therapists, doctor: null, seq: 100, me: { used: 0, phone: null },
    leads: [
      { id: 1, tid: 1, cond: "Back Pain", at: now - 120 * min, ch: "whatsapp", mine: false, st: "replied", bill: true, bucket: "plan", mins: 14 },
      { id: 2, tid: 1, cond: "Sciatica", at: now - 26 * 60 * min, ch: "whatsapp", mine: false, st: "replied", bill: true, bucket: "plan", mins: 9 },
      { id: 3, tid: 1, cond: "Neck Pain", at: now - 30 * 60 * min, ch: "call", mine: false, st: "sent", bill: true, bucket: "plan" },
      { id: 4, tid: 8, cond: "Back Pain", at: now - 50 * min, ch: "whatsapp", mine: false, st: "sent", bill: true, bucket: "plan" },
    ],
    payments: [{ id: 1, tid: 4, amount: PLAN.price, method: "JazzCash", proof: "jazzcash-receipt.jpg", st: "pending", at: now - 3 * 60 * min }],
    reports: [{ id: 1, tid: 8, reason: "Misleading fees", details: "Charged more than the fee shown on the profile.", st: "open", at: now - 20 * 60 * min }],
    log: [{ at: now - 5 * min, text: "Demo started with sample data" }],
  };
}
