import React, { useEffect, useRef, useState } from "react";
import FloatingDock from "../components/FloatingDock";
import ThemeToggle from "../components/ThemeToggle";
import { Wordmark } from "../components/Brand";
import { TIERS } from "../utils/subscription";
import {
  IconCalc, IconJobs, IconTemplates, IconClients, IconInsights, IconProfile, IconMore, IconBook, IconTag, IconLogout,
  IconTierFree, IconTierPro, IconTierAgency, IconLock,
} from "../icons";
import "../styles/appchrome.css";

const TIER_ICON = { free: IconTierFree, pro: IconTierPro, agency: IconTierAgency };

/**
 * "Skip to content": the first stop for Tab on every app page, a guest's too. Out of sight until it has focus, then a butter pill over the top bar's brand.
 * It takes the focus past the top bar to the page's title (a screen reader says which page this is), so the next Tab is the page's first control; the
 * dock comes after the page. The focus moves by script: a #fragment in the address would be a history entry of its own, and Back and Forward walk the
 * app's pages (App.jsx).
 */
export function SkipToContent({ to = "app-main" }) {
  const skip = (e) => {
    const main = document.getElementById(to);
    if (!main) return;
    e.preventDefault();
    const target = main.querySelector("h1") || main;
    if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1"); // a title takes focus from a script, not from Tab
    target.focus();
  };
  return <a className="app-skip" href={`#${to}`} onClick={skip}>Skip to content</a>;
}

/** Fixed top bar: brand, your rate (editable, Quote page only), plan chip (or, for a guest, Sign up), day/night toggle. */
export function AppTopBar({ tab, userTier, setTab, brand, baseRate, baseRateHasCents, onBaseRateChange, onSignUp }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const inputRef = useRef(null);
  useEffect(() => { if (editing) inputRef.current?.focus(); }, [editing]);

  const commit = () => {
    const n = parseFloat(draft);
    if (!isNaN(n) && n > 0) onBaseRateChange(n);
    setEditing(false);
  };
  const TierIcon = TIER_ICON[userTier] || IconTierFree;
  const tier = TIERS[userTier] || TIERS.free;

  return (
    <header className="app-topbar">
      {brand?.name || brand?.logo ? (
        // white-label (Agency): the freelancer's own logo and name replace the DMGE wordmark
        <button type="button" className="app-brand app-brand--own" onClick={() => setTab("calc")} aria-label={`${brand.name || "Home"}, go to the Quote page`}>
          {brand.logo && <img className="app-brand-logo" src={brand.logo} alt="" />}
          {brand.name && <span className="app-brand-name">{brand.name}</span>}
        </button>
      ) : (
        <button type="button" className="app-brand" onClick={() => setTab("calc")} aria-label="DMGE, go to the Quote page">
          <Wordmark size={19} />
        </button>
      )}
      <div className="app-topbar-right">
        {tab === "calc" && (
          editing ? (
            <label className="app-rate app-rate--edit">
              <span>Rate $</span>
              <input
                ref={inputRef} type="number" inputMode="decimal" value={draft} aria-label="Your rate"
                onChange={(e) => setDraft(e.target.value)} onBlur={commit}
                onKeyDown={(e) => { if (e.key === "Enter") commit(); if (e.key === "Escape") setEditing(false); }}
              />
            </label>
          ) : (
            <button type="button" className="app-rate" onClick={() => { setDraft(String(baseRate)); setEditing(true); }} title="Edit your rate">
              <span>Rate</span>
              <b>${baseRate > 0 && baseRate < 1 ? +Number(baseRate).toFixed(3) : baseRateHasCents ? Number(baseRate).toFixed(2) : Math.round(baseRate)}</b>
            </button>
          )
        )}
        {onSignUp ? (
          // a guest (no account yet): the place to make one, where the plan chip will be
          <button type="button" className="app-tier app-signup" onClick={onSignUp} aria-label="Sign up free">Sign up<span className="app-signup-free" aria-hidden="true">free</span></button>
        ) : (
          <button type="button" className={`app-tier app-tier--${userTier}`} onClick={() => setTab("pricing")} title="Plans">
            <TierIcon size={15} /> {tier.name}
          </button>
        )}
        <div className="app-theme"><ThemeToggle /></div>
      </div>
    </header>
  );
}

/** Focus that came from the keyboard (or a screen reader), not from a mouse click: a click leaves the button focused in Chrome, and that must not hold the dock open. */
const keyboardFocus = (el) => { try { return el.matches(":focus-visible"); } catch { return true; } };

/** Below 768 px the navigation is a tab bar on the bottom edge (the floating dock with its seven names needs about 720 px, and spilled off narrower screens). */
const TAB_BAR = "(max-width: 767px)";
function useTabBar() {
  const [on, setOn] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(TAB_BAR).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(TAB_BAR);
    if (!mq) return undefined;
    const sync = () => setOn(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);
  return on;
}
const SHEET_ID = "app-more";

/** The app's navigation: a tab bar that stays put on phones, a floating dock that tucks itself away on wider screens, and the "More" sheet. */
export function AppDock({ tab, setTab, canViewInsights, onLockedInsights, jobCount, onSignOut }) {
  const tabBar = useTabBar();
  const [sheet, setSheet] = useState(false);
  const sheetRef = useRef(null);

  // Wider screens: the dock slides away after a moment and comes back when the pointer touches the bottom edge, from the handle (pointer and touch), or when
  // the keyboard reaches it. Out of sight it stays in its place in the Tab order and the accessibility tree, so Tab and screen readers still find all seven
  // places; keyboard focus inside brings it back at once (src/styles/dock.css) and holds it while it stays. It shows for a few seconds on every page change,
  // so people learn where it went. The phone tab bar never hides: names and places stay put. The Quote step bar follows via <html data-dock> (shown,
  // hidden or tabbar).
  const [shown, setShown] = useState(true);
  const wrapRef = useRef(null), timer = useRef(0), hover = useRef(false), focused = useRef(false), sheetOpen = useRef(false), barRef = useRef(tabBar);
  sheetOpen.current = sheet;
  barRef.current = tabBar;
  const hideSoon = (ms) => {
    clearTimeout(timer.current);
    if (barRef.current) return;
    timer.current = setTimeout(() => { if (!barRef.current && !hover.current && !focused.current && !sheetOpen.current) setShown(false); }, ms);
  };
  const reveal = (ms) => { clearTimeout(timer.current); setShown(true); if (ms) hideSoon(ms); };
  useEffect(() => { reveal(2600); }, [tab, tabBar]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onMove = (e) => {
      if (e.pointerType === "touch") return;
      if (e.clientY >= window.innerHeight - 24) { reveal(1800); return; }
      const top = document.querySelector(".qw-top"); // the Quote page's sound and Tutorial buttons hide with the dock; pointing near them brings both back
      if (top) { const r = top.getBoundingClientRect(); if (e.clientX > r.left - 30 && e.clientX < r.right + 30 && e.clientY > r.top - 24 && e.clientY < r.bottom + 30) reveal(1800); }
    };
    const onDown = (e) => { if (e.pointerType === "touch" && !e.target.closest(".lq-dock-wrap, .lq-dock-sheet")) hideSoon(150); };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerdown", onDown, { passive: true });
    return () => { window.removeEventListener("pointermove", onMove); document.removeEventListener("pointerdown", onDown); clearTimeout(timer.current); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    document.documentElement.dataset.dock = tabBar ? "tabbar" : shown ? "shown" : "hidden";
    return () => { delete document.documentElement.dataset.dock; };
  }, [shown, tabBar]);
  useEffect(() => { if (!sheet) hideSoon(1600); }, [sheet]); // eslint-disable-line react-hooks/exhaustive-deps

  // close the sheet on outside click / Esc (focus goes back to More) / navigation / switching between the bar and the dock
  useEffect(() => { setSheet(false); }, [tab, tabBar]);
  useEffect(() => {
    if (!sheet) return undefined;
    const onDown = (e) => { if (sheetRef.current && !sheetRef.current.contains(e.target) && !e.target.closest(".lq-dock")) setSheet(false); };
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      const inside = sheetRef.current?.contains(document.activeElement);
      setSheet(false);
      if (inside) wrapRef.current?.querySelector(`[aria-controls="${SHEET_ID}"]`)?.focus();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [sheet]);

  const quote = { id: "calc", label: "Quote", icon: <IconCalc size={20} /> };
  const jobs = { id: "history", label: "Jobs", icon: <IconJobs size={20} />, badge: jobCount || "" };
  const templates = { id: "templates", label: "Templates", icon: <IconTemplates size={20} /> };
  const clients = { id: "clients", label: "Clients", icon: <IconClients size={20} /> };
  const insights = { id: "analytics", label: "Insights", icon: canViewInsights ? <IconInsights size={20} /> : <IconLock size={20} /> };
  const profile = { id: "profile", label: "Profile", icon: <IconProfile size={20} /> };
  const more = { id: "more", label: "More", icon: <IconMore size={20} />, expanded: sheet, controls: SHEET_ID };
  // five places fit a phone with their names; Insights and Profile join the sheet there
  const items = tabBar ? [quote, jobs, templates, clients, more] : [quote, jobs, templates, clients, insights, profile, more];
  const inSheet = tabBar ? ["analytics", "profile", "tutorial", "pricing"] : ["tutorial", "pricing"];
  const active = inSheet.includes(tab) ? "more" : tab === "invoice_editor" ? "history" : tab;

  const select = (id) => {
    if (id === "more") { setSheet((s) => !s); return; }
    if (id === "analytics" && !canViewInsights) { setSheet(false); onLockedInsights(); return; }
    setTab(id);
  };
  const sheetItems = [
    ...(tabBar ? [
      { id: "analytics", label: "Insights", icon: canViewInsights ? <IconInsights size={19} /> : <IconLock size={19} />, tag: canViewInsights ? null : "Agency" },
      { id: "profile", label: "Profile", icon: <IconProfile size={19} /> },
    ] : []),
    { id: "tutorial", label: "Tutorial", icon: <IconBook size={19} /> },
    { id: "pricing", label: "Plans & billing", icon: <IconTag size={19} /> },
  ];

  return (
    <>
      <div
        className="lq-dock-wrap" ref={wrapRef} data-hidden={!tabBar && !shown}
        onPointerEnter={(e) => { if (e.pointerType !== "touch") { hover.current = true; reveal(); } }}
        onPointerLeave={(e) => { if (e.pointerType !== "touch") { hover.current = false; hideSoon(900); } }}
        onFocus={(e) => { if (keyboardFocus(e.target)) { focused.current = true; reveal(); } }}
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) { focused.current = false; hideSoon(900); } }}
      >
        <FloatingDock position="bottom" items={items} activeId={active} onSelect={select} ariaLabel="App navigation" className={tabBar ? "lq-dock--tabbar" : ""} />
        {!tabBar && (
          // for the pointer and touch, and by name for voice control and screen readers; no stop for Tab, which reaches the places themselves (a Tab stop
          // here used to bring the dock back, hide the handle under the focus and drop the focus to the page)
          <button
            type="button" className="lq-dock-handle" tabIndex={-1} aria-label="Show navigation" aria-expanded={shown}
            onClick={(e) => { reveal(4500); if (e.detail === 0) requestAnimationFrame(() => wrapRef.current?.querySelector('[aria-current="page"]')?.focus()); }}
          ><i /></button>
        )}
      </div>
      {/* after the dock in the page, so Tab goes from More into it; a disclosure (More says whether it is open), not a menu that would need arrow keys */}
      {sheet && (
        <div className={`lq-dock-sheet${tabBar ? " lq-dock-sheet--tabbar" : ""}`} ref={sheetRef} id={SHEET_ID} role="group" aria-label="More">
          {sheetItems.map((s) => (
            <button key={s.id} type="button" aria-current={tab === s.id ? "page" : undefined} onClick={() => select(s.id)}>
              {s.icon} <span>{s.label}</span>{s.tag && <span className="lq-dock-sheet-tag">{s.tag}<span className="sr-only"> plan</span></span>}
            </button>
          ))}
          <button type="button" onClick={onSignOut}><IconLogout size={19} /> <span>Sign out</span></button>
        </div>
      )}
    </>
  );
}
