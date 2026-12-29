import { usageWords } from "../../utils/pricing";
import { modelKind, sizesOf, unitNoun } from "../../utils/rateModels";
import { countOf, money } from "./common";

/**
 * The quote on screen as plain text, to paste into a message or an email: what the work is, how much of it, what the client gets (usage, revisions,
 * rush, supplies, travel) and the price you picked. Complexity, client type, buffer and fees shape the price but are yours, so they are not named,
 * and neither is the tier: the client sees one total.
 *
 *   Photography · Standard Session
 *   2 hours
 *   Usage: Commercial, 1 year, competitors kept out
 *   1 revision included
 *   Creative fee $168 + usage licence $235
 *   Total: $403
 * (two hours at $60, Complex, Fair; the Price step's own "Price split" shows the same two figures)
 */
// rights: the usage answers this craft asks, as the Price step shows them (src/utils/pricing.js rightsFor); a craft with no usage question has no Usage line
export function quoteText({ role, model, form, price, tier, rights, materialsCost }) {
  const noun = unitNoun(model);
  const percent = modelKind(model) === "percent" && !!form.deal;
  const lines = [`${role.name} · ${model.type}${form.size && sizesOf(model) ? ` · ${form.size}` : ""}`];
  lines.push(percent ? `${Number(form.deal.pct ?? model.base)}% of ${money(form.deal.amount)}` : countOf(form.units, noun));
  const use = usageWords(rights || {}).join(", ");
  if (use) lines.push(`Usage: ${use}`);
  const rev = form.revisions === "" || form.revisions == null ? NaN : Number(form.revisions);
  if (Number.isFinite(rev)) lines.push(rev === 0 ? "No revisions included" : `${rev} ${rev === 1 ? "revision" : "revisions"} included`);
  if (form.rush) lines.push("Rush delivery");
  if (materialsCost > 0) lines.push(`Supplies: ${money(materialsCost)}`);
  const travel = Number(form.travelExpense) || 0;
  if (travel > 0) lines.push(`Travel: ${money(travel)}`);
  const total = price[tier];
  if (price.licenseFrac > 0) lines.push(`Creative fee ${money(total * (1 - price.licenseFrac))} + usage licence ${money(total * price.licenseFrac)}`);
  lines.push(`Total: ${money(total)}`);
  return lines.join("\n");
}

/** Puts text on the clipboard: the Clipboard API where the page is secure, else the older copy command (a page opened over the local network, in
 *  development). Resolves when it worked; rejects when the browser refused both, so the caller can show the text to copy by hand. Focus stays put. */
export function copyText(text) {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText && window.isSecureContext) return navigator.clipboard.writeText(text);
  return new Promise((resolve, reject) => {
    const back = document.activeElement;
    const box = document.createElement("textarea");
    box.value = text;
    box.setAttribute("readonly", "");
    Object.assign(box.style, { position: "fixed", top: "0", left: "0", opacity: "0", pointerEvents: "none" });
    document.body.appendChild(box);
    box.select();
    box.setSelectionRange(0, text.length);
    let ok = false;
    try { ok = document.execCommand("copy"); } catch { ok = false; }
    box.remove();
    back?.focus?.({ preventScroll: true });
    if (ok) resolve(); else reject(new Error("The browser would not copy"));
  });
}
