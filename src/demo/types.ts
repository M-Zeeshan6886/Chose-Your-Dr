export type Mode = "home_visit" | "clinic_visit" | "online";
export type Status = "pending" | "active" | "rejected" | "suspended";

export type Review = { rating: number; comment: string; at: number; by: string };
export type Bucket = { total: number; left: number; days: number };

export type Therapist = {
  id: number; name: string; father: string; gender: "female" | "male"; qual: string; exp: number;
  headline: string; bio: string; modes: Mode[]; areas: string[]; conds: string[];
  feeMin: number; feeMax: number; whatsapp: string; clinic: string; hours: string;
  regVerified: boolean; expVerified: boolean; status: Status; rejectReason?: string;
  resp: number | null; rate: number | null; // average reply minutes, reply rate %
  docs: { name: string; ok: boolean }[];
  plan: (Bucket & { name: string; price: number }) | null;
  bonus: Bucket | null;
  usedTrial: boolean; promos: string[]; reviews: Review[];
};

export type Lead = {
  id: number; tid: number; cond: string; at: number; ch: "whatsapp" | "call"; mine: boolean;
  st: "sent" | "replied" | "blocked"; bill: boolean; reason?: string; bucket?: "plan" | "bonus";
  mins?: number; reviewed?: boolean;
};
export type Payment = { id: number; tid: number; amount: number; method: string; proof: string; st: "pending" | "confirmed" | "rejected"; at: number };
export type Report = { id: number; tid: number; reason: string; details: string; st: "open" | "resolved" | "dismissed"; at: number };
export type Me = { used: number; phone: string | null };

export type State = {
  v: 1; therapists: Therapist[]; leads: Lead[]; payments: Payment[]; reports: Report[];
  me: Me; doctor: number | null; seq: number; log: { at: number; text: string }[];
};

export type Filters = { area: string; cond: string; mode: string; fee: string; sort: string };
