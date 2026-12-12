// STAYING PUT: what survives a reload, a phone putting the tab to sleep, and the browser's Back button (used by src/App.jsx).
//
// The quote being worked on is a draft. This tab keeps it (sessionStorage) for everyone; an account also keeps a copy on this device (localStorage), so
// a closed tab does not lose it either. Every draft names its owner ("guest", or the account's id) and is only ever given back to that owner. A tab that
// has dropped its draft (the quote was saved, or there is nothing in it yet) remembers that it did, so a reload never brings in another tab's quote.
//
// The page and the Quote step live in the browser's own history: every move inside the app is an entry (history.state.dmge = { tab, step, job, y, from }),
// so Back and Forward walk through the app instead of leaving it, and a reload opens on the entry it was on, scrolled where it was.

const TAB_DRAFT = "dmge-draft"; // sessionStorage: { owner, tabId, quote | null }
const DEVICE_DRAFT = "rateapp_draft"; // localStorage, accounts only: { owner, tabId, at, quote } (beside the app's other rateapp_ keys)
const TAB_ID = "dmge-tab"; // sessionStorage: which tab wrote a device draft, so dropping one tab's draft never drops another's
const INVOICE_DRAFT = "dmge-invoice"; // sessionStorage: { jobId, sheet, email }, the invoice being edited in this tab
const DEVICE_DAYS = 30; // a device draft older than this is not offered back

const keep = (where) => ({
  get(k) { try { return JSON.parse(where().getItem(k) || "null"); } catch { return null; } },
  set(k, v) { try { where().setItem(k, JSON.stringify(v)); } catch { /* storage off or full: this page still holds it */ } },
  drop(k) { try { where().removeItem(k); } catch { /* nothing kept */ } },
});
const inTab = keep(() => window.sessionStorage);
const onDevice = keep(() => window.localStorage);

function tabId() {
  let id = inTab.get(TAB_ID);
  if (!id) { id = Math.random().toString(36).slice(2, 10); inTab.set(TAB_ID, id); }
  return id;
}

/** Whether a quote holds anything worth getting back: a step past the first, a price, a saved job being edited, or a craft picked. A quote that is saved
 * and unchanged since is in Jobs already (any change clears the price). */
export const worthKeeping = (q) => !!q && !(q.saved && q.price) && (q.step > 0 || !!q.price || !!q.form?.id || !!q.craftPicked);
/** Whether coming back to it deserves a word ("Picked up where you left off"): a craft picked on the first step does not. */
export const worthSaying = (q) => !!q && (q.step > 0 || !!q.price || !!q.form?.id);

/** The draft for this owner: this tab's own first (even when it is "nothing"), then, for an account in a tab that has none, the device's. */
export function readDraft(owner) {
  if (!owner) return null;
  const here = inTab.get(TAB_DRAFT);
  if (here && here.owner === owner) return here.quote || null;
  if (owner === "guest") return null; // a guest keeps nothing on the device
  const d = onDevice.get(DEVICE_DRAFT);
  if (!d || d.owner !== owner || !d.quote || !(Date.now() - d.at < DEVICE_DAYS * 864e5)) return null;
  return d.quote;
}

export function writeDraft(owner, quote) {
  if (!owner) return;
  if (!worthKeeping(quote)) { dropDraft(owner); return; }
  const id = tabId();
  inTab.set(TAB_DRAFT, { owner, tabId: id, quote });
  if (owner !== "guest") onDevice.set(DEVICE_DRAFT, { owner, tabId: id, at: Date.now(), quote });
}

/** This tab has nothing to keep: say so (so a reload does not pick up the device's copy), and take back the device copy if this tab wrote it. */
export function dropDraft(owner) {
  const id = tabId();
  inTab.set(TAB_DRAFT, { owner, tabId: id, quote: null });
  const d = onDevice.get(DEVICE_DRAFT);
  if (d && d.owner === owner && d.tabId === id) onDevice.drop(DEVICE_DRAFT);
}

/** Signing out or clearing the app's data: no draft of this owner stays behind, in this tab or on the device. */
export function forgetDrafts(owner) {
  inTab.drop(TAB_DRAFT);
  inTab.drop(INVOICE_DRAFT);
  const d = onDevice.get(DEVICE_DRAFT);
  if (!owner || (d && d.owner === owner)) onDevice.drop(DEVICE_DRAFT);
}

export const readInvoiceDraft = (jobId) => {
  const d = inTab.get(INVOICE_DRAFT);
  return d && jobId != null && String(d.jobId) === String(jobId) ? d : null;
};
export const writeInvoiceDraft = (jobId, sheet, email) => inTab.set(INVOICE_DRAFT, { jobId: String(jobId), sheet, email });
export const dropInvoiceDraft = () => inTab.drop(INVOICE_DRAFT);

// ── history entries ──
export const entry = () => (typeof window !== "undefined" ? window.history.state?.dmge || null : null);
/** Change this entry's record (where it is scrolled, which page it is) without adding one. */
export function noteEntry(patch) {
  try { window.history.replaceState({ ...window.history.state, dmge: { ...entry(), ...patch } }, ""); } catch { /* Safari limits how often; the next move notes it */ }
}
export function addEntry(rec) {
  try { window.history.pushState({ dmge: rec }, ""); } catch { /* nothing to add to */ }
}
/** For a replaceState elsewhere in the app (taking ?start or ?success out of the address): keep this entry's record. */
export const keepEntryState = () => (typeof window !== "undefined" ? window.history.state : null);
