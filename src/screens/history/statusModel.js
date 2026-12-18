// Job status model for the Jobs tab.
// The app stores `status` as pending | in_progress | completed (and `invoiceStatus` as pending | sent | paid).
// Seeded/mock data also uses "sent" and "paid" directly, so every read goes through normalizeStatus().

export const STATUS_ORDER = ["pending", "in_progress", "completed"];

export const STATUS_META = {
  pending: { label: "Pending", short: "Pending", tone: "butter" },
  in_progress: { label: "Sent", short: "Sent", tone: "blue" },
  completed: { label: "Paid", short: "Paid", tone: "mint" },
};

/** Canonical status of a job: "pending" | "in_progress" | "completed". */
export function normalizeStatus(job) {
  const s = String(job?.status || "").toLowerCase();
  const inv = String(job?.invoiceStatus || "").toLowerCase();
  if (s === "completed" || s === "paid" || inv === "paid") return "completed";
  if (s === "in_progress" || s === "sent" || inv === "sent") return "in_progress";
  return "pending";
}

/**
 * Billed is what was invoiced: a job counts once it is marked Sent (its invoice went out) or Paid. A Pending quote was never sent, so it is not billed.
 * Jobs, a client's page and card, and Insights all add money up this way, so every "billed" figure in the app agrees.
 */
export const isBilled = (job) => normalizeStatus(job) !== "pending";

/** Money by status in one pass: paid, to collect (Sent, not yet paid), billed (those two), not sent (Pending quotes) and all, with job counts. */
export function billedTotals(jobs) {
  const t = { paid: 0, toCollect: 0, notSent: 0, paidCount: 0, toCollectCount: 0, notSentCount: 0 };
  for (const job of jobs || []) {
    const price = Number(job?.price) || 0, status = normalizeStatus(job);
    if (status === "completed") { t.paid += price; t.paidCount += 1; }
    else if (status === "in_progress") { t.toCollect += price; t.toCollectCount += 1; }
    else { t.notSent += price; t.notSentCount += 1; }
  }
  t.billed = t.paid + t.toCollect;
  t.billedCount = t.paidCount + t.toCollectCount;
  t.all = t.billed + t.notSent;
  return t;
}

/** The line under a Total billed figure: what was paid, what is still to collect, and what was quoted but not sent. */
export function billedHint(t, fmt = fmtMoney) {
  if (t.billed > 0) return [t.paid > 0 && `${fmt(t.paid)} paid`, `${fmt(t.toCollect)} to collect`, t.notSent > 0 && `${fmt(t.notSent)} not sent yet`].filter(Boolean).join(" · ");
  return t.notSent > 0 ? `${fmt(t.notSent)} in quotes, none sent yet` : "Nothing sent yet";
}

export function isValidDate(iso) {
  return !!iso && !Number.isNaN(new Date(iso).getTime());
}

export function fmtMoney(n) {
  return "$" + Math.round(Number(n) || 0).toLocaleString("en-US");
}

export function fmtMoney2(n) {
  return "$" + (Number(n) || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
