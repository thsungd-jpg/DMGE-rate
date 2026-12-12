// What the landing says about DMGE, worked out from the app's own data so it cannot drift from the product:
//   EXAMPLE  a real quote: a starter rate from the craft data, priced by the same engine the Quote page uses (calcPrice);
//   CRAFTS   how many fields and roles the Quote page offers, and a few real role names;
//   PLANS    the tiers' list prices, offer and perks, from the same source as the in-app Plans page and upgrade dialog (src/screens/plans/planData.js).
// Only the wording is typed in here; every figure is computed. Change a starter rate, a multiplier or a tier limit and the landing follows.
import rolesData from "../processed_roles.json";
import { buildRoleData } from "../data/allRoles";
import { FEATURED } from "../data/featuredCrafts";
import { calcPrice, clientMods, usageFactor } from "../utils/pricing";
import { TIERS } from "../utils/subscription";
import { planBullets, promoLine } from "../screens/plans/planData";

// ── the example quote: a commercial photo day for a startup client, one year of usage ──
const photo = FEATURED["Featured Crafts"].roles.find((r) => r.name === "Photography");
const dayRate = photo.models.find((m) => m.type === "Commercial / Editorial Day Rate");
const job = { units: 1, complexity: "Standard", usage: "Commercial", usageTerm: "1 year", exclusive: false, clientType: "Startup", rush: false, revisions: 2 };
const price = calcPrice({ baseRate: dayRate.base, ...job, materialsCost: 0, platformFee: 0, buffer: 0, travelExpense: 0 });
const use = usageFactor(job), client = clientMods[job.clientType];
const base = dayRate.base * job.units;
export const TAX_SET_ASIDE = 25; // the Quote page's default tax set-aside, in percent
export const EXAMPLE = {
  title: "Commercial photo day · startup client",
  // the steps from the rate to the fair price, as the Quote page's ledger shows them (standard complexity and two revisions are x1, so they are not steps)
  rows: [
    { label: "Day rate × 1 day", value: base },
    { label: "Commercial use, 1 year", mult: use, value: base * use },
    { label: "Startup client", mult: client, value: base * use * client },
  ],
  budget: price.low,
  fair: price.fair,
  premium: price.premium,
  licence: price.fair * price.licenseFrac,
  fee: price.fair * (1 - price.licenseFrac),
  keep: price.fair * (1 - TAX_SET_ASIDE / 100),
};

// ── the crafts: counted the same way the Quote page and PRODUCT.md count them (roles summed over fields) ──
const fields = buildRoleData(rolesData);
const roleNames = new Set(Object.values(fields).flatMap((f) => f.roles.map((r) => r.name)));
const roleCount = Object.values(fields).reduce((n, f) => n + f.roles.length, 0);
// a spread of real roles across very different fields; any name the data does not have is skipped, so the list can only ever show real roles
const SHOWN = ["Photography", "Logo Designer", "Music Producer / Beatmaker", "Tattoo Artist", "Baker / Cake Designer", "Wedding Planner", "UI / UX Designer", "Audiobook Narrator"]
  .filter((name) => roleNames.has(name));
export const CRAFTS = { fields: Object.keys(fields).length, roles: roleCount, shown: SHOWN, more: roleCount - SHOWN.length };

// ── the plans: the same bullets and offer the app shows ──
export const PLANS = ["free", "pro", "agency"].map((key) => ({
  key, name: TIERS[key].name,
  monthly: TIERS[key].prices?.monthly || 0, annual: TIERS[key].prices?.annual || 0,
  offer: TIERS[key].prices ? promoLine("month") : null,
  bullets: planBullets(key),
}));

/** $1,920 (whole dollars), as the Quote page shows prices. */
export const dollars = (n) => "$" + Math.round(Number(n) || 0).toLocaleString("en-US");
/** ×1.6 */
export const times = (m) => "×" + +Number(m).toFixed(2);
