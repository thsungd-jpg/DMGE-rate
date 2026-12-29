import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { Go } from "../world/controls";
import { warmAudio } from "../utils/sfx";
import { IconArrowLeft, IconArrowRight, IconBook, IconCheck, IconVolume, IconVolumeOff } from "../icons";
import { reduced } from "./quote/common";
import { asksUsage } from "../utils/pricing";
import CraftStation from "./quote/CraftStation";
import JobStation from "./quote/JobStation";
import RateStation from "./quote/RateStation";
import { RightsStation, WhoStation } from "./quote/WhoRights";
import ExtrasStation from "./quote/ExtrasStation";
import PriceStation from "./quote/PriceStation";
import "../world/world.css";

// The Quote page as a journey: one station per screen over the scrapbook scene (src/world), in place of the old stack of cards. All the state and every
// handler still come from App through `ctx`, unchanged; this file decides what is shown and in what order, and each station lives in ./quote.

const STATIONS = [
  { id: "craft",  name: "Craft",  title: <>What do you <em>do?</em></>,         hint: "Search for your craft, or browse the fields." },
  { id: "job",    name: "Job",    title: <>Size the <em>job.</em></>,           hint: "How you charge, how much of it, and how demanding it is." },
  { id: "rate",   name: "Rate",   title: <>What should you <em>charge?</em></>, hint: "Your rate for one unit of this job. The next steps adjust it." },
  { id: "who",    name: "Who",    title: <>Who is it <em>for?</em></>,          hint: "Say who is paying, or pick a client you have saved." },
  { id: "rights", name: "Rights", title: <>How will it be <em>used?</em></>,    hint: "What the client may do with the work changes what it is worth." },
  { id: "extras", name: "Extras", title: <>Anything <em>extra?</em></>,         hint: "Optional details that move the price. Open any tag to set it." },
  { id: "price",  name: "Price",  title: <>Your <em>price.</em></>,             hint: "Three honest prices. Pick the one you quote." },
];
const LAST = STATIONS.length - 1;
export const QUOTE_LAST = LAST; // App keeps the step (so Back, a reload and the other pages leave it where it was) and checks it against this
const indexOfStation = (id) => STATIONS.findIndex((s) => s.id === id);

export default function QuoteJourney({ ctx }) {
  const {
    baseRate, category, form, guest, handleAddCustomMaterial, handleCalc, handleReset, handleSave, handleToggleMute, handleUndoReset, matPriceOverrides, matQtys, materialSummary,
    materialsCost, mats, customMaterials, model, muted, price, resetKey, resumed, role, saved, set, setForm, setResumed, setScene, setMatPriceOverrides, setMatQtys,
    setPrice, setTab, step, setStep: setAt,
  } = ctx;

  // A craft whose price doesn't depend on how the work is used (a cake, a tattoo, a day of crew work: src/data/rightsByCraft.js) has no Rights step. The
  // stations keep their places (App, the scene and Price as the last step count on them); the journey steps over Rights, and the rail and the step count
  // leave it out, so those crafts have six steps.
  const skipped = (i) => STATIONS[i]?.id === "rights" && !asksUsage(category, role?.name);
  const steps = STATIONS.filter((_, i) => !skipped(i));
  const stepOf = (i) => steps.indexOf(STATIONS[i]) + 1; // its number on the rail
  const beside = (i, dir) => { let j = i + dir; while (j > 0 && j < LAST && skipped(j)) j += dir; return j; }; // the next station that is shown

  // at: the station on screen. App keeps the step, so it stays where it was while another page is open, and Back, Forward and a reload come back to it.
  // A step that lands on Rights for a craft without one (Back or Forward after the craft changed, a quote kept from before 2026-12-29) shows Extras at
  // once, and App's step follows in a passive effect: App's history effect has by then taken in the move that landed here, so the entry is replaced, and
  // Back still leaves it. (Done from a layout effect, the replace ran first, the arrival was taken as a new move, and every Back came back to Extras.)
  const at = skipped(step) ? beside(step, 1) : step;
  useEffect(() => { if (at !== step) setAt(at, { replace: true }); }, [at, step]); // eslint-disable-line react-hooks/exhaustive-deps
  const stationRef = useRef(null), titleRef = useRef(null), shown = useRef(at); // shown: the station the page last moved to

  // Start over (end of the Price step) clears the quote and opens the first step, which offers Undo: the cleared quote comes back, price and all. The offer
  // lasts until the new quote changes, another craft is picked or another step is opened; it has no timer, so nobody has to race it.
  const [undo, setUndo] = useState(null);
  const freshForm = useRef(null); // the empty quote Start over made; any change to it ends the offer
  const restart = () => { freshForm.current = null; setUndo(handleReset() || null); setAt(0, { replace: true }); };
  const undoRestart = () => { const before = undo; freshForm.current = null; setUndo(null); handleUndoReset(before); setAt(LAST, { replace: true }); };
  useEffect(() => {
    if (!undo) return;
    if (freshForm.current === null) { freshForm.current = form; return; }
    if (form !== freshForm.current) setUndo(null);
  }, [form, undo]);
  useEffect(() => { if (at !== 0) setUndo(null); }, [at]);
  useEffect(() => { setUndo(null); }, [role?.name, model?.type]);

  // A quote that came back after a reload or a closed tab (App, STAYING PUT) says so once, under the title, with Start fresh: that is Start over, and its
  // Undo. The line goes when the quote changes or another step opens. (Its figures are compared, not the object: putting a quote back can hand over an
  // equal copy a moment later, as React's development checks do.)
  const arrived = useRef(null);
  useEffect(() => {
    if (!resumed) { arrived.current = null; return; }
    const now = { at, form: JSON.stringify(form) };
    if (!arrived.current) { arrived.current = now; return; }
    if (now.at !== arrived.current.at || now.form !== arrived.current.form) setResumed(false);
  }, [at, form, resumed, setResumed]);
  const startFresh = () => { setResumed(false); restart(); };

  // The price step always shows a price: arriving on it by Back, Forward or a reload works it out (as Next does), and so does a change made on it (the
  // rate in the top bar).
  useEffect(() => { if (at === LAST && !price) handleCalc(); }, [at, price]); // eslint-disable-line react-hooks/exhaustive-deps

  // moving: arriving at the price makes sure there is one
  const go = (to) => {
    const next = Math.max(0, Math.min(LAST, to));
    if (next === LAST && !price) handleCalc();
    setAt(next);
  };
  const goTo = (id) => go(indexOfStation(id));

  // a new station rises into place; the page is back at the top and the title has focus (so a screen reader announces where you are). Only when the
  // station really changed: not on first load, and not on the second run React's strict mode does in development.
  useLayoutEffect(() => {
    if (shown.current === at) return undefined;
    shown.current = at;
    document.querySelector(".app-wrapper")?.scrollTo({ top: 0 });
    titleRef.current?.focus({ preventScroll: true });
    if (reduced() || !stationRef.current) return undefined;
    const t = gsap.fromTo(stationRef.current.querySelectorAll(".qw-in"), { y: 22, opacity: 0 }, { y: 0, opacity: 1, duration: 0.55, ease: "power3.out", stagger: 0.07, clearProps: "transform,opacity" });
    return () => t.kill();
  }, [at]);

  // the first tap or key anywhere sets the sound system up, so the first Calculate does not pay for it
  useEffect(() => {
    const warm = () => { try { warmAudio(); } catch { /* no audio: nothing to do */ } };
    window.addEventListener("pointerdown", warm, { once: true }); window.addEventListener("keydown", warm, { once: true });
    return () => { window.removeEventListener("pointerdown", warm); window.removeEventListener("keydown", warm); };
  }, []);

  // the scene behind the page lives in App (so it carries over from page to page); this tells it which station the camera belongs at
  useLayoutEffect(() => { setScene(at); }, [at, setScene]);

  const patch = (obj) => { setForm((f) => ({ ...f, ...obj })); setPrice(null); };

  const st = STATIONS[at];
  // the step bar's way forward, as its button names it (Next, Get my price, Save), for the "Skip to" link after the title; none on the price step until there is
  // a price to save
  const forward = at < LAST ? (at === LAST - 1 ? <><span className="qw-opt">Get my price</span><span className="qw-opt-phone">Price</span></> : "Next")
    : price && baseRate > 0 ? (saved && !guest ? "Open Jobs" : "Save") : null;
  const skipForward = (e) => { e.preventDefault(); document.getElementById("qw-forward")?.focus(); }; // by script: a #fragment would be a history entry
  return (
    <>
      <section className="qw" aria-label="Quote">
        <div className="qw-top">
          {form.id && <span className="qw-editing">Editing {form.invoiceNumber}</span>}
          <button type="button" className="qw-icon" aria-label={muted ? "Turn sounds on" : "Turn sounds off"} onClick={handleToggleMute}>
            {muted ? <IconVolumeOff size={19} /> : <IconVolume size={19} />}
          </button>
          <button type="button" className="qw-paperbtn" aria-label="Tutorial" onClick={() => setTab("tutorial")}><IconBook size={17} /><span>Tutorial</span></button>
        </div>

        <p className="sr-only" role="status" aria-live="polite">{`${undo && at === 0 ? "You started a new quote; Undo is just after the title. " : resumed ? "Picked up where you left off; Start fresh is just after the title. " : ""}Step ${stepOf(at)} of ${steps.length}: ${st.name}`}</p>

        <div className="qw-col" ref={stationRef} key={at}>
          <h1 className="qw-title" tabIndex={-1} ref={titleRef}>{st.title}</h1>
          <p className="qw-hint qw-in">{guest && st.id === "who" ? "Say who is paying." : st.hint /* a guest has no saved clients to pick */}</p>
          {/* right after the title in the page, so it is the first thing Tab reaches (the step status above says it to a screen reader) */}
          {undo && at === 0 && (
            <p className="qw-undo qw-in">
              <span>You started a new quote.</span>
              <button type="button" className="qw-link" aria-label="Undo starting over" onClick={undoRestart}>Undo</button>
            </p>
          )}
          {resumed && !undo && (
            <p className="qw-undo qw-resume qw-in">
              <span>Picked up where you left off.</span>
              <button type="button" className="qw-link" onClick={startFresh}>Start fresh</button>
            </p>
          )}
          {/* then, out of sight until Tab reaches it, the way past every choice on the step (the craft step has over 40) to the step bar's way forward;
              "Skip to content" lands on the title just above, so from the top of the page Next is Tab, Enter, Tab, Enter away. One span for the words: the
              link is a flex box, and as flex items of their own "Skip to" and a phone or desktop label lost the space between them */}
          {forward && <a className="qw-skip" href="#qw-forward" onClick={skipForward}><span>Skip to {forward}</span></a>}

          <div className="qw-body">
            {st.id === "craft" && <CraftStation ctx={ctx} />}
            {st.id === "job" && <JobStation ctx={ctx} patch={patch} />}
            {st.id === "rate" && <RateStation ctx={ctx} patch={patch} goTo={goTo} />}
            {st.id === "who" && <WhoStation ctx={ctx} />}
            {st.id === "rights" && <RightsStation ctx={ctx} patch={patch} />}
            {st.id === "extras" && (
              <div className="qw-in">
                <ExtrasStation
                  key={resetKey}
                  form={form} set={set} patch={patch} materialSummary={materialSummary} materialsCost={materialsCost}
                  mats={mats} customMaterials={customMaterials} matPriceOverrides={matPriceOverrides} matQtys={matQtys}
                  setMatQtys={setMatQtys} setMatPriceOverrides={setMatPriceOverrides} onAddCustom={handleAddCustomMaterial}
                />
              </div>
            )}
            {st.id === "price" && <PriceStation ctx={ctx} goTo={goTo} onRestart={restart} />}
          </div>
        </div>
        <div className="qw-scrim" aria-hidden="true" />
        <nav className="qw-bar" aria-label="Quote steps">
          <button type="button" className="qw-back" aria-label="Back" disabled={at === 0} onClick={() => go(beside(at, -1))}><IconArrowLeft size={18} /><span>Back</span></button>
          <ol className="qw-rail">
            {STATIONS.map((s, i) => !skipped(i) && (
              <li key={s.id}>
                <button
                  type="button" className={"qw-stop" + (i < at ? " is-done" : "")} aria-current={i === at ? "step" : undefined}
                  aria-label={`Step ${stepOf(i)} of ${steps.length}: ${s.name}`} onClick={() => go(i)}
                >
                  <i className="qw-dot" /><span className="qw-stop-name">{s.name}</span>
                </button>
              </li>
            ))}
          </ol>
          {at < LAST && <Go id="qw-forward" icon={<IconArrowRight size={19} />} onClick={() => go(beside(at, 1))}>{forward}</Go>}
          {/* the last step's way forward is Save, in the same place Next was, so it never sits below the fold (a guest's opens the free-account dialog) */}
          {at === LAST && price && baseRate > 0 && (
            // once saved, the same press opens Jobs: pressing "Saved" again used to file the quote a second time, with the next invoice number
            <Go id="qw-forward" tone={saved ? "mint" : "pink"} icon={saved ? <IconCheck size={19} /> : null} onClick={saved && !guest ? () => setTab("history") : handleSave}
              aria-label={saved && !guest ? "Saved to Jobs. Open Jobs" : undefined}>
              {guest ? <><span className="qw-opt">Save this quote</span><span className="qw-opt-phone">Save</span></>
                : saved ? <><span className="qw-opt">Saved · Open Jobs</span><span className="qw-opt-phone">Saved</span></>
                : <><span className="qw-opt">Save to Jobs</span><span className="qw-opt-phone">Save</span></>}
            </Go>
          )}
        </nav>

      </section>
    </>
  );
}
