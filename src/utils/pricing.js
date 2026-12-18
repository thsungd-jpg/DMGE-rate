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

export function calcPrice({
  baseRate,
  units,
  complexity,
  usage,
  usageTerm,
  exclusive,
  rush,
  revisions,
  materialsCost,
  platformFee,
  buffer,
  clientType,
  travelExpense,
  clientMultiplier = 1.0,
}) {
  const base = baseRate * units;
  const cM = complexityMods[complexity] || 1;
  const uM = usageFactor({ usage, usageTerm, exclusive });
  const clM = clientMods[clientType] || 1;
  const rushM = rush ? 1.3 : 1;
  const revM = revisions === 0 ? 0.95 : revisions <= 2 ? 1 : 1.15;
  const subtotal = base * cM * uM * rushM * revM * clM;
  const withMats = subtotal + (Number(materialsCost) || 0);
  const travel = Number(travelExpense) || 0;
  // Share of the price that is the usage licence (the rest is the creative fee). Client multiplier and fees scale both.
  const preClient = withMats + travel;
  const licenseFrac = preClient > 0 && uM > 1 ? (subtotal - subtotal / uM) / preClient : 0;
  const bufferM = 1 + (Number(buffer) || 0) / 100; // contingency for scope creep and slow payers
  const final = (withMats + travel) * clientMultiplier * bufferM;
  const withFee = final * (1 + (Number(platformFee) || 0) / 100);
  const fair = Math.max(withFee, 50);
  return { low: fair * 0.8, fair, premium: fair * 1.3, travel, licenseFrac, usageFactor: uM };
}

/**
 * Line-item breakdown matching calcPrice (for PDF). Uses stored job fields + client multiplier.
 */
export function buildInvoiceFigures(job, clientMultiplier = 1.0) {
  const baseRate = job.baseRate || 25;
  const units = job.units || 1;
  const base = baseRate * units;
  const cM = complexityMods[job.complexity] || 1;
  const uM = usageFactor(job);
  const clM = clientMods[job.clientType] || 1;
  const rushM = job.rush ? 1.3 : 1;
  const revM = job.revisions === 0 ? 0.95 : job.revisions <= 2 ? 1 : 1.15;
  const subtotal = base * cM * uM * rushM * revM * clM;
  const materialsTotal = Number(job.materialsCost) || 0;
  const travelTotal = Number(job.travelExpense) || 0;
  const preClient = subtotal + materialsTotal + travelTotal;
  const bufferPct = Number(job.buffer) || 0;
  const afterClient = preClient * clientMultiplier * (1 + bufferPct / 100);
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
    rushM,
    revM,
    subtotal,
    materialsTotal,
    travelTotal,
    clientMultiplier,
    preClient,
    afterClient,
    bufferPct,
    platformPct,
    platformFeeAmount,
    totalDue,
  };
}
