import { TIERS, PROMO } from "../../utils/subscription";

// The one source of plan copy: the Plans page, the upgrade dialog and the landing (src/proto/landingFacts.js) all read it. Every number and every perk comes from
// TIERS / PROMO (src/utils/subscription.js), so changing a limit, a perk or the offer there updates every surface, and no surface can promise what a plan lacks.

export const PLAN_ORDER = ["free", "pro", "agency"];

export const PLAN_NAMES = { free: "Free", pro: "Pro", agency: "Agency" };

const count = (n) => (n === Infinity ? "Unlimited" : String(n));

/** Normalise whatever tier string the app hands us. */
export const normTier = (t) => (PLAN_ORDER.includes(String(t || "").toLowerCase()) ? String(t).toLowerCase() : "free");

/** "year" | "month" -> full list price for a paid tier. */
export const listPrice = (tierKey, cycle) => {
  const p = TIERS[tierKey]?.prices;
  if (!p) return 0;
  return cycle === "year" ? p.annual : p.monthly;
};

/** The promo price the checkout applies, to the cent: first month $1, or 75% off year one. Stripe's annual coupon takes the 75% off exactly, so Pro's $90
 *  year is $22.50 and Agency's $290 is $72.50 (the page used to round these to $23 and $73, 50 cents more than the charge). */
export const promoPrice = (tierKey, cycle) => {
  if (cycle === "year") return Math.round(TIERS[tierKey].prices.annual * (100 - PROMO.annualPercentOff)) / 100;
  return PROMO.firstMonthPrice;
};

/** A plan price as the cards show it: whole dollars without cents ($1, $90), anything else with them ($22.50). */
export const priceText = (n) => (Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`);

/** Rows of the comparison table. `value` returns a string for numbers or a boolean for yes/no features. */
export const FEATURE_ROWS = [
  { key: "clients", label: "Clients", value: (t) => count(t.limits.clients) },
  { key: "templates", label: "Templates", value: (t) => count(t.limits.templates) },
  { key: "history", label: "Job history", value: (t) => `${t.limits.historyDays} days` },
  { key: "pdfs", label: "PDF invoices per day", value: (t) => count(t.limits.pdfsPerDay) },
  { key: "csv", label: "CSV export", value: (t) => !!t.limits.csvExport },
  { key: "analytics", label: "Analytics", value: (t) => !!t.limits.analytics },
  { key: "cloud", label: "Where your work is kept", value: (t) => (t.limits.cloudSync ? "Your account" : "This browser") }, // jobs, clients and templates (src/App.jsx saveJob and the rest)
  { key: "white", label: "White-label invoices", value: (t) => !!t.limits.whiteLabel },
  { key: "support", label: "Priority support", value: (t) => !!t.limits.prioritySupport },
];

/** The offer on a paid plan, as the checkout applies it (supabase/functions/create-checkout: a one-time coupon): "First month $1", or the annual cut. */
export const promoLine = (cycle = "month") => (cycle === "year" ? `${PROMO.annualPercentOff}% off year one` : `First month $${PROMO.firstMonthPrice}`);

/** Short highlight list shown on each plan card, upgrade perk card and landing plan, worked out from the plan's limits. Where the work is kept is always said:
 * Free and Pro keep jobs, clients and templates in this browser (only a cloud-sync plan saves them to the account). */
export function planBullets(tierKey) {
  const l = TIERS[tierKey].limits, out = [];
  if (l.clients === l.templates) out.push(`${count(l.clients)} clients and templates`);
  else out.push(`${count(l.clients)} clients`, `${count(l.templates)} templates`);
  out.push(`${l.historyDays}-day job history`, `${count(l.pdfsPerDay)} PDF invoices a day`);
  if (!l.cloudSync) out.push("Saved in this browser");
  if (l.cloudSync && l.analytics) out.push("Cloud sync and analytics");
  else { if (l.cloudSync) out.push("Cloud sync"); if (l.analytics) out.push("Analytics"); }
  if (l.csvExport && l.whiteLabel) out.push("CSV export and white-label invoices");
  else { if (l.csvExport) out.push("CSV export"); if (l.whiteLabel) out.push("White-label invoices"); }
  if (l.prioritySupport) out.push("Priority support");
  return out;
}
