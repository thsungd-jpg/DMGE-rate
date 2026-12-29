import React, { useEffect, useRef, useState } from "react";
import { Go } from "../../world/controls";
import { buildInvoiceFigures, EXCLUSIVITY_MOD, hasLicensing, rightsFor, usageLabel, usageRightsMods, usageTermMods, usageWords } from "../../utils/pricing";
import { modelKind, sizesOf, unitNoun } from "../../utils/rateModels";
import { IconCheck, IconCopy, IconStar, IconTemplates } from "../../icons";
import { countOf, fitFor, money, rateText, reduced } from "./common";
import { CLIENT, COMPLEXITY, EXCLUSIVITY, TERM, USAGE } from "./describe";
import { copyText, quoteText } from "./quoteText";

const TIERS = [
  { key: "low", name: "Budget", note: "20% under fair", tone: "blue" },
  { key: "fair", name: "Fair", note: "Your baseline", tone: "mint", star: true },
  { key: "premium", name: "Premium", note: "30% over fair", tone: "pink" },
];
// calcPrice (src/utils/pricing.js) never puts the fair price under $50, an existing rule: small jobs (a word, an image, a sound effect) are rounded up to it.
// Budget is 80% of that fair price, so at the minimum it comes in under $50, and the page says so.
const MIN_FAIR = 50;

// The last step: three honest prices, what you keep, and what the price is based on. Save sits in the step bar where Next was (QuoteJourney.jsx), so it
// is always in reach; Copy quote is on the price itself; Start over waits at the end of the page, away from Save, and the page offers Undo after it.
export default function PriceStation({ ctx, onRestart, goTo }) {
  const { baseRate, category, clients, selectedClientId, form, guest, materialsCost, model, price, profile, rate, role, selectedTier, setNewTemplateForm, setSelectedTier, setShowSaveTemplateModal } = ctx;
  const takeTax = Math.min(60, Math.max(0, Number(profile?.rateFinder?.taxRate ?? 25)));
  const licensing = hasLicensing(category, role.name), term = form.usageTerm === null ? null : form.usageTerm || "1 year"; // null: clicked off on the Rights step
  const noun = unitNoun(model), percent = modelKind(model) === "percent" && !!form.deal;
  // how the work may be used, for the summary, the ledger and the copied quote: only what this craft's Rights step asks (nothing for a cake), and only what
  // was picked (a choice clicked off on its step is left out, not shown as a default)
  const rights = rightsFor(category, role.name, { ...form, usageTerm: term });
  const use = usageWords(rights).join(" · ");
  const tier = TIERS.find((t) => t.key === selectedTier);

  // Copy quote: the button says Copied for a moment; where the browser will not copy, the text appears, selected, to copy by hand
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(null);
  const boxRef = useRef(null);
  useEffect(() => { if (!copied) return undefined; const t = setTimeout(() => setCopied(false), 2500); return () => clearTimeout(t); }, [copied]);
  useEffect(() => { setCopied(false); setManual(null); }, [selectedTier, price]);
  useEffect(() => { if (manual) { boxRef.current?.focus({ preventScroll: true }); boxRef.current?.select(); } }, [manual]);
  const copy = () => {
    const text = quoteText({ role, model, form, price, tier: selectedTier, rights, materialsCost });
    copyText(text).then(() => { setManual(null); setCopied(true); }, () => setManual(text));
  };

  if (!price) return <p className="qw-small qw-in">Working out your price…</p>;

  // a price built on no rate is $0: say what is missing instead of showing it
  if (!(baseRate > 0)) {
    const deal = rate.wanted === "deal";
    return (
      <div className="qw-in qw-note">
        <span className="qw-paper-lab">Not quite yet</span>
        <p className="qw-paper-small" style={{ fontSize: 16 }}>{deal ? "Add the deal amount to see your fee." : "Set your rate to see a price."}</p>
        <div className="qw-paper-row" style={{ marginTop: 14 }}>
          <Go tone="mint" className="qw-go--sm" onClick={() => goTo(deal ? "job" : "rate")}>{deal ? "Back to the deal" : "Back to the rate"}</Go>
        </div>
      </div>
    );
  }

  // The figures calcPrice worked with, step by step. The ledger further down lays them out, and it stays hidden if they ever disagree with the price shown.
  const cm = (clients || []).find((c) => c.id === selectedClientId)?.rateMultiplier || 1;
  const fig = buildInvoiceFigures({ ...form, ...rightsFor(category, role.name, form), baseRate, materialsCost }, cm); // the same answers App priced with
  const ledger = Math.abs(fig.totalDue - price.fair) <= 0.01;
  // The minimum is judged on what the job adds up to before the rounding, so a job that comes to exactly $50 is not called one.
  const jobTotal = fig.afterClient + fig.platformFeeAmount;
  const minimum = ledger && jobTotal < MIN_FAIR - 0.005;

  return (
    <>
      <div className="qw-in qw-note">
        <span className={`qw-stamp qw-tone-${tier?.tone || "mint"}`}>{tier?.name}</span>
        <span className="qw-paper-lab">Estimated total</span>
        <b className="qw-total" style={{ "--fit": fitFor(money(price[selectedTier]), 7) }} aria-live="polite">{money(price[selectedTier])}</b>
        <span className="qw-paper-small" role="status">You keep about <b>{money(price[selectedTier] * (1 - takeTax / 100))}</b> after a {takeTax}% tax set-aside.</span>
        {minimum && <span className="qw-paper-small">The job itself adds up to {rateText(jobTotal)}, so the fair price is rounded up to the ${MIN_FAIR} minimum. Budget takes 20% off that, so it comes in under ${MIN_FAIR}.</span>}
        {ledger && <span className="qw-paper-small"><button type="button" className="qw-link" onClick={() => document.getElementById("qw-how-sec")?.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" })}>See how it was worked out ↓</button></span>}
        <div className="qw-note-acts">
          <Go tone="blue" className="qw-go--sm" icon={copied ? <IconCheck size={18} /> : <IconCopy size={18} />} onClick={copy}>{copied ? "Copied" : "Copy quote"}</Go>
        </div>
        {manual && (
          <div className="qw-copyhand">
            <label className="qw-paper-small" htmlFor="qw-copybox">This browser would not copy it for you. Select the text and copy it.</label>
            <textarea id="qw-copybox" className="qw-copybox" ref={boxRef} readOnly rows={manual.split("\n").length} value={manual} />
          </div>
        )}
        <span className="sr-only" role="status">{copied ? "Quote copied. Paste it into a message or an email." : ""}</span>
      </div>
      {price.licenseFrac > 0 && (
        <dl className="qw-split qw-in" aria-label="Price split">
          <div><dt>Creative fee</dt><dd>{money(price[selectedTier] * (1 - price.licenseFrac))}</dd></div>
          <div><dt>Usage licence</dt><dd>{money(price[selectedTier] * price.licenseFrac)}</dd></div>
        </dl>
      )}
      <div className="qw-tiers qw-in" role="group" aria-label="Choose a price tier">
        {TIERS.map((t) => {
          const text = money(price[t.key]);
          return (
            <button key={t.key} type="button" className={`qw-tier qw-tone-${t.tone}`} aria-pressed={selectedTier === t.key} onClick={() => setSelectedTier(t.key)}>
              <span className="qw-tier-name">{t.name}{t.star && <IconStar size={12} />}</span>
              <b style={{ "--fit": fitFor(text) }}>{text}</b>
              <small>{t.note}</small>
            </button>
          );
        })}
      </div>
      {/* templates live in an account, so a guest gets the note instead (their Save, in the step bar, asks for a free account: src/app/GuestAccount.jsx) */}
      {!guest && (
        <div className="qw-actions qw-in">
          <button type="button" className="qw-paperbtn" onClick={() => { setNewTemplateForm({ name: "", notes: "" }); setShowSaveTemplateModal(true); }}><IconTemplates size={17} /><span>Save as template</span></button>
        </div>
      )}
      {guest && <p className="qw-small qw-in qw-guestnote">Saving needs a free account. No card needed.</p>}
      {ledger && <Breakdown ctx={ctx} fig={fig} minimum={minimum} licensing={licensing} rights={rights} term={term} noun={noun} percent={percent} />}
      <ul className="qw-summary qw-in" aria-label="What this price is based on">
        <li className="qw-tone-lilac">{role.name}</li>
        {form.size && sizesOf(model) && <li className="qw-tone-blue">{form.size}</li>}
        {percent
          ? <li className="qw-tone-mint">{Number(form.deal.pct ?? model.base)}% of {money(form.deal.amount)}</li>
          : <>
              <li className="qw-tone-mint">{countOf(form.units, noun)}</li>
              <li className="qw-tone-butter">{rateText(baseRate)} {String(model.unit).replace("per hour", "per hr")}</li>
            </>}
        {form.complexity && <li className="qw-tone-butter">{form.complexity}</li>}
        {form.clientType && <li className="qw-tone-blue">{form.clientType}</li>}
        {use && <li className="qw-tone-mint">{use}</li>}
        {form.rush && <li className="qw-tone-pink">Rush</li>}
        {form.buffer > 0 && <li className="qw-tone-lilac">Buffer +{form.buffer}%</li>}
        {materialsCost > 0 && <li className="qw-tone-pink">Supplies {money(materialsCost)}</li>}
      </ul>
      <div className="qw-restart qw-in">
        <button type="button" className="qw-ghost" onClick={onRestart}>Start over</button>
      </div>
    </>
  );
}

const first = (t) => String(t || "").split(". ")[0].replace(/\.$/, "") + ".";

/** "How we got this price": every step from your rate to the fair price, with what it means, then how Budget and Premium come from the fair one.
 *  fig is the price's own figures (PriceStation only shows this when they match the price, so it never explains a different number from the one shown). */
function Breakdown({ ctx, fig, minimum, licensing, rights, term, noun, percent }) {
  const { baseRate, form, model, price } = ctx;
  const savedClient = (ctx.clients || []).find((c) => c.id === ctx.selectedClientId);
  const [open, setOpen] = useState(true);

  const rows = [];
  const sm = ctx.rate?.sizeMult || 1;
  let t = fig.base / sm; // for a model sold in sizes the rate on the first line is the base size's; the size is its own step below
  rows.push({
    name: percent ? "Your cut of the deal" : "Your rate × quantity",
    why: percent ? `${Number(form.deal.pct ?? model.base)}% of ${money(form.deal.amount)}.` : `${rateText(baseRate / sm)} × ${countOf(form.units, noun)}.`,
    total: t,
  });
  const times = (name, mult, why) => { if (mult === 1) return; t *= mult; rows.push({ name, mult, why: first(why), total: t }); };
  times(`Size · ${form.size}`, sm, "A different size scales the rate (print cost follows the paper).");
  times(`Complexity · ${form.complexity}`, fig.cM, COMPLEXITY[form.complexity]);
  times(`Usage · ${usageLabel(rights.usage)}`, usageRightsMods[rights.usage] || 1, USAGE[rights.usage]); // no row for a craft with no usage question
  if (licensing) {
    times(`Licence term · ${term}`, usageTermMods[term] || 1, TERM[term]);
    if (form.exclusive) times("Competitors kept out", EXCLUSIVITY_MOD, EXCLUSIVITY["Kept out"]);
  }
  // the client counts once: a saved client's own rate when it has one, in place of the client type's (src/utils/pricing.js clientAdjustment)
  if (fig.ownClientRate) times(`Client · ${savedClient?.name || "saved client"}'s own rate`, fig.clM, `Set on this client in Clients, in place of the ${form.clientType ? `${form.clientType} ×${fig.typeMult}` : "client type"} rate`);
  else times(`Client · ${form.clientType}`, fig.clM, CLIENT[form.clientType]);
  times("Rush delivery", fig.rushM, "A faster turnaround costs 30% more");
  times(Number(form.revisions) === 0 ? "No revisions" : `Revisions · ${form.revisions} included`, fig.revM, fig.revM < 1 ? "None included, so a small discount" : "Three or more rounds of revisions take extra time");
  times(`Buffer · ${fig.bufferPct}%`, 1 + fig.bufferPct / 100, "Contingency on the work, for scope creep and slow payers");
  if (fig.materialsTotal > 0) { t += fig.materialsTotal; rows.push({ name: "Supplies", add: fig.materialsTotal, why: "What the materials cost, passed on at cost.", total: t }); }
  if (fig.travelTotal > 0) { t += fig.travelTotal; rows.push({ name: "Travel", add: fig.travelTotal, why: "Your travel costs, added as they are.", total: t }); }
  if (fig.platformFeeAmount > 0) { t += fig.platformFeeAmount; rows.push({ name: `Platform fee · ${fig.platformPct}%`, add: fig.platformFeeAmount, why: "The payment processor's cut, so it does not come out of your fee.", total: t }); }
  if (minimum) rows.push({ name: "Minimum fair price", why: `The fair price never goes under $${MIN_FAIR}, so a smaller job is rounded up to it.`, total: MIN_FAIR });
  // the price tiles show whole dollars, so the ledger ends on the same figure; when the exact amount has cents it says so (otherwise $801 above would meet $800.80 below)
  const cents = Math.abs(fig.totalDue - Math.round(fig.totalDue)) > 0.004;

  return (
    <section className="qw-in qw-group" id="qw-how-sec" aria-label="How this price was worked out">
      {!open && <button type="button" className="qw-paperbtn" aria-expanded="false" aria-controls="qw-how" onClick={() => setOpen(true)}><span>How was this worked out?</span></button>}
      {open && (
        <div className="qw-paper qw-how" id="qw-how">
          <div className="qw-how-head">
            <span className="qw-paper-lab">How we got your fair price</span>
            <button type="button" className="qw-link" aria-expanded="true" aria-controls="qw-how" onClick={() => setOpen(false)}>Hide</button>
          </div>
          <ol className="qw-how-list">
            {rows.map((r, i) => (
              <li key={i}>
                <div><b>{r.name}</b><small>{r.why}</small></div>
                <div className="qw-how-num">{r.mult && <i>×{+r.mult.toFixed(3)}</i>}{r.add != null && <i>+{rateText(r.add)}</i>}<b>{rateText(r.total)}</b></div>
              </li>
            ))}
            <li className="qw-how-total"><div><b>Fair price</b><small>What you quote if nothing else changes.{cents && ` Worked out to ${rateText(fig.totalDue)}; the prices on this page are shown to the nearest dollar.`}</small></div><div className="qw-how-num"><b>{money(fig.totalDue)}</b></div></li>
          </ol>
          <p className="qw-paper-small">
            <b>Budget</b> is 80% of fair ({money(price.low)}{minimum && `, under the $${MIN_FAIR} minimum`}): for a client with a tight budget, or work you really want to win.
            {" "}<b>Premium</b> is 130% of fair ({money(price.premium)}): for a rush, a difficult client, or when your calendar is full.
          </p>
          {rows.length === 1 && <p className="qw-paper-small">Every setting is at its standard value, so nothing adjusted your rate. Change complexity, client or usage on the earlier steps to see them here.</p>}
        </div>
      )}
    </section>
  );
}
