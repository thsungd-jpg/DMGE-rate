export const complexityMods = { Simple: 0.8, Standard: 1.0, Complex: 1.4, Masterpiece: 2.0 };
export const usageRightsMods = { Personal: 1.0, Commercial: 1.6, "Merch/Print": 1.9, Exclusive: 2.5 };
// Licence term and exclusivity refine the usage-rights scope. "1 year" and non-exclusive equal 1, so jobs saved before
// these existed (no usageTerm) price exactly as they did.
export const usageTermMods = { "30 days": 0.5, "1 year": 1.0, "3 years": 1.6, Perpetual: 3.0 };
export const EXCLUSIVITY_MOD = 1.5;

// The words people read for these choices. The usage keys are stored on saved jobs, templates and clients, so they never change. The "Exclusive" scope
// reads "Sole use": no one but the client may use the work. Keeping the client's competitors out (EXCLUSIVITY_MOD, the Rights step's Competitors choice)
// is a smaller promise with its own name, so the two are never both called "Exclusive".
const USAGE_NAMES = { Exclusive: "Sole use" };
export const usageLabel = (usage) => USAGE_NAMES[usage] || usage;
export const KEPT_OUT = "competitors kept out";
/** How the work may be used, in words, for the price summary, the copied quote and the invoice: only what was picked. */
export function usageWords({ usage, usageTerm, exclusive }) {
  return [usage && usageLabel(usage), usageTerm, exclusive && KEPT_OUT].filter(Boolean);
}

// Crafts that sell usage licences (photo, video, film, illustration). Other crafts keep the single scope multiplier.
const LICENSING_CATEGORIES = ["Film And Tv", "Visual And Graphic Arts"];
const LICENSING_ROLE = /photo|video|film|cinemat|illustrat|director|editor|animat/i;
export function hasLicensing(category, roleName) {
  return LICENSING_CATEGORIES.includes(category) || LICENSING_ROLE.test(roleName || "");
}

/** Combined usage multiplier: scope x term x exclusivity. */
export function usageFactor({ usage, usageTerm, exclusive }) {
  return (usageRightsMods[usage] || 1) * (usageTermMods[usageTerm] || 1) * (exclusive ? EXCLUSIVITY_MOD : 1);
}

export const clientMods = { Individual: 1.0, Startup: 1.2, Agency: 1.5, Corporate: 2.2 };

/**
 * The client adjustment a quote uses, counted once. A saved client's own rate multiplier, when it has one (anything but 1), is that client's rate and takes the
 * place of the client type's; a client left at 1, or a quote with no saved client, is priced by the client type. (Before 2026-12-12 both applied, so a
 * Corporate client saved at x2.2 was charged x2.2 twice.)
 */
export function clientAdjustment(clientType, clientMultiplier = 1) {
  const own = Number(clientMultiplier);
  const typeMult = clientMods[clientType] || 1;
  return Number.isFinite(own) && own > 0 && own !== 1 ? { mult: own, own: true, typeMult } : { mult: typeMult, own: false, typeMult };
}

/**
 * The quote. The work (rate x quantity, then complexity, usage, client, rush, revisions) is padded by the buffer; supplies and travel are passed on at
 * cost, as the ledger says; the platform fee is on everything the client pays, since the platform takes its cut of the whole invoice. The fair price never
 * goes under $50. Budget is 80% of fair, premium 130%.
 */
export function calcPrice(job) {
  const f = buildInvoiceFigures({ ...job, baseRate: job.baseRate, units: job.units }, job.clientMultiplier ?? 1);
  const fair = f.totalDue;
  const pre = f.work + f.materialsTotal + f.travelTotal;
  // share of the price that is the usage licence (the rest is the creative fee); the platform fee scales both alike
  const licenseFrac = pre > 0 && f.uM > 1 ? (f.work - f.work / f.uM) / pre : 0;
  return { low: fair * 0.8, fair, premium: fair * 1.3, travel: f.travelTotal, licenseFrac, usageFactor: f.uM };
}

/**
 * The same figures step by step, for the price step's ledger and the PDF: every multiplier, the work after the buffer, what is passed on at cost, the fee.
 */
export function buildInvoiceFigures(job, clientMultiplier = 1.0) {
  const baseRate = job.baseRate ?? 25;
  const units = job.units ?? 1;
  const base = baseRate * units;
  const cM = complexityMods[job.complexity] || 1;
  const uM = usageFactor(job);
  const client = clientAdjustment(job.clientType, clientMultiplier);
  const clM = client.mult;
  const rushM = job.rush ? 1.3 : 1;
  const revM = job.revisions === 0 ? 0.95 : job.revisions <= 2 ? 1 : 1.15;
  const subtotal = base * cM * uM * clM * rushM * revM; // the work, adjusted once for the client
  const bufferPct = Number(job.buffer) || 0;
  const work = subtotal * (1 + bufferPct / 100); // the buffer pads the work: scope creep and slow payers are about the work, not the receipts
  const materialsTotal = Number(job.materialsCost) || 0; // passed on at cost
  const travelTotal = Number(job.travelExpense) || 0; // passed on at cost
  const afterClient = work + materialsTotal + travelTotal; // everything before the platform fee
  const platformPct = Number(job.platformFee) || 0;
  const platformFeeAmount = afterClient * (platformPct / 100);
  const totalDue = Math.max(afterClient + platformFeeAmount, 50);

  return {
    base,
    baseRate,
    units,
    cM,
    uM,
    clM,
    ownClientRate: client.own, // true: the saved client's own rate replaced the client type's
    typeMult: client.typeMult,
    rushM,
    revM,
    subtotal,
    work,
    materialsTotal,
    travelTotal,
    clientMultiplier,
    preClient: subtotal + materialsTotal + travelTotal,
    afterClient,
    bufferPct,
    platformPct,
    platformFeeAmount,
    totalDue,
  };
}
