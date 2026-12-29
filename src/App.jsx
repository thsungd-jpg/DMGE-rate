import React, { useState, useEffect, useLayoutEffect, useMemo, useRef, useCallback, Suspense } from "react";
import rolesData from "./processed_roles.json";
import { buildRoleData } from "./data/allRoles";
import { withCustomCrafts, addCraft, removeCraft, craftPayload, CUSTOM_FIELD } from "./utils/customCrafts";
import { rateFor, defaultUnits, defaultSize, modelKind } from "./utils/rateModels";
import { exportJobsToCSV } from "./utils/csvExport";
import { generateInvoicePDF } from "./utils/pdfExport";
import { jobTitle } from "./utils/invoiceItems";
import { supabase } from "./utils/supabaseClient";
import Auth from "./components/Auth";
import { Mark } from "./components/Brand";
import { devMock } from "./dev/mock";
import { AppTopBar, AppDock, SkipToContent } from "./app/AppChrome";
import Notice from "./app/Notice";
import GuestAccount from "./app/GuestAccount";
import { readDraft, writeDraft, forgetDrafts, worthSaying, entry, noteEntry, addEntry, keepEntryState, readInvoiceDraft, writeInvoiceDraft, dropInvoiceDraft } from "./app/session";
import { playCalculate, playSave, playEmail, playGlow, isMuted, toggleMuted } from "./utils/sfx";
import { TIERS, loadSubscription, canAddTemplate, canExportCSV, canViewAnalytics, canExportPDF, canWhiteLabel, getJobsWithinWindow, canCloudSync } from "./utils/subscription";
import { createInvoicePayLink, PAY_LINK_ENABLED } from "./utils/payments";
import { redirectToCheckout, redirectToBillingPortal, invokeEdgeFunction, getValidSession } from "./utils/stripe";
import { asksUsage, calcPrice, rightsFor } from "./utils/pricing";
import { CATEGORY_THEMES, getMashupTheme, CARTRIDGE } from "./utils/themeUtils";
import { brandTokens, applyBrand } from "./utils/brandTheme";
import { useTheme } from "./styles/theme";
import CalcScreen from "./screens/CalcScreen";
import QuoteJourney, { QUOTE_LAST } from "./screens/QuoteJourney";
import Stage from "./world/Stage";
import HistoryScreen from "./screens/HistoryScreen";
import TemplatesScreen from "./screens/TemplatesScreen";
import ClientsScreen from "./screens/ClientsScreen";
const AnalyticsScreen = React.lazy(() => import("./screens/AnalyticsScreen")); // pulls in Chart.js
import TutorialScreen from "./screens/TutorialScreen";
import InvoiceEditorScreen from "./screens/InvoiceEditorScreen";
import PricingScreen from "./screens/PricingScreen";
import ProfileScreen from "./screens/ProfileScreen";
import AppModals from "./screens/AppModals";

// The landing is code-split: it pulls in GSAP/Lenis and the animation frames only for logged-out visitors.
const Scrapbook = React.lazy(() => import("./proto/Scrapbook")); // the scroll landing
// Ambient liquid behind the app (shader + textures are code-split).
const AppLiquid = React.lazy(() => import("./app/AppLiquid"));
// The Quote page is the scrapbook world's first screen (src/world, src/screens/QuoteJourney.jsx). It paints its own scene, so the ambient liquid sits it out.
// ?classic=1 brings back the earlier boxed calculator while the redesign is under review.
// The scrapbook scene behind every screen. The Quote page moves the camera station by station (scene = the station); the other screens each have a place in it.
const PAGE_SCENE = { history: 1, invoice_editor: 1, templates: 2, clients: 3, analytics: 4, profile: 5, pricing: 6, tutorial: 0 }; // an invoice opens on its Jobs scene
const CLASSIC_CALC = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("classic");

// Every field and role the Quote page offers: Featured Crafts, the original fields (src/processed_roles.json) and the newer ones (src/data). The App adds the
// user's own "My crafts" on top of this (see ALL_DATA inside App). Saved jobs and templates find a role by its name, so names are only ever added to.
const rawData = buildRoleData(rolesData);

const BASE_DATA = Object.keys(rawData).reduce((acc, catName) => {
  const theme = CATEGORY_THEMES[catName] || { color: CARTRIDGE.surface, accent: "#2a2a2a", activeBg: CARTRIDGE.surface };
  acc[catName] = { ...rawData[catName], ...theme };
  return acc;
}, {});

const travelOptions = {
  "None": 0,
  "Local (up to 10 mi)": 25,
  "Regional (up to 50 mi)": 75,
  "Long Distance (up to 200 mi)": 200,
  "Overnight / Airfare": 500
};

function pdfQuotaDayKey() {
  return new Date().toISOString().split("T")[0];
}

async function saveJob(job, tier, user) {
  if (!job.id) job.id = "job-" + Date.now() + Math.random().toString(36).substr(2, 5);

  // Always save to localStorage
  const localJobs = JSON.parse(localStorage.getItem('rateapp_jobs') || '[]');
  const jobToSave = { ...job, id: String(job.id) };
  const idx = localJobs.findIndex(j => String(j.id) === String(jobToSave.id));
  if (idx >= 0) localJobs[idx] = jobToSave; else localJobs.push(jobToSave);
  localStorage.setItem('rateapp_jobs', JSON.stringify(localJobs));

  if (user && canCloudSync(tier)) {
    supabase.from('jobs').upsert([{ id: job.id, user_id: user.id, data: job }], { onConflict: 'id' }).then(({ error }) => {
      if (error) console.error('[saveJob] error:', error);
    });
  }
  return localJobs;
}

async function deleteJob(id, tier, user) {
  console.log('[deleteJob] ID:', id, 'Tier:', tier, 'User:', user?.id);
  // 1. Always delete from localStorage FIRST
  const localJobs = JSON.parse(localStorage.getItem('rateapp_jobs') || '[]');
  // Coerce both to strings for reliable comparison
  const updated = localJobs.filter(j => String(j.id) !== String(id));
  localStorage.setItem('rateapp_jobs', JSON.stringify(updated));

  // 2. Perform background sync if possible
  if (user && canCloudSync(tier)) {
    supabase.from('jobs').delete().eq('id', id).eq('user_id', user.id).then(({ error }) => {
      if (error) console.error('[deleteJob] Supabase error:', error);
      else console.log('[deleteJob] Supabase Delete Success');
    });
  } else {
    console.log('[deleteJob] Skipping cloud sync');
  }

  return updated; // Return the updated list for immediate state update
}

async function loadJobs(tier, user) {
  let jobs = [];
  // Load from localStorage first
  jobs = JSON.parse(localStorage.getItem('rateapp_jobs') || '[]');

  if (user && canCloudSync(tier)) {
    console.log('[loadJobs] Syncing with Cloud...');
    const { data, error } = await supabase
      .from('jobs')
      .select('id, data')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) console.error('[loadJobs] error:', error);
    if (data) {
      console.log(`[loadJobs] Cloud found ${data.length} jobs.`);
      const cloudJobs = data.map(d => ({ ...d.data, id: d.data?.id || d.id }));
      // For Agency, cloud is the source of truth
      jobs = cloudJobs;
      localStorage.setItem('rateapp_jobs', JSON.stringify(jobs));
    }
  }

  let modified = false;
  jobs = jobs.map((j, i) => {
    if (!j.id) {
      modified = true;
      return { ...j, id: "job-" + Date.now() + Math.random().toString(36).substr(2, 5) + i };
    }
    return j;
  });

  const profile = await loadProfile(tier);
  const prefix = profile.invoicePrefix || "INV-";
  let lastNum = profile.lastInvoiceNumber || (profile.invoiceStartNumber ? profile.invoiceStartNumber - 1 : 999);

  const updatedJobs = jobs.slice().reverse().map(j => {
    if (!j.invoiceNumber) {
      modified = true;
      lastNum++;
      return { ...j, invoiceNumber: `${prefix}${lastNum}`, invoiceStatus: "pending" };
    }
    return j;
  }).reverse();

  if (modified) {
    for (const j of updatedJobs) {
      if (!jobs.find(oldJ => oldJ.id === j.id && oldJ.invoiceNumber)) {
        await saveJob(j, tier, user);
      }
    }
    profile.lastInvoiceNumber = lastNum;
    await saveProfile(profile, tier, user);
  }
  return updatedJobs;
}

// ─────────────────────────────────────────────
// PROFILE STORAGE
// ─────────────────────────────────────────────
async function saveProfile(p, tier, user) {

  // Always save to localStorage
  localStorage.setItem('rateapp_profile', JSON.stringify(p));

  if (!user || !canCloudSync(tier)) return;
  const { error } = await supabase.from('profiles').upsert([{ user_id: user.id, data: p }], { onConflict: 'user_id' });
  if (error) console.error('[saveProfile]', error);
}
async function loadProfile(tier, user) {
  // Load from localStorage first
  let p = JSON.parse(localStorage.getItem('rateapp_profile') || 'null');

  if (user && canCloudSync(tier)) {
    const { data, error } = await supabase.from('profiles').select('data').eq('user_id', user.id).single();
    if (error && error.code !== 'PGRST116') console.error('[loadProfile]', error);
    if (data?.data) {
      p = data.data;
      localStorage.setItem('rateapp_profile', JSON.stringify(p));
    }
  }

  if (!p) p = { name: "", defaultBaseRate: 25, presets: [] };

  return {
    invoicePrefix: "INV-",
    invoiceStartNumber: 1000,
    companyName: "",
    companyEmail: "",
    companyPhone: "",
    companyAddress: "",
    logoUrl: "",
    paymentInstructions: "",
    invoiceTerms: "Net 14",
    taxId: "",
    branding: {
      companyName: "",
      logoBase64: "",
      // empty = unset: the day/night theme tokens apply (only real white-label choices override them)
      surfaceColor: "",
      bgColor: "",
      textColor: "",
      accentColor: ""
    },
    pdfQuota: { day: "", count: 0 },
    ...p
  };
}

// ─────────────────────────────────────────────
// TEMPLATE STORAGE
// ─────────────────────────────────────────────
// A template keeps a quote's settings, never the job they came from. A job reopened on the Quote page carries its id, invoice number and status in the
// form; a template that kept them would start a quote that saves over that job, marked sent or paid. Templates saved before this are cleaned when used.
const JOB_ONLY = ["id", "date", "invoiceNumber", "invoiceDate", "dueDate", "status", "invoiceStatus", "sentAt", "paidAt", "clientId", "invoiceTotal", "price"];
const quoteOnly = (f) => Object.fromEntries(Object.entries(f || {}).filter(([k]) => !JOB_ONLY.includes(k)));

async function saveTemplateToStorage(template, tier, user) {
  console.log('[saveTemplate] ID:', template.id, 'Tier:', tier);
  // 1. Always save to localStorage FIRST
  const localTemplates = JSON.parse(localStorage.getItem('rateapp_templates') || '[]');
  const tplToSave = { ...template, id: String(template.id) };
  const idx = localTemplates.findIndex(t => String(t.id) === String(tplToSave.id));
  if (idx >= 0) localTemplates[idx] = tplToSave; else localTemplates.push(tplToSave);
  localStorage.setItem('rateapp_templates', JSON.stringify(localTemplates));

  // 2. Background sync
  if (user && canCloudSync(tier)) {
    supabase.from('templates').upsert([{ id: template.id, user_id: user.id, data: template }], { onConflict: 'id' }).then(({ error }) => {
      if (error) console.error('[saveTemplate] error:', error);
    });
  }
  return localTemplates;
}
async function loadTemplatesFromStorage(tier, user) {
  let templates = JSON.parse(localStorage.getItem('rateapp_templates') || '[]');

  if (user && canCloudSync(tier)) {
    console.log('[loadTemplates] Syncing with Cloud...');
    const { data, error } = await supabase
      .from('templates')
      .select('id, data')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) console.error('[loadTemplates] error:', error);
    if (data) {
      console.log(`[loadTemplates] Cloud found ${data.length} templates.`);
      templates = data.map(d => ({ ...d.data, id: d.data?.id || d.id }));
      localStorage.setItem('rateapp_templates', JSON.stringify(templates));
    }
  }
  return templates;
}
async function deleteTemplateFromStorage(id, tier, user) {
  console.log('[deleteTemplate] ID:', id, 'Tier:', tier, 'User:', user?.id);
  // 1. Always delete from localStorage FIRST
  const localTemplates = JSON.parse(localStorage.getItem('rateapp_templates') || '[]');
  const updated = localTemplates.filter(t => String(t.id) !== String(id));
  localStorage.setItem('rateapp_templates', JSON.stringify(updated));

  // 2. Background sync
  if (user && canCloudSync(tier)) {
    supabase.from('templates').delete().eq('id', id).eq('user_id', user.id).then(({ error }) => {
      if (error) console.error('[deleteTemplate] Supabase error:', error);
      else console.log('[deleteTemplate] Supabase Delete Success');
    });
  }

  return updated;
}

// ─────────────────────────────────────────────
// CLIENT STORAGE
// ─────────────────────────────────────────────
async function saveClientToStorage(client, tier, user) {
  console.log('[saveClient] ID:', client.id, 'Tier:', tier);
  // 1. Always save to localStorage FIRST
  const localClients = JSON.parse(localStorage.getItem('rateapp_clients') || '[]');
  const cliToSave = { ...client, id: String(client.id) };
  const idx = localClients.findIndex(c => String(c.id) === String(cliToSave.id));
  if (idx >= 0) localClients[idx] = cliToSave; else localClients.push(cliToSave);
  localStorage.setItem('rateapp_clients', JSON.stringify(localClients));

  // 2. Background sync
  if (user && canCloudSync(tier)) {
    supabase.from('clients').upsert([{ id: client.id, user_id: user.id, data: client }], { onConflict: 'id' }).then(({ error }) => {
      if (error) console.error('[saveClient] error:', error);
    });
  }
  return localClients;
}
async function loadClientsFromStorage(tier, user) {
  let clients = JSON.parse(localStorage.getItem('rateapp_clients') || '[]');

  if (user && canCloudSync(tier)) {
    console.log('[loadClients] Syncing with Cloud...');
    const { data, error } = await supabase
      .from('clients')
      .select('id, data')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) console.error('[loadClients] error:', error);
    if (data) {
      console.log(`[loadClients] Cloud found ${data.length} clients.`);
      clients = data.map(d => ({ ...d.data, id: d.data?.id || d.id }));
      localStorage.setItem('rateapp_clients', JSON.stringify(clients));
    }
  }
  return clients;
}
async function deleteClientFromStorage(id, tier, user) {
  console.log('[deleteClient] ID:', id, 'Tier:', tier, 'User:', user?.id);
  // 1. Always delete from localStorage FIRST
  const localClients = JSON.parse(localStorage.getItem('rateapp_clients') || '[]');
  const updated = localClients.filter(c => String(c.id) !== String(id));
  localStorage.setItem('rateapp_clients', JSON.stringify(updated));

  // 2. Background sync
  if (user && canCloudSync(tier)) {
    supabase.from('clients').delete().eq('id', id).eq('user_id', user.id).then(({ error }) => {
      if (error) console.error('[deleteClient] Supabase error:', error);
      else console.log('[deleteClient] Supabase Delete Success');
    });
  }

  return updated;
}

// The next invoice number on this profile (every new job gets one), with the invoice and due dates for a job saved now.
function nextInvoiceFor(profile) {
  const n = (profile.lastInvoiceNumber || (profile.invoiceStartNumber - 1)) + 1;
  const now = Date.now();
  return {
    profile: { ...profile, lastInvoiceNumber: n },
    invoiceNumber: `${profile.invoicePrefix}${n}`,
    invoiceDate: new Date(now).toISOString(),
    dueDate: new Date(now + 14 * 24 * 60 * 60 * 1000).toISOString(),
  };
}

// ─────────────────────────────────────────────
// GUEST MODE
// The landing's "Start pricing" opens the calculator without an account (/?start=1). The account is asked for only when the visitor wants to keep something
// (src/app/GuestAccount.jsx). Guest mode is the address: a reload stays in it, and the browser's Back walks back through the steps to the landing. A quote the guest asked to keep
// waits in the tab's sessionStorage, so it survives the round trip through Google's sign-in, and becomes their first job once the account exists. A guest
// writes nothing to the device's account storage: a signed-out account's data on a shared device stays as it was.
// ─────────────────────────────────────────────
const PENDING_KEY = "dmge-pending-quote";
const GUEST_TABS = new Set(["calc", "tutorial"]); // what a guest can open; anything else opens the account dialog
// What each page is called in the browser's tab, ahead of the product's name ("Jobs · DMGE"), so every page says what it is (WCAG 2.4.2)
const PAGE_TITLES = { calc: "Quote", history: "Jobs", templates: "Templates", clients: "Clients", analytics: "Insights", tutorial: "Tutorial", invoice_editor: "Invoice", pricing: "Plans", profile: "Profile" };

// STAYING PUT (src/app/session.js): the page and Quote step a reload or Back returns to come from the browser's history entry; the quote from its draft.
const FIRST_FIELD = Object.keys(BASE_DATA)[0]; // the field a new quote opens on; a quote on another field (or another craft) has had its craft picked
const pageOrQuote = (t) => (Object.prototype.hasOwnProperty.call(PAGE_TITLES, t) ? t : "calc");
const clampStep = (s) => (Number.isInteger(s) && s >= 0 && s <= QUOTE_LAST ? s : 0);
// in development, ?authpage=login|register|forgot_password|update_password shows the sign-in page on its own, to look at it
const DEV_AUTH_PAGE = import.meta.env.DEV && typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("authpage") : null;
const tabStore = {
  get: (k) => { try { return sessionStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { sessionStorage.setItem(k, v); } catch { /* storage off: this page still holds it */ } },
  drop: (k) => { try { sessionStorage.removeItem(k); } catch { /* nothing kept */ } },
};
function readPendingQuote() {
  try { return JSON.parse(tabStore.get(PENDING_KEY) || "null"); } catch { return null; }
}

// ─────────────────────────────────────────────
// MAIN APP
// ─────────────────────────────────────────────
export default function App() {
  const [profile, setProfile] = useState({
    name: "",
    defaultBaseRate: 25,
    presets: [],
    pdfQuota: { day: "", count: 0 },
    branding: {
      companyName: "",
      logoBase64: "",
      // empty = unset: the day/night theme tokens apply (only real white-label choices override them)
      surfaceColor: "",
      bgColor: "",
      textColor: "",
      accentColor: ""
    }
  });
  const [category, setCategory] = useState(Object.keys(BASE_DATA)[0]);
  const [roleIdx, setRoleIdx] = useState(0);
  const [modelIdx, setModelIdx] = useState(0);

  // The rate the user types themselves ("My own number", the pill in the top bar, or a saved job's rate). The base rate a quote actually uses is worked out
  // from the form each time (rateFor below), so picking a role or a model no longer overwrites a rate you chose.
  const [ownRate, setOwnRate] = useState(25);
  const [scene, setScene] = useState(0); // the Quote page's station, for the camera
  const [matQtys, setMatQtys] = useState({});
  const [matPriceOverrides, setMatPriceOverrides] = useState({});
  const [customMaterials, setCustomMaterials] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [clients, setClients] = useState([]);
  const [selectedClientId, setSelectedClientId] = useState("");
  const [price, setPrice] = useState(null);
  const [selectedTier, setSelectedTier] = useState("fair");
  const [saved, setSaved] = useState(false);
  const savingRef = useRef(false); // a second press while a save is on its way must not file the quote twice
  // One message under the top bar (src/app/Notice.jsx) instead of the browser's alert and confirm boxes: a save or a delete that failed, a new version.
  const [notice, setNotice] = useState(null);
  const notify = useCallback((n) => setNotice({ id: Date.now(), ...n }), []);
  const closeNotice = useCallback(() => setNotice(null), []);
  // a new version of the app is waiting (main.jsx, the service worker): say so here, with Reload, instead of a confirm box over the page
  useEffect(() => {
    const show = () => notify({ text: "A new version of DMGE is ready.", action: { label: "Reload", run: () => window.__dmgeUpdate?.() } });
    if (window.__dmgeUpdate) show();
    window.addEventListener("dmge:update", show);
    return () => window.removeEventListener("dmge:update", show);
  }, [notify]);
  // the page: the one this history entry was on (a reload, a tab the phone woke up), else the Quote page; the Quote step likewise (STAYING PUT, above)
  const [tab, setTab] = useState(() => pageOrQuote(entry()?.tab || (devMock && devMock.tab) || "calc"));
  const [step, setStep] = useState(() => clampStep(entry()?.step));
  const bootEntry = useRef(entry()); // this entry as the page found it (the invoice a reload should reopen)
  const [jobStatusFilter, setJobStatusFilter] = useState("all");
  const [resetKey, setResetKey] = useState(0);

  const [form, setForm] = useState({
    units: 2,
    complexity: "Standard",
    usage: "Personal",
    rush: false,
    revisions: 1,
    platformFee: 0,
    clientType: "Individual",
    travelExpense: 0,
    notes: ""
  });

  // Modal State
  const [showMatModal, setShowMatModal] = useState(false);
  const [newMatForm, setNewMatForm] = useState({ name: "", cost: 0 });
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [emailForm, setEmailForm] = useState({ to: "", subject: "", message: "" });
  const [invoiceEditorData, setInvoiceEditorData] = useState(null);
  const [selectedJobForEmail, setSelectedJobForEmail] = useState(null);
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [emailStatus, setEmailStatus] = useState({ type: null, message: "" });
  const [showSaveTemplateModal, setShowSaveTemplateModal] = useState(false);
  const [newTemplateForm, setNewTemplateForm] = useState({ name: "", notes: "" });
  const [deleteTarget, setDeleteTarget] = useState({ type: null, id: null, label: "" });
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // Subscription / Monetization State
  const [subscription, setSubscription] = useState({ tier: 'free', stripe_customer_id: null });
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [upgradeFeature, setUpgradeFeature] = useState('clients');
  const [todayPdfCount, setTodayPdfCount] = useState(0);

  // Guided UX state
  // Glow walks: role -> clientType -> usage -> calculate -> null
  const [glowStep, setGlowStep] = useState('role');
  const [muted, setMutedState] = useState(() => isMuted());

  function advanceGlow(from) {
    setGlowStep(prev => {
      if (prev !== from) return prev;
      // a craft with no usage question (src/data/rightsByCraft.js) has no usage card in the classic calculator, so its guide goes from client to Calculate
      const NEXT = { role: 'clientType', clientType: asksUsage(category, role.name) ? 'usage' : 'calculate', usage: 'calculate', calculate: null };
      const next = NEXT[from] ?? null;
      if (next) { try { playGlow(); } catch {} }
      return next;
    });
  }

  function handleToggleMute() {
    const next = toggleMuted();
    setMutedState(next);
  }

  const handleLogoUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      notify({ tone: "error", text: "That image is over 2 MB. Choose a smaller PNG, SVG or JPG." });
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target.result;
      const p = { ...profile, branding: { ...profile.branding, logoBase64: base64 } };
      setProfile(p);
      saveProfile(p, userTier, currentUser);
    };
    reader.readAsDataURL(file);
  };
  const userTier = (subscription?.tier || 'free').toLowerCase();

  // White-label (Agency): the brand name, logo and colours from Profile > Branding. Everything a client or the app shows goes through these, so a plan that is not
  // Agency (or one that was downgraded) shows DMGE's own look: `brandProfile` is the profile with the branding blanked, and is what invoices, PDFs and emails use.
  const whiteLabel = canWhiteLabel(userTier);
  const [theme] = useTheme();
  const brandName = whiteLabel ? String(profile.branding?.companyName || "").trim() : "";
  const brandLogo = whiteLabel ? profile.branding?.logoBase64 || "" : "";
  const brandProfile = useMemo(
    () => (whiteLabel ? profile : { ...profile, branding: { ...profile.branding, companyName: "", logoBase64: "", bgColor: "", surfaceColor: "", textColor: "", accentColor: "" } }),
    [whiteLabel, profile]
  );
  // the app's own colours (scene, paper, accent), unless switched off on the Branding card; contrast is guarded in brandTokens
  const brand = useMemo(
    () => (whiteLabel && profile.branding?.overrideThemes !== false ? brandTokens(profile.branding, { dark: theme !== "light" }) : null),
    [whiteLabel, profile.branding, theme]
  );
  useEffect(() => { applyBrand(document.documentElement, brand); return () => applyBrand(document.documentElement, null); }, [brand]);
  const defaultTitle = useRef(typeof document !== "undefined" ? document.title : ""); // the landing's title, from index.html (the page title effect is below)

  // Base Rate Editing State
  const [isEditingBase, setIsEditingBase] = useState(false);
  const [baseRateInputStr, setBaseRateInputStr] = useState("");
  const baseInputRef = useRef(null);

  // the built-in fields, plus a "My crafts" field once the user has added a craft of their own
  const ALL_DATA = useMemo(() => withCustomCrafts(BASE_DATA, profile.customCrafts), [profile.customCrafts]);
  const catData = ALL_DATA[category] || BASE_DATA[Object.keys(BASE_DATA)[0]]; // (a craft removed while selected falls back to the first field)
  const role = catData.roles[roleIdx] || catData.roles[0];
  const model = role.models[modelIdx] || role.models[0];
  const mats = role.materials;

  const rate = rateFor({ model, form, profile, own: ownRate });
  const baseRate = rate.rate;
  const baseRateHasCents = !!(baseRate % 1);

  const activeTheme = getMashupTheme(category, role?.name, model?.type);

  useEffect(() => { if (isEditingBase) baseInputRef.current?.focus(); }, [isEditingBase]);

  const [currentUser, setCurrentUser] = useState(devMock ? devMock.user : null);
  const [authLoading, setAuthLoading] = useState(!devMock);
  const [recoveredMode, setRecoveredMode] = useState(false);
  const [authOpen, setAuthOpen] = useState(() => new URLSearchParams(window.location.search).has("signin")); // the sign-in page on the scene, opened from the landing's Sign in button
  // pricing without an account (GUEST MODE, above). A new guest visit starts with nothing kept: a quote left from a sign-in that was given up on is not filed later.
  const [guest, setGuest] = useState(() => {
    const start = new URLSearchParams(window.location.search).has("start");
    if (start) tabStore.drop(PENDING_KEY);
    return start;
  });
  const [accountAsk, setAccountAsk] = useState(null); // why the guest's account dialog is open: "save", "account" or "tab"
  const [subReady, setSubReady] = useState(false); // this user's plan has been read (until then the tier is the default, free)
  const pendingRef = useRef(null); // the quote a guest asked to keep, also held here in case the tab's storage is off
  const isGuest = !currentUser && guest;

  // guest mode ends once there is an account (and ?start leaves the address, so signing out later lands on the landing); with no dock the Quote bar sits low
  useEffect(() => {
    if (!currentUser || !guest) return;
    setGuest(false);
    setAccountAsk(null);
    const q = new URLSearchParams(window.location.search);
    q.delete("start");
    const s = q.toString();
    window.history.replaceState(keepEntryState(), "", `${window.location.pathname}${s ? `?${s}` : ""}${window.location.hash}`);
  }, [currentUser, guest]);
  useEffect(() => {
    if (!isGuest) return undefined;
    document.documentElement.dataset.dock = "none";
    return () => { delete document.documentElement.dataset.dock; };
  }, [isGuest]);
  // The browser's tab names the page, then the product or an Agency's own brand ("Jobs · DMGE", "Quote · Acme Studio"). The landing keeps index.html's title.
  const pageName = authLoading ? null : recoveredMode ? "New password" : authOpen && !currentUser ? "Sign in" : !currentUser && !guest ? null : PAGE_TITLES[tab];
  useEffect(() => {
    document.title = pageName ? `${pageName} · ${brandName || "DMGE"}` : brandName || defaultTitle.current;
    return () => { document.title = defaultTitle.current; };
  }, [pageName, brandName]);
  // Arriving through the landing's orb (see the script in index.html): once there is something to show, the glow opens like an iris onto it. The iris is a
  // main-thread animation and its clock starts when the class lands, so wait until the background liquid has drawn its first frame (or 1.5 s), and then two
  // more frames, so the heavy first layout and paint are over before it starts instead of eating it. Without the arrival class this does nothing.
  useEffect(() => {
    const root = document.documentElement;
    if (authLoading || !root.classList.contains("dmge-arriving")) return undefined;
    const t0 = performance.now();
    let raf = 0;
    const poll = () => {
      if (document.querySelector(".ll-canvas.ll-live, .qw-stage[data-live]") || performance.now() - t0 > 1500) raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => root.classList.add("dmge-ready")); });
      else raf = requestAnimationFrame(poll);
    };
    poll();
    return () => cancelAnimationFrame(raf);
  }, [authLoading]);

  // Visit ?reset_auth=1 to sign out and clear a stale session (fixes Edge 401 after env/project changes).
  useEffect(() => {
    if (
      !String(import.meta.env.VITE_SUPABASE_URL || "").trim() ||
      !String(import.meta.env.VITE_SUPABASE_ANON_KEY || "").trim()
    ) {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    if (params.get("reset_auth") !== "1") return;
    params.delete("reset_auth");
    const q = params.toString();
    const path = `${window.location.pathname}${q ? `?${q}` : ""}`;
    supabase.auth.signOut().finally(() => {
      window.history.replaceState(keepEntryState(), "", path);
      window.location.replace(path);
    });
  }, []);

  useEffect(() => {
    if (devMock) return undefined; // dev mock session: no Supabase auth
    if (
      !String(import.meta.env.VITE_SUPABASE_URL || "").trim() ||
      !String(import.meta.env.VITE_SUPABASE_ANON_KEY || "").trim()
    ) {
      setAuthLoading(false);
      return;
    }

    supabase.auth
      .getSession()
      .then((res) => {
        const session = res?.data?.session ?? null;
        setCurrentUser(session?.user ?? null);
      })
      .catch(() => {
        setCurrentUser(null);
      })
      .finally(() => {
        setAuthLoading(false);
      });

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      console.log('[App.jsx] onAuthStateChange event:', event, 'user:', !!session?.user);
      setCurrentUser(session?.user ?? null);
      if (event === 'PASSWORD_RECOVERY') {
        setRecoveredMode(true);
      }
    });

    return () => {
      data?.subscription?.unsubscribe();
    };
  }, []);

  // 1. Load user and subscription. (The first sign-in used to open the Tutorial; it no longer takes over, so a new account lands on its quote or its first
  // job. The Tutorial is a button on the Quote page and in More.)
  useEffect(() => {
    if (!currentUser) { setSubReady(false); return; }
    if (devMock) { setSubscription({ tier: devMock.tier, stripe_customer_id: null }); setSubReady(true); }
    else loadSubscription().then(setSubscription, () => {}).finally(() => setSubReady(true));
  }, [currentUser]);

  // 2. Load data once tier is known. The jobs load first because loading them can give out invoice numbers, which the profile then records.
  // A quote kept as a guest is saved here, as the first job, once the plan has been read (so it lands where this plan keeps jobs), numbered like any other save.
  useEffect(() => {
    if (!currentUser || !subscription?.tier) return undefined;
    const tier = subscription.tier;
    let live = true;
    (async () => {
      let list = await loadJobs(tier, currentUser);
      let p = await loadProfile(tier, currentUser);
      const pending = live && subReady ? (pendingRef.current || readPendingQuote()) : null;
      if (pending) {
        pendingRef.current = null;
        tabStore.drop(PENDING_KEY);
        const { id, invoiceNumber: _n, invoiceDate: _d, dueDate: _due, date: _date, ...quote } = pending; // a new job: its own id and number
        const next = nextInvoiceFor(p);
        p = next.profile;
        await saveProfile(p, tier, currentUser);
        list = await saveJob({ ...quote, date: next.invoiceDate, invoiceNumber: next.invoiceNumber, invoiceDate: next.invoiceDate, dueDate: next.dueDate }, tier, currentUser);
      }
      if (!live) return;
      setProfile(p);
      if (restoredFor.current !== currentUser.id) setOwnRate(p.defaultBaseRate || 25); // a quote put back on this page (STAYING PUT) keeps its own rate
      const d = pdfQuotaDayKey();
      const pq = p.pdfQuota;
      setTodayPdfCount(pq && pq.day === d ? pq.count : 0);
      setJobs(list);
      if (subReady) setDataFor(currentUser.id);
      if (pending) { setSaved(true); setTab("history"); try { playSave(); } catch {} }
    })().catch((e) => console.error("[load]", e));
    loadTemplatesFromStorage(tier, currentUser).then((t) => { if (live) setTemplates(t); });
    loadClientsFromStorage(tier, currentUser).then((c) => { if (live) setClients(c); });
    return () => { live = false; };
    // keyed on the user's id: sign-up hands over the same user twice (the sign-in event, then the form) and a token refresh hands it over again; none of
    // those is a new user, and reloading then would cut short the save of a kept quote
  }, [currentUser?.id, subscription?.tier, subReady]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!currentUser) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("success") === "true" || params.get("canceled") === "true") {
      loadSubscription().then(setSubscription);
      params.delete("success");
      params.delete("canceled");
      params.delete("session_id");
      const q = params.toString();
      window.history.replaceState(keepEntryState(), "", `${window.location.pathname}${q ? `?${q}` : ""}`);
    }
  }, [currentUser]);

  // ─────────────────────────────────────────────
  // STAYING PUT (src/app/session.js)
  // A reload, a phone that put the tab to sleep, or a closed tab does not lose the quote: it is kept as a draft and put back, on the step it was on, before the
  // page first shows. Every move between pages and Quote steps is an entry in the browser's history, so Back and Forward walk through the app (each page
  // scrolled where it was) instead of leaving it, and a page you move to opens at its top.
  // ─────────────────────────────────────────────
  const configMissing =
    !String(import.meta.env.VITE_SUPABASE_URL || "").trim() ||
    !String(import.meta.env.VITE_SUPABASE_ANON_KEY || "").trim();
  const owner = authLoading ? null : currentUser ? currentUser.id : isGuest ? "guest" : null; // whose quote this page holds
  const inApp = !!owner && !configMissing && !recoveredMode && !DEV_AUTH_PAGE && !(authOpen && !currentUser); // the app is on screen, not the landing or a sign-in page
  const [draftChecked, setDraftChecked] = useState(false); // the kept quote (if there is one) is back: the pages show from here on
  const [resumed, setResumed] = useState(false); // it came back mid-quote: the Quote page says so, with Start fresh
  const [dataFor, setDataFor] = useState(null); // whose jobs, clients and profile have loaded (effect 2)
  const dataReady = isGuest || (!!currentUser && dataFor === currentUser.id);
  const restoredFor = useRef(null); // the owner a draft was put back for: effect 2 then leaves the quote's rate alone
  const scrollerRef = useRef(null), lastY = useRef(0); // the page's scroller (<main>) and where it was last scrolled
  // intent: what the next move is ({ kind: "pop" | "replace", tab, step, y }); y: where to scroll once the data is in; id: this entry's; ys: where each
  // entry was left scrolled, by id (an entry left by Back has no chance to note it on itself, so Forward finds it here)
  const nav = useRef({ stamped: false, intent: null, y: null, id: null, ys: new Map() });
  const newEntryId = () => Math.random().toString(36).slice(2, 10);
  const inAppRef = useRef(inApp); inAppRef.current = inApp;
  const accountAskRef = useRef(accountAsk); accountAskRef.current = accountAsk;
  const jobsRef = useRef(jobs); jobsRef.current = jobs;
  const clientsRef = useRef(clients); clientsRef.current = clients;
  const flushDraft = useRef(null), draftsOff = useRef(false); // draftsOff: signing out, so nothing more is written

  // the quote on the page, as a draft
  const quoteDraft = () => ({
    v: 1, category, role: role.name, model: model.type, roleIdx, modelIdx,
    customCraft: role.custom ? craftPayload(role) : undefined, // a craft of the user's own comes back with the quote, as it travels with a saved job
    craftPicked: category !== FIRST_FIELD || roleIdx !== 0,
    form, ownRate, matQtys, matPriceOverrides, customMaterials, selectedClientId, price, selectedTier, saved, step,
  });
  // Put a kept quote back: its craft, its figures and its step. A guest's own craft lived on the page only, so it is added back with the quote.
  function applyDraft(q) {
    if (!q?.form || typeof q.form !== "object") return false;
    let data = ALL_DATA;
    if (q.customCraft?.name && !currentUser) {
      const crafts = addCraft(profile.customCrafts, { keywords: [], materials: [], ...q.customCraft, custom: true });
      setProfile((p) => ({ ...p, customCrafts: crafts }));
      data = withCustomCrafts(BASE_DATA, crafts);
    }
    const catD = data[q.category];
    if (!catD && q.category !== CUSTOM_FIELD) return false; // a field this version does not have: a fresh quote rather than one on the wrong craft
    const found = catD ? catD.roles.findIndex((r) => r.name === q.role) : -1;
    const r = found >= 0 ? found : Number(q.roleIdx) || 0; // (an account's own crafts arrive with its profile, a moment later: by position until then)
    const m = catD?.roles[r]?.models.findIndex((x) => x.type === q.model) ?? -1;
    setCategory(q.category);
    setRoleIdx(r);
    setModelIdx(m >= 0 ? m : Number(q.modelIdx) || 0);
    if (Number.isFinite(q.ownRate)) setOwnRate(q.ownRate);
    setForm(q.form);
    setMatQtys(q.matQtys || {});
    setMatPriceOverrides(q.matPriceOverrides || {});
    setCustomMaterials(Array.isArray(q.customMaterials) ? q.customMaterials : []);
    setSelectedClientId(q.selectedClientId || "");
    setPrice(q.price || null);
    setSelectedTier(q.selectedTier || "fair");
    setSaved(!!q.saved);
    setStep(clampStep(q.step));
    return true;
  }
  // Open one job's invoice in the editor. `again`: the same invoice coming back (a reload, Back or Forward), with what was typed on it.
  function openInvoice(job, again) {
    const kept = again ? readInvoiceDraft(job.id) : null;
    if (!again) dropInvoiceDraft();
    const invNum = job.invoiceNumber ? ` #${job.invoiceNumber}` : "";
    const clientEmail = String(clientsRef.current.find((c) => c.id === job.clientId)?.email || "").trim(); // the job's client, when it has one: their address is filled in
    setSelectedJobForEmail(job);
    setEmailForm(kept?.email || { to: clientEmail, subject: `Invoice${invNum} for ${jobTitle(job)}`, message: "" });
    setInvoiceEditorData(null);
  }

  // 1. Before the app first shows, put this owner's kept quote back (not when a guest's kept quote is about to become their first job: effect 2 files
  // that one), and keep a guest on the pages a guest has.
  useLayoutEffect(() => {
    if (!inApp || draftChecked) return;
    const page = isGuest && !GUEST_TABS.has(tab) ? "calc" : tab;
    if (page !== tab) setTab(page);
    const q = pendingRef.current || readPendingQuote() ? null : readDraft(owner);
    if (q && applyDraft(q)) {
      restoredFor.current = owner;
      if (page === "calc" && worthSaying(q)) setResumed(true);
    }
    setDraftChecked(true);
  }, [inApp, draftChecked]); // eslint-disable-line react-hooks/exhaustive-deps

  // 2. Keep the quote as it changes: a moment after the last change, and at once when the page is hidden (a phone may never wake it again).
  useEffect(() => {
    if (!draftChecked || !owner) { flushDraft.current = null; return undefined; }
    const q = quoteDraft();
    const write = () => { flushDraft.current = null; if (!draftsOff.current) writeDraft(owner, q); };
    flushDraft.current = write;
    const t = setTimeout(write, 300);
    return () => clearTimeout(t);
  }, [draftChecked, owner, category, roleIdx, modelIdx, role, form, ownRate, matQtys, matPriceOverrides, customMaterials, selectedClientId, price, selectedTier, saved, step]); // eslint-disable-line react-hooks/exhaustive-deps
  // signed out (here, or the session ended): nothing of theirs stays behind in this tab or on the device
  const lastOwner = useRef(null);
  useEffect(() => {
    if (lastOwner.current && !owner) forgetDrafts(lastOwner.current);
    if (owner && !lastOwner.current) draftsOff.current = false;
    lastOwner.current = owner;
  }, [owner]);
  const signOut = () => {
    draftsOff.current = true;
    flushDraft.current = null;
    forgetDrafts(owner);
    return devMock ? window.location.assign("/") : supabase.auth.signOut();
  };
  // the invoice being edited, as it changes (Back, Forward or a reload reopens it with what was typed)
  useEffect(() => {
    if (tab !== "invoice_editor" || !selectedJobForEmail || !invoiceEditorData) return;
    const { subtotal: _s, taxAmount: _t, totalDue: _d, ...sheet } = invoiceEditorData;
    writeInvoiceDraft(selectedJobForEmail.id, sheet, emailForm);
  }, [tab, selectedJobForEmail, invoiceEditorData, emailForm]);
  useEffect(() => { if (tab !== "calc") setResumed(false); }, [tab]);

  // 3. Every move inside the app is a history entry. The first page shown in this document notes itself on the entry it found (and, after a reload, goes
  // back to where it was scrolled once its data is in). A move notes where the page it leaves was scrolled, adds an entry, and opens the new page at its
  // top. Back and Forward (4, below) put an entry's page and step back, scrolled where they were.
  const curEntry = { tab, step, job: tab === "invoice_editor" && selectedJobForEmail ? String(selectedJobForEmail.id) : null };
  const curRef = useRef(curEntry); curRef.current = curEntry;
  useLayoutEffect(() => {
    if (!inApp || !draftChecked) return;
    const here = entry(), box = scrollerRef.current;
    const intent = nav.current.intent;
    nav.current.intent = null;
    const meant = !!intent && intent.tab === tab && (intent.step == null || intent.step === step);
    if (!nav.current.stamped || !here) {
      nav.current.stamped = true;
      nav.current.id = here?.id || newEntryId();
      if (here?.y && here.tab === tab) nav.current.y = here.y;
      noteEntry({ ...curEntry, id: nav.current.id, job: curEntry.job ?? (here?.tab === tab ? here.job ?? null : null), y: here?.y || 0 });
      return;
    }
    if (meant && intent.kind === "pop") { if (box) box.scrollTop = intent.y || 0; lastY.current = intent.y || 0; return; }
    if (here.tab === tab && here.step === step && (here.job ?? null) === curEntry.job) return;
    if (meant && intent.kind === "replace") { noteEntry({ ...curEntry, y: 0 }); if (box && here.tab !== tab) box.scrollTop = 0; return; }
    noteEntry({ y: lastY.current });
    if (nav.current.id) nav.current.ys.set(nav.current.id, lastY.current);
    nav.current.id = newEntryId();
    addEntry({ ...curEntry, id: nav.current.id, y: 0, from: here.tab });
    if (box && here.tab !== tab) { box.scrollTop = 0; lastY.current = 0; }
  }, [inApp, draftChecked, tab, step, curEntry.job]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (nav.current.y == null || !draftChecked || !dataReady) return undefined;
    const raf = requestAnimationFrame(() => { if (scrollerRef.current && nav.current.y != null) { scrollerRef.current.scrollTop = nav.current.y; nav.current.y = null; } });
    return () => cancelAnimationFrame(raf);
  }, [draftChecked, dataReady]);
  // where the page is scrolled: as it scrolls, and again as a tap or a key starts a move (before the page it opens has replaced this one)
  useEffect(() => {
    const box = scrollerRef.current;
    if (!inApp || !box) return undefined;
    const note = () => { lastY.current = box.scrollTop; };
    box.addEventListener("scroll", note, { passive: true });
    document.addEventListener("click", note, true);
    document.addEventListener("keydown", note, true);
    return () => { box.removeEventListener("scroll", note); document.removeEventListener("click", note, true); document.removeEventListener("keydown", note, true); };
  }, [inApp]);
  // the page is being hidden (another app, the phone locked, the tab closing): keep the quote now, and where this page is scrolled
  useEffect(() => {
    const away = () => {
      flushDraft.current?.();
      if (inAppRef.current && nav.current.stamped) noteEntry({ y: scrollerRef.current ? scrollerRef.current.scrollTop : lastY.current });
    };
    const onVis = () => { if (document.visibilityState === "hidden") away(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", away);
    return () => { document.removeEventListener("visibilitychange", onVis); window.removeEventListener("pagehide", away); };
  }, []);
  // a reload on the invoice editor reopens the same invoice with what was typed on it, once the jobs are in (a job deleted since: Jobs instead)
  useEffect(() => {
    if (!draftChecked || !dataReady || tab !== "invoice_editor" || selectedJobForEmail) return;
    const id = bootEntry.current?.tab === "invoice_editor" ? bootEntry.current.job : null;
    bootEntry.current = null;
    const job = id != null ? jobs.find((j) => String(j.id) === String(id)) : null;
    nav.current.intent = { kind: "replace", tab: job ? "invoice_editor" : "history" };
    if (job) openInvoice(job, true); else setTab("history");
  }, [draftChecked, dataReady, tab, selectedJobForEmail, jobs]); // eslint-disable-line react-hooks/exhaustive-deps

  // 4. Back and Forward: the entry's page and step come back (with the invoice it had open), and anything open over the page closes, as Back closes it in
  // other apps. A guest's account dialog closing this way lets the kept quote go, as its own Close does.
  useEffect(() => {
    const onPop = (e) => {
      const s = e.state?.dmge;
      if (!s || !inAppRef.current) return;
      setShowUpgradeModal(false); setShowDeleteModal(false); setShowMatModal(false); setShowSaveTemplateModal(false);
      if (accountAskRef.current) { setAccountAsk(null); pendingRef.current = null; tabStore.drop(PENDING_KEY); }
      if (nav.current.id) nav.current.ys.set(nav.current.id, scrollerRef.current ? scrollerRef.current.scrollTop : lastY.current); // where the entry being left was scrolled, for Forward
      nav.current.id = s.id || null;
      const to = { tab: pageOrQuote(s.tab), step: clampStep(s.step), y: (s.id && nav.current.ys.get(s.id)) ?? s.y ?? 0 };
      const job = to.tab === "invoice_editor" ? jobsRef.current.find((j) => String(j.id) === String(s.job)) || null : null;
      if (to.tab === "invoice_editor" && !job) { to.tab = "history"; to.y = 0; noteEntry({ tab: "history", job: null, y: 0 }); } // that job was deleted since: its list
      const c = curRef.current;
      if (c.tab === to.tab && c.step === to.step && c.job === (job ? String(job.id) : null)) {
        if (scrollerRef.current) scrollerRef.current.scrollTop = to.y;
        return;
      }
      nav.current.intent = { kind: "pop", ...to };
      if (job) openInvoice(job, true);
      setTab(to.tab);
      setStep(to.step);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (configMissing) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 20, padding: 32, fontFamily: "var(--font-body, system-ui, sans-serif)", background: "var(--cream, #FFF6E8)", color: "var(--ink, #1c1a26)", textAlign: "center", lineHeight: 1.6, fontSize: 16, maxWidth: 560, margin: "0 auto" }}>
        <p style={{ fontFamily: "var(--font-display, serif)", fontSize: 32, lineHeight: 1.1 }}>App config missing</p>
        <p>
          Add <code style={{ background: "var(--paper, #fff)", padding: "2px 6px", borderRadius: 6 }}>.env.local</code> next to <code style={{ background: "var(--paper, #fff)", padding: "2px 6px", borderRadius: 6 }}>package.json</code> with your Supabase + Stripe keys, then restart the dev server.
        </p>
        <pre style={{ textAlign: "left", background: "var(--ink, #1c1a26)", color: "var(--cream, #FFF6E8)", padding: 16, borderRadius: 12, overflow: "auto", fontFamily: "var(--font-mono, monospace)", fontSize: 13, width: "100%", boxSizing: "border-box" }}>
          {`VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
VITE_STRIPE_PUBLISHABLE_KEY=pk_test_...`}
        </pre>
        <p>Terminal: <code style={{ background: "var(--paper, #fff)", padding: "2px 6px", borderRadius: 6 }}>npm run dev</code> — use the Network URL if localhost does not load in the editor browser.</p>
      </div>
    );
  }

  if (authLoading) return (
    <div style={{ height: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--cream, #FFF6E8)" }} role="status" aria-label="Loading">
      <Mark size={44} />
    </div>
  );

  // Password-recovery links land straight on the new-password form.
  // (In development, ?authpage=login|register|forgot_password|update_password shows this page without a recovery link, to look at it.)
  const devAuthPage = DEV_AUTH_PAGE;
  if (recoveredMode || devAuthPage || (authOpen && !currentUser)) {
    return (
      <>
        <Stage scene={0} />
        {authOpen && !recoveredMode && !devAuthPage && <button type="button" className="auth-back" onClick={() => setAuthOpen(false)}>← Back</button>}
        <Auth
          variant="page"
          onAuthSuccess={(user) => {
            setCurrentUser(user);
            setRecoveredMode(false);
          }}
          initialMode={recoveredMode ? "update_password" : (devAuthPage || "login")}
        />
      </>
    );
  }

  // Logged-out visitors get the scroll landing; its "Start pricing" opens the calculator as a guest (GUEST MODE, above), its "Sign in" the page above.
  if (!currentUser && !guest) {
    return (
      <Suspense fallback={<div style={{ height: "100vh", background: "#05030D" }} />}>
        <Scrapbook />
      </Suspense>
    );
  }

  // A different role or pricing model starts the quote over for that model: a sensible quantity, the rate worked out afresh (rateFor), and a share-of-a-deal
  // model starts with its usual cut. What you said about yourself (experience) stays.
  const handleResetModel = (newModel) => {
    setForm((f) => ({
      ...f,
      units: defaultUnits(newModel),
      size: defaultSize(newModel), // flyers and posters: the size the rate is for
      rateMode: undefined,
      hoursPerUnit: undefined,
      deal: modelKind(newModel) === "percent" ? { pct: newModel.base, amount: "" } : undefined,
    }));
    setMatQtys({});
    setCustomMaterials([]);
    setPrice(null);
  };

  // A guest's profile lives on this page only (GUEST MODE, above): writing it would replace the profile a signed-out account left on this device.
  const keepProfile = (p, tier, user) => (user ? saveProfile(p, tier, user) : Promise.resolve());

  // Guests see the calculator and the tutorial; anything else lives in an account, so it opens the account dialog instead.
  const goTab = (next) => {
    if (!currentUser && typeof next === "string" && !GUEST_TABS.has(next)) { setAccountAsk("tab"); return; }
    setTab(next);
  };
  // A page's own Back button: when the page it goes back to is the entry before this one, step back to it (on its step, scrolled where it was), as the
  // browser's Back would; otherwise open it.
  const goBack = (to) => { if (entry()?.from === to) window.history.back(); else goTab(to); };
  // The Quote page's moves between steps. Start over, and its Undo, take the place of the step they leave: Back past them would show the steps of a
  // quote that is no longer on the page.
  const goStep = (n, opts) => {
    if (opts?.replace) nav.current.intent = { kind: "replace", tab: "calc", step: n };
    setStep(n);
  };

  // "My crafts": a craft the user adds is kept on the profile (so it follows them), and a copy goes into every job and template that uses it.
  const saveCrafts = (crafts) => {
    const p = { ...profile, customCrafts: crafts };
    setProfile(p);
    return keepProfile(p, userTier, currentUser);
  };
  const addCustomCraft = (craft) => saveCrafts(addCraft(profile.customCrafts, craft));
  const removeCustomCraft = (name) => {
    if (category === CUSTOM_FIELD && role.name === name) { setCategory(Object.keys(BASE_DATA)[0]); setRoleIdx(0); setModelIdx(0); }
    return saveCrafts(removeCraft(profile.customCrafts, name));
  };
  // A saved job or template that used a craft this profile does not have (another device, or it was removed) brings its own copy: put it back.
  const craftsWith = (item) => {
    const c = item?.customCraft;
    if (!c?.name || ALL_DATA[item.category]?.roles.some((r) => r.name === item.role)) return null;
    return addCraft(profile.customCrafts, { keywords: [], materials: [], ...c, custom: true });
  };

  const materialsCost = [
    ...mats.map(m => ({ ...m, id: m.name, cost: matPriceOverrides[m.name] ?? m.cost })),
    ...customMaterials.map(m => ({ ...m, id: m.name, cost: matPriceOverrides[m.name] ?? m.cost }))
  ].reduce((s, m) => s + (matQtys[m.id] || 0) * m.cost, 0);

  const set = (k) => (v) => { setForm(f => ({ ...f, [k]: v })); setPrice(null); };

  function handleCalc() {
    const cMult = clients.find(c => c.id === selectedClientId)?.rateMultiplier || 1.0;
    // only the usage answers this craft's Rights step asks: none for a cake or a day of crew work, the scope for design, all three for a licence
    setPrice(calcPrice({ ...form, ...rightsFor(category, role.name, form), baseRate, materialsCost, clientMultiplier: cMult }));
    setSelectedTier("fair");
    setSaved(false);
    setGlowStep(null);
    try { playCalculate(); } catch {}
  }

  // Start over hands back what it cleared, so the Quote page can offer Undo (handleUndoReset puts it back, price and all: the craft is not cleared).
  function handleReset() {
    const before = { form, matQtys, customMaterials, price, saved };
    setForm({
      units: defaultUnits(model),
      size: defaultSize(model),
      complexity: "Standard",
      usage: "Personal",
      rush: false,
      revisions: 1,
      platformFee: 0,
      clientType: "Individual",
      travelExpense: 0,
      notes: "",
      experience: form.experience, // who you are does not change with a new quote
      deal: modelKind(model) === "percent" ? { pct: model.base, amount: "" } : undefined,
    });
    setMatQtys({});
    setCustomMaterials([]);
    setPrice(null);
    setSaved(false);
    setResetKey(prev => prev + 1);
    setGlowStep('role');
    return before;
  }
  function handleUndoReset(before) {
    if (!before) return;
    setForm(before.form);
    setMatQtys(before.matQtys);
    setCustomMaterials(before.customMaterials);
    setPrice(before.price);
    setSaved(before.saved);
    setResetKey(prev => prev + 1);
  }
  // The job record for the quote on screen, without its invoice number and dates: handleSave gives those out, or, for a guest's kept quote, the first load
  // after the account exists (effect 2).
  const jobFromQuote = () => ({
    ...form,
    baseRate,
    rateMode: rate.mode, // how the rate was reached (typical, goal, mine, deal); a saved job reopens on its own rate whatever this says
    sizeMult: rate.sizeMult, // baseRate already includes this (a 24 x 36 in poster is the base rate x 1.8); kept so the job can be reopened
    category,
    role: role.name,
    model: model.type,
    customCraft: role.custom ? craftPayload(role) : undefined, // a craft of the user's own travels with the job so it reopens anywhere
    materialsCost,
    materials: [
      ...mats.map(m => ({ name: m.name, cost: matPriceOverrides[m.name] ?? m.cost, qty: matQtys[m.name] || 0 })),
      ...customMaterials.map(m => ({ name: m.name, cost: matPriceOverrides[m.name] ?? m.cost, qty: matQtys[m.name] || 0 }))
    ].filter(m => m.qty > 0),
    travelExpense: form.travelExpense,
    invoiceTotal: undefined, // a re-quote invalidates any earlier invoice total
    ...rightsFor(category, role.name, form), // the usage answers the price used, and no others (a craft with no usage question saves none)
    price: price[selectedTier === "low" ? "low" : selectedTier === "premium" ? "premium" : "fair"],
    status: form.status || "pending",
    clientId: selectedClientId || null,
    invoiceStatus: form.invoiceStatus || "pending",
    sentAt: form.sentAt || null,
    paidAt: form.paidAt || null,
    notes: form.notes
  });

  async function handleSave() {
    // A guest: keep the quote for the tab and ask for the account. It becomes their first job once the account exists (effect 2).
    if (!currentUser) {
      const quote = jobFromQuote();
      pendingRef.current = quote;
      tabStore.set(PENDING_KEY, JSON.stringify(quote));
      setAccountAsk("save");
      return;
    }
    if (savingRef.current) return;
    savingRef.current = true;
    try {
      // If we're editing an existing job, preserve its invoice details
      const isEdit = !!form.id;
      let invoiceNumber = form.invoiceNumber;
      let invoiceDate = form.invoiceDate || new Date().toISOString();
      let dueDate = form.dueDate || new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();

      if (!isEdit || !invoiceNumber) {
        const next = nextInvoiceFor(profile);
        ({ invoiceNumber, invoiceDate, dueDate } = next);
        setProfile(next.profile);
        await saveProfile(next.profile, userTier, currentUser);
      }

      const updatedJobs = await saveJob({
        ...jobFromQuote(),
        date: invoiceDate,
        invoiceNumber,
        invoiceDate,
        dueDate,
      }, userTier, currentUser);

      setJobs(updatedJobs);
      setSaved(true);
      try { playSave(); } catch {}
      setTimeout(() => setTab("history"), 500);
    } catch (e) {
      console.error("handleSave Error:", e);
      // it used to fail in silence: the quote is still on the page, so say so and offer the same press again
      notify({ tone: "error", text: "This quote didn't save. Check your connection, then try again.", action: { label: "Try again", run: handleSave } });
    } finally {
      savingRef.current = false;
    }
  }
  async function handleDeleteJob(id) {
    const job = jobs.find(j => String(j.id) === String(id));
    setDeleteTarget({ type: "job", id, label: job ? `Job ${job.invoiceNumber || 'ESTIMATE'}` : "this job" });
    setShowDeleteModal(true);
  }

  const confirmDelete = async () => {
    if (!deleteTarget.id) return;
    const { type, id } = deleteTarget;

    try {
      if (type === "job") {
        const updated = await deleteJob(id, userTier, currentUser);
        setJobs(updated);
      } else if (type === "client") {
        const updated = await deleteClientFromStorage(id, userTier, currentUser);
        setClients(updated);
        if (String(selectedClientId) === String(id)) setSelectedClientId("");
      } else if (type === "template") {
        const updated = await deleteTemplateFromStorage(id, userTier, currentUser);
        setTemplates(updated);
      }
    } catch (err) {
      console.error(`[App.jsx] Error deleting ${type}:`, err);
      notify({ tone: "error", text: `That ${type} wasn't deleted. Check your connection and try again.` });
    } finally {
      setShowDeleteModal(false);
      setDeleteTarget({ type: null, id: null, label: "" });
    }
  };
  function handleEditJob(j) {
    const restored = craftsWith(j);
    const data = restored ? withCustomCrafts(BASE_DATA, restored) : ALL_DATA;
    if (!j.category || !data[j.category]) {
      notify({ tone: "error", text: `This job's field${j.category ? ` (${j.category})` : ""} isn't in the app, so it can't open on the Quote page.` });
      return;
    }
    if (restored) saveCrafts(restored);
    setCategory(j.category);
    const catD = data[j.category];
    const rIdx = catD.roles.findIndex(r => r.name === j.role);
    if (rIdx >= 0) {
      setRoleIdx(rIdx);
      const mIdx = catD.roles[rIdx].models.findIndex(m => m.type === j.model);
      if (mIdx >= 0) setModelIdx(mIdx);
    }

    // a saved job reopens on the rate it was saved with (see rateMode below); its baseRate includes any size multiplier, which rateFor applies again, so take it out here
    setOwnRate(Math.round(((j.baseRate || 25) / (j.sizeMult || 1)) * 10000) / 10000);

    // Restore materials and custom items
    const qtys = {};
    const customs = [];
    if (j.materials && Array.isArray(j.materials)) {
      j.materials.forEach(m => {
        qtys[m.name] = m.qty;
        // Check if it was a custom material (not in the standard list for this role)
        const roleMats = catD?.roles[rIdx]?.materials || [];
        const isStandard = roleMats.some(std => std.name === m.name);
        if (!isStandard) {
          customs.push({ name: m.name, cost: m.cost });
        }
      });
    }
    setMatQtys(qtys);
    setCustomMaterials(customs);

    setForm({
      ...j, // Spread everything to preserve ID and invoice metadata
      units: j.units || 1,
      // null = clicked off on the Quote page ("doesn't apply"): it stays off; a job saved before a field existed gets the default (both price at x1)
      complexity: j.complexity === null ? null : j.complexity || "Standard",
      usage: j.usage === null ? null : j.usage || "Personal",
      rush: j.rush || false,
      revisions: j.revisions === 0 ? 0 : j.revisions || 1, // 0 is an answer (no revisions, a small discount), so it reopens as 0; only a missing count becomes 1
      platformFee: j.platformFee || 0,
      clientType: j.clientType === null ? null : j.clientType || "Individual",
      travelExpense: j.travelExpense || 0,
      notes: j.notes || "",
      rateMode: j.deal ? undefined : "mine" // a saved quote keeps the rate it was saved with; a deal is worked out again from its own figures
    });
    setPrice(null);
    setResumed(false);
    setStep(0);
    setTab("calc");
  }

  async function handleSaveTemplate() {
    if (!canAddTemplate(userTier, templates.length)) {
      setUpgradeFeature('templates');
      setShowUpgradeModal(true);
      setShowSaveTemplateModal(false);
      return;
    }
    const template = {
      id: "tpl-" + Date.now(),
      name: newTemplateForm.name || "Untitled Template",
      category,
      role: role.name,
      model: model.type,
      customCraft: role.custom ? craftPayload(role) : undefined,
      baseRate,
      sizeMult: rate.sizeMult,
      form: quoteOnly(form),
      materials: [
        ...mats.filter(m => (matQtys[m.name] || 0) > 0).map(m => ({ ...m, cost: matPriceOverrides[m.name] ?? m.cost, qty: matQtys[m.name] })),
        ...customMaterials.map(m => ({ ...m, cost: matPriceOverrides[m.name] ?? m.cost, qty: matQtys[m.name] || 1 }))
      ],
      notes: newTemplateForm.notes,
      createdAt: new Date().toISOString(),
      usageCount: 0
    };
    await saveTemplateToStorage(template, userTier, currentUser);
    setTemplates(await loadTemplatesFromStorage(userTier, currentUser));
    setShowSaveTemplateModal(false);
    setTab("templates");
  }

  async function handlePlanSelect(targetTier, interval = 'month') {
    setShowUpgradeModal(false);
    if (targetTier === "portal") {
      try {
        await redirectToBillingPortal();
      } catch (e) {
        notify({ tone: "error", text: `The billing page didn't open. ${e.message || "Try again in a moment."}` });
      }
      return;
    }
    if (targetTier === "free") {
      if (subscription?.stripe_customer_id) {
        handlePlanSelect("portal"); // Redirect to portal for downgrades
      } else {
        notify({ text: "You're already on the Free plan." });
      }
      return;
    }
    if (targetTier === "pro" || targetTier === "agency") {
      const currentTier = (subscription?.tier || 'free').toLowerCase();
      if (currentTier !== 'free') {
        // Already have a paid plan? Use portal to upgrade/downgrade with proration
        handlePlanSelect("portal");
      } else {
        // New subscriber? Go to checkout
        redirectToCheckout(targetTier, interval);
      }
    }
  }

  function handleUpgrade(targetTier, interval = 'month') {
    handlePlanSelect(targetTier, interval);
  }

  async function resetAppData() {
    // the Danger zone has already asked, on the page (ProfileScreen)

    // Clear localStorage
    const keys = ['rateapp_jobs', 'rateapp_profile', 'rateapp_clients', 'rateapp_templates'];
    keys.forEach(k => localStorage.removeItem(k));
    forgetDrafts(null);

    // Sign out if possible
    try {
      await supabase.auth.signOut();
    } catch (e) {
      console.warn('[resetAppData] Sign out failed:', e);
    }

    // Reload to apply defaults
    window.location.reload();
  }

  // Emailing one job's invoice without opening the editor: the same PDF, subject and function as "Invoice & email" (the editor flow below), used by "Send invoices" to
  // send several at once. In the dev mock session the PDF is made but nothing is ever sent.
  async function emailInvoiceFor(job, { to, message = "" }) {
    const catD = ALL_DATA[job.category] || Object.values(ALL_DATA)[0];
    const pdfBase64 = await generateInvoicePDF(job, brandProfile, clients, catD, true, null, null, { whiteLabel });
    if (devMock) { // dev only: no email leaves the browser; one job can be made to fail (localStorage rateapp_dev_fail_send = its id) to try the failure path
      if (localStorage.getItem("rateapp_dev_fail_send") === String(job.id)) throw new Error("Simulated failure (dev mock)");
      return;
    }
    const session = await getValidSession();
    if (!session?.access_token) throw new Error("You must be signed in to send invoices.");
    const invNum = job.invoiceNumber ? ` #${job.invoiceNumber}` : "";
    const data = await invokeEdgeFunction("send-invoice", {
      to,
      subject: `Invoice${invNum} for ${jobTitle(job)}`,
      message: message || "Please find your invoice attached.",
      pdfBase64,
      pdfName: `${job.invoiceNumber || "INV"}_${job.role.replace(/\s+/g, "_")}.pdf`,
      fromName: brandName || profile.companyName || profile.name?.trim() || "DMGE Invoicing",
    }, session.access_token);
    if (data?.error) throw new Error(data.error);
  }

  // After an invoice went out: the job is "Sent" (the same change as the Sent button on a job card).
  async function markJobSent(id) {
    const all = await loadJobs(userTier, currentUser);
    const rec = all.find((x) => String(x.id) === String(id));
    if (!rec) return;
    rec.status = "in_progress"; rec.invoiceStatus = "sent"; rec.sentAt = new Date().toISOString();
    await saveJob(rec, userTier, currentUser);
    setJobs(await loadJobs(userTier, currentUser));
  }

  // Each emailed invoice makes a PDF, and PDFs are what a plan's daily allowance counts.
  async function addPdfCount(n) {
    const d = pdfQuotaDayKey();
    const prev = profile.pdfQuota?.day === d ? profile.pdfQuota.count : 0;
    const next = { day: d, count: prev + n };
    const p = { ...profile, pdfQuota: next };
    setProfile(p);
    setTodayPdfCount(next.count);
    await saveProfile(p, userTier, currentUser);
  }

  async function handleGatedPDF(j) {
    if (!canExportPDF(userTier, todayPdfCount)) {
      setUpgradeFeature('pdf');
      setShowUpgradeModal(true);
      return;
    }
    generateInvoicePDF(j, brandProfile, clients, ALL_DATA[j.category] || catData, false, null, null, { whiteLabel });
    const d = pdfQuotaDayKey();
    const prev = profile.pdfQuota?.day === d ? profile.pdfQuota.count : 0;
    const next = { day: d, count: prev + 1 };
    const p = { ...profile, pdfQuota: next };
    setProfile(p);
    setTodayPdfCount(next.count);
    await saveProfile(p, userTier, currentUser);
  }

  function handleGatedCSV() {
    if (!canExportCSV(userTier)) {
      setUpgradeFeature('csv');
      setShowUpgradeModal(true);
      return;
    }
    exportJobsToCSV(jobs);
  }

  const handleUseTemplate = async (t) => {
    t.usageCount = (t.usageCount || 0) + 1;
    await saveTemplateToStorage(t, userTier, currentUser);
    setTemplates(await loadTemplatesFromStorage(userTier, currentUser));

    const restored = craftsWith(t);
    const data = restored ? withCustomCrafts(BASE_DATA, restored) : ALL_DATA;
    if (restored) saveCrafts(restored);
    setCategory(t.category);
    const catD = data[t.category];
    if (catD) {
      const rIdx = catD.roles.findIndex(r => r.name === t.role);
      if (rIdx >= 0) {
        setRoleIdx(rIdx);
        const mIdx = catD.roles[rIdx].models.findIndex(m => m.type === t.model);
        if (mIdx >= 0) setModelIdx(mIdx);
      }
    }
    setOwnRate(Math.round((t.baseRate / (t.sizeMult || 1)) * 10000) / 10000);
    setForm({ ...quoteOnly(t.form), rateMode: t.form?.deal ? undefined : "mine" }); // a template keeps the rate it was saved with, and starts a new job

    const restoredQtys = {};
    const restoredCustomMats = [];
    const restoredOverrides = {};
    const defaultMats = catD?.roles.find(r => r.name === t.role)?.materials || [];
    const defaultMatNames = new Set(defaultMats.map(m => m.name));

    (t.materials || []).forEach(m => {
      restoredQtys[m.name] = m.qty || 1;
      restoredOverrides[m.name] = m.cost;
      if (!defaultMatNames.has(m.name)) {
        restoredCustomMats.push({ name: m.name, cost: m.cost });
      }
    });

    setMatQtys(restoredQtys);
    setCustomMaterials(restoredCustomMats);
    setMatPriceOverrides(restoredOverrides);
    setPrice(null);
    setSaved(false);
    setResetKey(prev => prev + 1);
    setResumed(false);
    setStep(0);
    setTab("calc");
  };

  const handleDeleteTemplate = async (id) => {
    await deleteTemplateFromStorage(id, userTier, currentUser);
    setTemplates(await loadTemplatesFromStorage(userTier, currentUser));
  };

  function handleSendQuote(job) {
    openInvoice(job, false); // a fresh sheet, from the job (STAYING PUT, above)
    setTab("invoice_editor");
  }

  async function sendEmail() {
    if (!emailForm.to) {
      setEmailStatus({ type: "error", message: "Please enter a recipient email address." });
      return;
    }

    setIsSendingEmail(true);

    try {
      const catD = ALL_DATA[selectedJobForEmail.category] || Object.values(ALL_DATA)[0];
      // Generate PDF using the enhanced template logic, passing the editor data
      // Agency with Stripe connected: add a pay-online link. Optional, so any failure just sends the plain invoice.
      let payUrl = null;
      if (PAY_LINK_ENABLED && userTier === "agency" && selectedJobForEmail?.id && selectedJobForEmail.invoiceStatus !== "paid") {
        try {
          // The link must charge what the invoice shows, including any discount or tax edited on the sheet.
          const total = Number(invoiceEditorData?.totalDue);
          if (Number.isFinite(total) && total > 0) {
            await saveJob({ ...selectedJobForEmail, invoiceTotal: Math.round(total * 100) / 100 }, userTier, currentUser);
          }
          payUrl = await createInvoicePayLink(selectedJobForEmail.id);
        } catch (e) { console.info("[invoice] no pay link:", e.message); }
      }
      const pdfBase64 = await generateInvoicePDF(selectedJobForEmail, brandProfile, clients, catD, true, invoiceEditorData, payUrl, { whiteLabel });

      const invoicePayload = {
        to: emailForm.to,
        subject: emailForm.subject,
        // the existing function sends this text as the email body, so the pay link goes here (no function change needed)
        message: [emailForm.message || "Please find your invoice attached.", payUrl ? `Pay online by card: ${payUrl}` : ""].filter(Boolean).join("\n\n"),
        pdfBase64: pdfBase64,
        pdfName: `${selectedJobForEmail.invoiceNumber || 'INV'}_${selectedJobForEmail.role.replace(/\s+/g, '_')}.pdf`,
        fromName: brandName || profile.companyName || profile.name?.trim() || "DMGE Invoicing"
      };
      const session = await getValidSession();
      if (!session?.access_token) throw new Error('You must be signed in to send invoices.');

      const data = await invokeEdgeFunction('send-invoice', invoicePayload, session.access_token);
      if (data?.error) throw new Error(data.error);
      // Successfully sent
      try { playEmail(); } catch {}
      setEmailStatus({ type: "success", message: "Invoice successfully dispatched!" });
      dropInvoiceDraft();
      // let the inline success banner be seen before heading back to Jobs
      setTimeout(() => {
        setTab("history");
        setEmailStatus({ type: null, message: "" });
      }, 1600);
    } catch (err) {
      console.error("Failed to send email:", err);
      setEmailStatus({ type: "error", message: "Failed to send: " + (err.message || "") });
    } finally {
      setIsSendingEmail(false);
    }
  }

  const handleAddCustomMaterial = () => {
    setNewMatForm({ name: "", cost: 0 });
    setShowMatModal(true);
  };

  const confirmAddMaterial = () => {
    if (newMatForm.name) {
      setCustomMaterials([...customMaterials, { ...newMatForm }]);
      setMatQtys(q => ({ ...q, [newMatForm.name]: 1 }));
      setShowMatModal(false);
      setPrice(null);
    }
  };

  const fmtDate = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const windowedJobs = getJobsWithinWindow(jobs, userTier);
  const dashboardJobCount = TIERS[userTier]?.limits.historyDays === Infinity ? jobs.length : windowedJobs.length;
  const historyJobs = windowedJobs; // Jobs works out what was billed from these (only jobs marked Sent or Paid count: src/screens/HistoryScreen.jsx)

  const filteredJobs = historyJobs.filter(j => jobStatusFilter === "all" || j.status === jobStatusFilter);

  const materialSummary = Object.entries(matQtys)
    .filter(([, qty]) => qty > 0)
    .map(([name, qty]) => `${name} x${qty}`)
    .join(", ") || "None";

    // White-label colors only count when the user really customised them: the old retro defaults saved in existing
  // profiles (#1A1A1A, #0A0A0A, #FFB347, #E91E63) are treated as unset so they do not fight the new look.
  const worldScreen = (tab === "calc" && !CLASSIC_CALC) || tab in PAGE_SCENE; // screens painted over the scrapbook scene

  // Everything the extracted screens need, in one bag (see src/screens/*).
  const ctx = {
    notify,
    ALL_DATA,
    addCustomCraft,
    addPdfCount,
    advanceGlow,
    brandProfile,
    whiteLabel,
    baseRate,
    catData,
    category,
    clients,
    confirmAddMaterial,
    confirmDelete,
    currentUser,
    customMaterials,
    deleteTarget,
    emailForm,
    emailInvoiceFor,
    emailStatus,
    filteredJobs,
    fmtDate,
    form,
    glowStep,
    guest: isGuest, // pricing without an account (GUEST MODE, above)
    handleAddCustomMaterial,
    handleCalc,
    handleDeleteJob,
    handleEditJob,
    handleGatedCSV,
    handleGatedPDF,
    handleLogoUpload,
    handlePlanSelect,
    handleReset,
    handleUndoReset,
    handleResetModel,
    handleSave,
    handleSaveTemplate,
    handleSendQuote,
    handleToggleMute,
    handleUpgrade,
    handleUseTemplate,
    goBack,
    historyJobs,
    isSendingEmail,
    jobStatusFilter,
    jobs,
    loadClientsFromStorage,
    loadJobs,
    loadTemplatesFromStorage,
    markJobSent,
    matPriceOverrides,
    matQtys,
    materialSummary,
    materialsCost,
    mats,
    model,
    modelIdx,
    muted,
    newMatForm,
    newTemplateForm,
    ownRate,
    price,
    profile,
    rate,
    removeCustomCraft,
    resetAppData,
    resetKey,
    resumed, // the quote came back after a reload or a closed tab (STAYING PUT)
    setResumed,
    role,
    roleIdx,
    saveClientToStorage,
    saveJob,
    saveProfile: keepProfile, // a guest's profile is not written to the device
    saveTemplateToStorage,
    saved,
    selectedClientId,
    selectedJobForEmail,
    selectedTier,
    sendEmail,
    set,
    setCategory,
    setClients,
    setDeleteTarget,
    setEmailForm,
    setEmailStatus,
    setForm,
    setInvoiceEditorData,
    setJobStatusFilter,
    setJobs,
    setMatPriceOverrides,
    setMatQtys,
    setModelIdx,
    setNewMatForm,
    setNewTemplateForm,
    setOwnRate,
    setPrice,
    setProfile,
    setRoleIdx,
    setScene,
    setSelectedClientId,
    setSelectedTier,
    setShowDeleteModal,
    setShowMatModal,
    setShowSaveTemplateModal,
    setShowUpgradeModal,
    setTab: goTab, // a guest's way to the account pages goes through the account dialog
    setTemplates,
    setUpgradeFeature,
    showDeleteModal,
    showMatModal,
    showSaveTemplateModal,
    showUpgradeModal,
    step, // the Quote page's step, kept here so Back, a reload and other pages leave it where it was
    setStep: goStep,
    templates,
    todayPdfCount,
    upgradeFeature,
    userTier,
    windowedJobs,
  };

return (
    <>
      {/* the first stop for Tab on every app page: past the top bar to the page's title */}
      <SkipToContent to="app-main" />

      <style>{`
        /* App-mode globals (only while the signed-in app is mounted; the landing page scrolls normally). */
        *{box-sizing:border-box;margin:0;padding:0;}
        html, body { overflow: hidden; height: 100%; }
        body { background: var(--cream, #FFF6E8); }
        .app-wrapper{scrollbar-width:thin;}
        input{outline:none;}
        input[type=range]{-webkit-appearance:none;appearance:none;height:10px;background:var(--line-strong);border:none;border-radius:999px;outline:none;cursor:pointer;}
        input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:30px;height:30px;border-radius:50%;border:2px solid var(--paper);background:radial-gradient(circle at 35% 30%,#fff,var(--pink) 55%,var(--blue));box-shadow:var(--sh-2);cursor:pointer;}
        input[type=range]::-moz-range-thumb{width:30px;height:30px;border-radius:50%;border:2px solid var(--paper);background:radial-gradient(circle at 35% 30%,#fff,var(--pink) 55%,var(--blue));box-shadow:var(--sh-2);cursor:pointer;}
        ::-webkit-scrollbar{width:10px;}
        ::-webkit-scrollbar-track{background:transparent;}
        ::-webkit-scrollbar-thumb{background:var(--line-strong);border-radius:999px;}
        input::-webkit-outer-spin-button,
        input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
        input[type=number] { -moz-appearance: textfield; }
        .app-wrapper { overflow-wrap: break-word; word-break: normal; }
        @media (max-width: 768px) { .app-wrapper { overflow-x: hidden !important; } }

      `}</style>

      {worldScreen
        ? <Stage scene={tab === "calc" ? scene : PAGE_SCENE[tab]} calm={tab !== "calc"} />
        : <React.Suspense fallback={null}><AppLiquid tab={tab} /></React.Suspense>}

      <AppTopBar
        tab={tab}
        userTier={userTier}
        setTab={goTab}
        onSignUp={isGuest ? () => setAccountAsk("account") : undefined}
        brand={{ name: brandName, logo: brandLogo }}
        baseRate={baseRate}
        baseRateHasCents={baseRateHasCents}
        onBaseRateChange={(n) => { setOwnRate(Math.round((n / (rate.sizeMult || 1)) * 10000) / 10000); setForm((f) => ({ ...f, rateMode: "mine", deal: undefined })); setPrice(null); }}
      />
      <Notice notice={notice} onClose={closeNotice} />

      {/* the page itself: the one main landmark, between the top bar (header) and the dock (nav); "Skip to content" goes to its title, or to it */}
      <main id="app-main" tabIndex={-1} className="app-wrapper" ref={scrollerRef} style={{
        height: "100vh",
        overflowY: "auto",
        overflowX: "hidden",
        background: "transparent",
        position: "relative",
        zIndex: 1,
        fontFamily: "var(--font-body)",
        color: "var(--ink)",
      }}>
        {/* each tab remounts on change and eases in while the liquid flies out and back in */}
        <div className={"app-stage" + (tab === "calc" && !CLASSIC_CALC ? "" : " kit-page-enter") + (tab in PAGE_SCENE ? ` wp wp-${tab} wp--${tab === "analytics" ? "glass" : "paper"}` : "")} key={tab}>
          {/* the pages show once a kept quote is back (STAYING PUT), which is before the first paint */}
          {draftChecked && (<>

            {/* MAIN CALCULATION CONTENT */}
            {tab === "calc" && (CLASSIC_CALC ? <CalcScreen ctx={ctx} /> : <QuoteJourney ctx={ctx} />)}

            {tab === "history" && <HistoryScreen ctx={ctx} />}

            {tab === "templates" && <TemplatesScreen ctx={ctx} />}

            {tab === "clients" && <ClientsScreen ctx={ctx} />}

            {tab === "analytics" && <React.Suspense fallback={null}><AnalyticsScreen ctx={ctx} /></React.Suspense>}

            {tab === "tutorial" && <TutorialScreen ctx={ctx} />}

            {/* INVOICE EDITOR TAB */}
            {tab === "invoice_editor" && <InvoiceEditorScreen ctx={ctx} />}


            {tab === "pricing" && <PricingScreen ctx={ctx} />}

            {tab === "profile" && <ProfileScreen ctx={ctx} />}
          </>)}
        </div>
      </main>

      {/* a guest has no dock: their pages are the quote and the tutorial (the Quote page's own Tutorial button), and the top bar's Sign up */}
      {!isGuest && (
        <AppDock
          tab={tab}
          setTab={setTab}
          canViewInsights={canViewAnalytics(userTier)}
          onLockedInsights={() => { setUpgradeFeature("analytics"); setShowUpgradeModal(true); }}
          jobCount={dashboardJobCount}
          onSignOut={signOut}
        />
      )}

      <AppModals ctx={ctx} />

      {isGuest && accountAsk && (
        // closing it without an account lets the kept quote go: a later Sign up should not file a quote that may have changed since
        <GuestAccount
          reason={accountAsk}
          onClose={() => { setAccountAsk(null); pendingRef.current = null; tabStore.drop(PENDING_KEY); }}
          onAuthSuccess={(user) => { if (user) setCurrentUser(user); }}
        />
      )}
    </>
  );
}
