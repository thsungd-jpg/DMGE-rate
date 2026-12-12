import React, { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { frameSequence } from "../world/framePlayer";
import { SAYINGS } from "./sayings";
import { CRAFTS, EXAMPLE, PLANS, TAX_SET_ASIDE, dollars, times } from "./landingFacts";
import { Wordmark } from "../components/Brand";
import "./scrapbook.css";

import sky from "./assets/sky.webp";
import saturn from "./assets/piece-saturn.webp";
import planetA from "./assets/piece-planet-a.webp";
import planetB from "./assets/piece-planet-b.webp";
import crescent from "./assets/piece-crescent.webp";
import rainbow from "./assets/piece-rainbow.webp";
import wave from "./assets/piece-wave.webp";
import star4 from "./assets/piece-star4.webp";
import star6 from "./assets/piece-star6.webp";

gsap.registerPlugin(ScrollTrigger);

// The animations are frame sequences (WebP frames of your clips) scrubbed by the scroll timeline: scrolling down plays them forward and scrolling back
// up plays them in reverse. Two things move by themselves: the jelly turns backwards while you are at the very top (000%), and the galaxy plays at
// the very bottom (100%).
const urlsOf = (files) => Object.entries(files).sort(([a], [b]) => a.localeCompare(b)).map(([, url]) => url);
const jellyUrls = urlsOf(import.meta.glob("./assets/jelly-seq/*.webp", { eager: true, query: "?url", import: "default" })); // your DMGE logo animation on black (the hero)
const filmUrls = urlsOf(import.meta.glob("./assets/reveal-seq/*.webp", { eager: true, query: "?url", import: "default" })); // 1280x720: the blob bursting into the galaxy, then the galaxy loop
const diveUrls = urlsOf(import.meta.glob("./assets/dive-seq/*.webp", { eager: true, query: "?url", import: "default" })); // 1280x720: the camera falling into the blob until its light fills the frame (pressing "Start pricing")
// All three sets were made with scripts/video-to-frames.mjs, which bakes in a soft glow so edges are never harsh: the jelly frames are the 940px picture in a
// 1166px canvas whose margin holds the glow spilling past the picture (it fades to black before the canvas edge), and the burst has the same glow while
// the blob is still on dark, fading out as the busy galaxy scene takes over.
const JELLY_PICTURE = 940, JELLY_FRAME = 1166;
const IDLE_FPS = 24;     // at the very top the jelly turns backwards by itself at its own speed (8 s a turn); scrolling then turns it forwards from wherever it is
const CLIP_FRAMES = 120; // the first frames of the film are the burst (24 fps, scrubbed); the rest is the galaxy loop (12 fps), which starts on the picture the burst ends on
const LOOP_FPS = 12;     // the loop's frame rate: at the very bottom of the page it plays by itself at this rate (10 s a turn)
const ORB = { x: 0.64, y: 0.488 }; // where the glowing orb sits in the film frame (measured: it stays within 1% of this through the whole loop)
// The dive: the story's own "Start pricing" at its end (and "Start free" under the plans) plays the dive clip over the whole screen, the first time at the speed it was
// made at (24 fps, 5 s), and the next page opens from its last light. The "Start pricing" at the top is the shortcut: no dive.
const END = { x: 0.513, y: 0.47 }; // where that light is centred in the clip's last frame, as a fraction of the picture (measured)
const DIVE_FPS = 24;
// A visitor sees the whole dive once. After that (this browser remembers it) the same clip plays in about 1.5 s, and a Skip button is there every time.
const DIVE_SEEN = "dmge-dive-seen";
const SHORT_SECS = 1.5;
const OPEN_SECS = 0.9;   // at the start the picture opens out from the film's 16:9 box until it fills the screen
const BLOOM_SECS = 0.45; // at the end the clip's last light is crossfaded into the glow the next page opens from (the gradient in index.html)
// Where the blob's core is across the clip: [how far through the clip, how far across the picture] (measured). When the picture has to be cropped to fill a
// narrow screen (a phone held upright) the crop follows it, so the blob stays in the middle of the screen.
const TRACK = [[0, 0.648], [0.25, 0.636], [0.62, 0.628], [0.83, 0.608], [0.93, 0.57], [1, 0.512]];
const follow = (p) => {
  for (let i = 1; i < TRACK.length; i++) if (p <= TRACK[i][0]) { const [p0, x0] = TRACK[i - 1], [p1, x1] = TRACK[i]; return x0 + (x1 - x0) * (p - p0) / (p1 - p0); }
  return TRACK[TRACK.length - 1][1];
};
// Where the 1280x720 picture sits on a screen g (its size, and the widths the picture has when it fits inside it and when it fills it) at clip progress p, once it
// has opened out by e (0 = the film's box, 1 = filling the screen): its size, and the top-left corner. The middle of the screen shows the picture's own middle at
// first, then, as it opens, the point it is cropped around (the blob, held as near the middle as the edges of the picture allow).
const place = (g, p, e) => {
  const S = g.fit + (g.fill - g.fit) * e, H = S * 9 / 16; // the picture's size on screen
  const half = (view, size) => Math.min(0.5, view / (2 * size)); // half of what the screen shows of it, as a fraction of it
  const hx = half(g.vw, S), hy = half(g.vh, H);
  const ux = 0.5 + (Math.min(1 - hx, Math.max(hx, follow(p))) - 0.5) * e, uy = 0.5 + (Math.min(1 - hy, Math.max(hy, END.y)) - 0.5) * e;
  return { S, H, k: S / 1280, x: g.vw / 2 - ux * S, y: g.vh / 2 - uy * H };
};
// Where "Start pricing" goes: the calculator, as a guest, with no account asked for until they save a quote (App.jsx, GUEST MODE). theme=dark keeps the night going.
const NEXT = "/?start=1&theme=dark";
const SIGN_IN = "/?signin=1&theme=dark"; // the plain link for people who already have an account: no dive
// Privacy and Terms are drafted in docs/legal for the owner's review. The footer links stay off until the owner has approved the wording and the pages exist,
// e.g. [{ label: "Privacy", href: "/privacy" }, { label: "Terms", href: "/terms" }].
const LEGAL_LINKS = [];

const PIECES = [
  { src: saturn, x: 9, y: 52, w: 13, d: 0.5, t: 14 }, { src: planetA, x: 91, y: 50, w: 10, d: 0.7, t: 18 },
  { src: crescent, x: 50, y: 84, w: 6, d: 0.4, t: 16 }, { src: rainbow, x: 36, y: 88, w: 7, d: 1.1, t: 12 }, // the crescent arches over the scroll hint, not behind it
  { src: wave, x: 64, y: 88, w: 6.5, d: 1.2, t: 13 },
];
// The pair of lines owns this much scroll whatever its length: its words share out the reading time, then both lines rest on screen together (hold) and
// dissolve (out). beat is the pause between the two lines, counted in word steps. See the saying effect.
const MSG = { at: 0.18, span: 0.19, fade: 0.016, hold: 0.04, out: 0.03, beat: 1.5 };
const JELLY_LEN = 0.18; // the hero jelly turns once, from the top to the end of the threshold, where it has faded out

// Timeline times are fractions of 660vh of scroll (the length of the first, longer track), so the track can be resized without changing
// the pace of the earlier beats: the timeline is pinned to LEN instead of 1 and the track height follows it.
//   0.00 the hero · 0.18 the saying · 0.37 the example quote fills in · 0.54 the blob bursts into the galaxy · 0.62 the crafts are named · 0.72 the call to action
// After the track, the plans and the footer scroll up over the galaxy in the normal way.
const TEXT_END = MSG.at + MSG.span;  // the last word has fully faded out: pure black
const NOTE = { at: TEXT_END, len: 0.17 }; // the example quote: it rises out of the black, its lines fill in one by one, it rests, and it leaves
const NOTE_END = NOTE.at + NOTE.len;
const FADE_IN = 0.05;              // the film comes up to full over this much scroll (on a wide screen it already glows faintly behind the quote)
const CLIP_AT = NOTE_END;          // the burst starts when the quote has gone
const CLIP_LEN = 0.2;              // scroll given to the burst (the first CLIP_FRAMES frames of the film)
const CRAFTS_AT = CLIP_AT + 0.08;  // as the burst settles into the galaxy, the crafts are named
const CTA_AT = CRAFTS_AT + 0.1;    // the call to action fades in once the crafts have gone
const LEN = CTA_AT + 0.06;         // timeline length: the end of the story, where the galaxy starts to play by itself
const TRACK_VH = 100 + 660 * LEN;  // scroll distance is the track minus one screen

// A saying marks the word or words that glow yellow, the way "work" does in the headline, with *stars*: "Risk is not knowing your *number*."
const plain = (saying) => saying.replace(/\*/g, "");
const wordsOf = (saying) => {
  let on = false;
  return saying.split(" ").map((raw) => {
    const stars = raw.split("*").length - 1, opens = raw.startsWith("*");
    if (opens) on = true;
    const word = { text: plain(raw), accent: on };
    if (stars >= 2 || (stars === 1 && !opens)) on = false; // "*word*" and "*word*." close at once; "*your" stays open until "number*"
    return word;
  });
};
// Data saver is on, or the connection is very slow (2G): the frames (tens of MB in all) would cost more than they give there, so the landing shows its
// still version, as it does for reduced motion
const saveData = () => { const c = navigator.connection; return !!c && (c.saveData === true || /2g$/.test(c.effectiveType || "")); };

const LAST_KEY = "dmge-saying"; // the saying shown last time, so a new visit starts on a different one
const pick = (not) => {
  let i;
  do { i = Math.floor(Math.random() * SAYINGS.length); } while (SAYINGS.length > 1 && i === not);
  return i;
};
const firstSaying = () => {
  let last = -1;
  try { const v = localStorage.getItem(LAST_KEY); if (v !== null) last = +v; } catch { /* private mode: no memory, still random */ }
  return pick(last);
};

export default function Scrapbook() {
  const root = useRef(null);
  const jelly = useRef(null);   // <canvas>: the logo animation in the centre
  const film = useRef(null);    // <canvas>: the blob bursting into the galaxy, then the galaxy loop
  const dive = useRef(null);    // <canvas>: the dive into the blob (empty until "Start pricing" is pressed)
  const wordsTl = useRef(null); // the timeline that fades the saying's words in and out; rebuilt whenever the saying changes
  const departRef = useRef(null); // the dive into the orb, started by the call to action (null in the still version, where the link just navigates)
  const skipRef = useRef(null);   // during the dive: ends it now and opens the next page
  const skipBtn = useRef(null);   // the dive's Skip button
  const [pct, setPct] = useState(0);
  const [chapter, setChapter] = useState("Open");
  const [saying, setSaying] = useState(firstSaying);
  const sayingNow = useRef(saying); sayingNow.current = saying; // the scroll handler reads this, so it never goes stale
  // the still version, a composed poster: for reduced motion, and for data saver or a very slow connection (saveData above)
  const still = typeof window !== "undefined" && (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || saveData());

  useEffect(() => {
    const el = root.current, jc = jelly.current, fc = film.current, dc = dive.current;
    // The jelly fills the room between the words at the top (the headline and the line under it) and the scroll hint, so it never sits behind them: its
    // picture is at most half the screen high and 70% of its width, and the canvas is larger again by the glow margin.
    const placeJelly = () => {
      const sub = el.querySelector(".sb-sub"), top = sub ? sub.offsetTop + sub.offsetHeight + 12 : window.innerHeight * 0.3;
      const bottom = window.innerWidth <= 600 ? 96 : 76; // the hint (and, on a phone, the counter under it)
      const room = Math.max(0, window.innerHeight - top - bottom);
      const pic = Math.max(140, Math.min(room * 0.94, window.innerWidth * 0.7, window.innerHeight * 0.52));
      jc.style.width = jc.style.height = (pic * JELLY_FRAME / JELLY_PICTURE).toFixed(1) + "px";
      el.style.setProperty("--jelly-top", Math.round(top) + "px"); el.style.setProperty("--jelly-bottom", bottom + "px");
    };
    const portrait = () => window.innerWidth < window.innerHeight * 0.9; // a screen taller than wide (a phone held upright)
    const jellySeq = frameSequence(jc, jellyUrls, { width: JELLY_FRAME, height: JELLY_FRAME, loopFrom: 0 }); // a seamless loop: it can turn either way for ever
    if (still) {
      // the still version: the jelly holds a single pose (a dozen frames are fetched), nothing is scrubbed, and the film and the dive are never fetched
      el.classList.add("sb-reduced");
      placeJelly(); jellySeq.show(24);
      document.fonts?.ready.then(placeJelly); // the headline's size is only final once its font is in
      window.addEventListener("resize", placeJelly);
      return () => { window.removeEventListener("resize", placeJelly); jellySeq.destroy(); };
    }
    const filmSeq = frameSequence(fc, filmUrls, { width: 1280, height: 720, loopFrom: CLIP_FRAMES - 1, blend: true });
    const diveSeq = frameSequence(dc, diveUrls, { width: 1280, height: 720 });

    // ---- frames: the timeline below moves these two numbers, and each frame is painted from them (see framePlayer.js) ----
    const spin = { f: 0 }, reel = { f: 0 };
    // At the very top (000%) the jelly turns backwards by itself. Scrolling adds forward turns on top of wherever it has got to, so nothing jumps, and
    // scrolling back to the top lands where it left off and carries on backwards.
    let atTop = true, idleAt = 0;
    // The other exception to "only when scrolling": at the very bottom (100%) the galaxy loop plays by itself, carrying on from the last burst frame,
    // so the galaxy is never left standing still. Scrolling up from there fades the film to black; while it is dark the scroll takes the frames
    // back, and they play in reverse as it fades up again.
    let auto = false, autoAt = 0, frozen = false, fade = null; // fade: the tween or timeline that dims or brightens the film
    let diving = false; // the dive clip covers the film: nothing more is painted on it
    let shiftFilm = () => {}; // portrait screens: slides the crop along with the blob (set by layoutFilm below)
    const showJelly = () => jellySeq.show(idleAt + spin.f), showFilm = () => { if (!frozen && !diving) { filmSeq.show(auto ? autoAt : reel.f); shiftFilm(auto ? CLIP_FRAMES : reel.f); } };
    const setAuto = (on) => {
      if (on === auto) return;
      auto = on; fade?.kill();
      if (on) { if (!frozen) autoAt = CLIP_FRAMES - 1; frozen = false; fade = gsap.to(fc, { opacity: 1, duration: 0.25 }); }
      else {
        frozen = true; // the last picture stays put while it dims
        fade = gsap.timeline().to(fc, { opacity: 0, duration: 0.4, ease: "power2.in" }).add(() => { frozen = false; showFilm(); })
          .to(fc, { opacity: 1, duration: 0.7, ease: "power2.out" });
      }
    };

    const lenis = new Lenis({ lerp: 0.12 });
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (t, dt) => {
      lenis.raf(t * 1000);
      if (atTop) { idleAt -= Math.min(dt, 100) / 1000 * IDLE_FPS; showJelly(); }
      if (auto) { autoAt += Math.min(dt, 100) / 1000 * LOOP_FPS; showFilm(); }
    };
    gsap.ticker.add(tick); gsap.ticker.lagSmoothing(0);
    jellySeq.show(0);
    // The frames are fetched as the visitor comes to them, not all at once on arrival (the three sets come to about 28 MB): the jelly first, as it is on
    // screen; the burst once they start to scroll; the dive (so the button can always play it) and then the galaxy loop once they reach the example quote.
    // Someone who reads the headline and leaves has fetched the jelly alone. A frame wanted before its set is in is fetched there and then (show() in
    // framePlayer.js), so a jump far down the page, or a reload there, still paints.
    let started, nearQuote; // resolved by the scroll timeline below
    const onStart = new Promise((go) => { started = go; }), onQuote = new Promise((go) => { nearQuote = go; });
    jellySeq.preload().then(() => onStart).then(() => filmSeq.preload(0, CLIP_FRAMES))
      .then(() => onQuote).then(() => diveSeq.preload()).then(() => filmSeq.preload(CLIP_FRAMES));

    // ---- opening (plays on load): the headline rises. (The jelly and the hint fade in with CSS animations; see scrapbook.css.) ----
    const open = gsap.timeline({ delay: 0.3 });
    open.from(".sb-line > span", { yPercent: 115, duration: 1.1, ease: "power4.out", stagger: 0.12 });

    // ---- scroll timeline ----
    let read = false; // the saying has started to show
    let warm = false; // near the bottom the dive's first frame is decoded and painted, ready for the button
    const tl = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: { trigger: ".sb-track", start: "top top", end: "bottom bottom", scrub: true, invalidateOnRefresh: true, // a turn of the phone re-reads portrait()
        onUpdate: (self) => {
          const pos = self.progress * LEN;
          atTop = self.progress < 0.003; // the counter still says 000%
          if (!atTop) { el.classList.add("sb-scrolled"); started(); }
          if (pos > TEXT_END - 0.06) nearQuote(); // the saying is ending and the example quote is next (the film first shows behind it)
          if (pos > MSG.at + 0.02) read = true;
          else if (read && pos < 0.1) { read = false; setSaying(pick(sayingNow.current)); } // back at the top: the next visit to the message shows another saying
          if (pos > JELLY_LEN + 0.04) jellySeq.release(); // far from a sequence: let go of its decoded frames
          if (pos < TEXT_END - 0.04) filmSeq.release();
          if (self.progress > 0.9) { if (!warm) { warm = true; diveSeq.show(0); } } else if (warm) { warm = false; diveSeq.release(); }
          setAuto(auto ? self.progress > 0.97 : self.progress >= 0.995); // a little give, so a nudge at the bottom does not dim the film
          setPct(Math.round(self.progress * 100));
          setChapter(pos < 0.12 ? "Open" : pos < TEXT_END ? "Threshold" : pos < NOTE_END ? "Price" : pos < CTA_AT ? "Reveal" : "Begin");
        } },
    });
    // 0.00-0.18 the jelly turns once while the headline leaves and everything fades to pure black
    tl.fromTo(spin, { f: 0 }, { f: jellyUrls.length - 1, duration: JELLY_LEN, immediateRender: false, onUpdate: showJelly }, 0)
      .to(".sb-hero", { opacity: 0, yPercent: -12, duration: 0.1 }, 0.04)
      .to(".sb-hint", { opacity: 0, duration: 0.05 }, 0.02)
    // 0.10-0.18 threshold: everything fades to pure black
      .to(".sb-dim", { opacity: 1, duration: 0.08 }, 0.1)
      .to([".sb-jelly-wrap", ".sb-pieces"], { opacity: 0, duration: 0.08 }, 0.1);
    // 0.18-0.37 the pair of lines (ends at TEXT_END): its words fade in and out inside this nested timeline, which the saying effect below fills
    const words = gsap.timeline({ defaults: { ease: "none" } });
    wordsTl.current = words; tl.add(words, MSG.at);
    // 0.37-0.54 the example quote: the heading and the paper note rise out of the black, the ledger fills in line by line, then the three prices and what
    // you keep; it rests, then leaves. (Opacity, not visibility: the words stay readable to screen readers even when they are not on screen.) On a wide
    // screen the blob already glows faintly beside it (the film's first picture), so the burst grows out of something you have seen.
    const n = NOTE.at;
    tl.fromTo(".sb-note", { opacity: 0 }, { opacity: 1, duration: 0.004 }, n)
      .fromTo(".sb-note-h", { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 0.03 }, n)
      .fromTo(".sb-note-card", { opacity: 0, y: 46 }, { opacity: 1, y: 0, duration: 0.035 }, n + 0.012)
      .fromTo(".sb-note-row", { opacity: 0, x: -14 }, { opacity: 1, x: 0, duration: 0.012, stagger: 0.014 }, n + 0.04)
      .fromTo(".sb-note-tier", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.012, stagger: 0.007 }, n + 0.085)
      .fromTo([".sb-note-keep", ".sb-note-fine"], { opacity: 0 }, { opacity: 1, duration: 0.012, stagger: 0.006 }, n + 0.105)
      .to(".sb-reveal", { opacity: () => (portrait() ? 0 : 0.42), duration: 0.04, onUpdate: showFilm }, n + 0.02)
      .to(".sb-note", { opacity: 0, y: -26, duration: 0.03 }, NOTE_END - 0.03)
    // the quote is gone: the film comes up to full and the blob bursts into the galaxy as you scroll (scrolling back up plays the burst in reverse). The
    // galaxy carries on by itself at the end of the story (see setAuto).
      .to(".sb-reveal", { opacity: 1, duration: FADE_IN }, NOTE_END - 0.02)
      .fromTo(reel, { f: 0 }, { f: CLIP_FRAMES - 1, duration: CLIP_LEN, immediateRender: false, onUpdate: showFilm }, CLIP_AT)
    // as it settles, a soft dark wash comes up on the side where the words sit (it stays for the call to action), and the crafts are named: real roles
      .to(".sb-scrim", { opacity: 1, duration: 0.03 }, CRAFTS_AT - 0.01)
      .fromTo(".sb-crafts", { opacity: 0 }, { opacity: 1, duration: 0.004 }, CRAFTS_AT)
      .fromTo(".sb-crafts-h", { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.025 }, CRAFTS_AT)
      .fromTo(".sb-tag", { opacity: 0, y: 14, scale: 0.92 }, { opacity: 1, y: 0, scale: 1, duration: 0.012, stagger: 0.0035 }, CRAFTS_AT + 0.012)
      .to(".sb-crafts", { opacity: 0, y: -24, duration: 0.02 }, CTA_AT - 0.02)
      .fromTo(".sb-cta", { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.05 }, CTA_AT)
      .set({}, {}, LEN); // pins the timeline length to LEN, so every position above stays a fraction of the scroll track

    // ---- cursor parallax (far layers lean) ----
    const move = (e) => { el.style.setProperty("--px", (e.clientX / window.innerWidth - 0.5).toFixed(3)); el.style.setProperty("--py", (e.clientY / window.innerHeight - 0.5).toFixed(3)); };
    window.addEventListener("pointermove", move, { passive: true });

    // On a screen taller than it is wide the 16:9 film would be a thin strip: it fills the screen instead, cropped around the orb (the dive starts from the same crop).
    const layoutFilm = () => {
      const rv = el.querySelector(".sb-reveal"), on = portrait();
      el.classList.toggle("sb-portrait", on);
      shiftFilm = () => {};
      if (!on) { rv.style.cssText = ""; return; }
      const vw = window.innerWidth, vh = window.innerHeight, fill = Math.max(vw, vh * 16 / 9), g = { vw, vh, fit: fill, fill }, q = place(g, 0, 1);
      rv.style.cssText = `left:0;top:0;width:${q.S}px;height:${q.H}px`;
      // the blob starts in the middle of the picture and ends where the orb sits (follow(0)): the crop moves from one to the other as the burst plays
      shiftFilm = (f) => { const hx = Math.min(0.5, vw / (2 * q.S)), u = Math.min(1 - hx, Math.max(hx, 0.5 + (follow(0) - 0.5) * Math.min(1, f / CLIP_FRAMES))); rv.style.transform = `translate(${(vw / 2 - u * q.S).toFixed(1)}px,${q.y.toFixed(1)}px)`; };
      shiftFilm(reel.f);
    };
    const resize = () => { placeJelly(); layoutFilm(); };
    resize(); window.addEventListener("resize", resize);
    document.fonts?.ready.then(() => { if (!gone) { placeJelly(); ScrollTrigger.refresh(); } }); // the headline's size is only final once its font is in

    // ---- after the story: the plans and the footer scroll up over the galaxy, which keeps turning and dims behind them, taking the call to action and the
    // counter down with it (the dim sits above them and below the plans) ----
    const after = gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: ".sb-plans", start: "top bottom", end: "top 30%", scrub: true } })
      .to(".sb-afterdim", { opacity: 0.82, duration: 0.83 }, 0)
      // gone, not just dimmed (a faint second button behind the plans would read as a ghost), and gone within the first fifth, before the plans' heading
      // comes up (it sits 14-16vh into the section): on a phone the call to action is at the foot of the screen, right where the heading enters
      .to([".sb-cta", ".sb-hud"], { autoAlpha: 0, duration: 0.2 }, 0)
      .set({}, {}, 1); // the length is the whole range, so the durations above are fractions of it
      // (the story's own timeline also sets the call to action's autoAlpha, but only inside the track; this one only acts below it, so they never meet)

    // ---- leaving: the dive clip opens out to fill the screen and the camera falls into the blob until its light is the whole picture; then the next page opens
    // from that same glow (see index.html). A tap or a key after the first moments hurries the rest along. ----
    let leaving = null, lead = null, busy = false, gone = false;
    const whenDive = (ms) => new Promise((done) => { // its frames are normally in long before the button shows; if not, give them a moment instead of dropping the clip
      const t0 = performance.now();
      if (diveSeq.loaded() < diveUrls.length) diveSeq.preload(); // fetches whatever is still missing
      const look = () => (diveSeq.loaded() === diveUrls.length ? done(true) : gone || performance.now() - t0 > ms ? done(false) : setTimeout(look, 80));
      look();
    });
    departRef.current = (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return; // a new-tab click just works
      e.preventDefault();
      if (busy) return; // a second press while diving must not navigate early
      busy = true;
      const href = e.currentTarget.href, bloom = el.querySelector(".sb-bloom");
      let went = false;
      const go = () => { if (!went) { went = true; window.location.assign(href); } };
      // Skip: to the clip's last light at once (the next page opens from it), or straight on while the clip is still on its way
      skipRef.current = () => { if (leaving) leaving.progress(1); else go(); };
      lenis.stop(); document.documentElement.style.overflow = "hidden"; document.documentElement.style.touchAction = "none"; // nothing scrolls while we dive
      lead = gsap.timeline().to(".sb-cta", { autoAlpha: 0, y: -14, duration: 0.35, ease: "power2.in" }, 0).to(".sb-hud", { opacity: 0, duration: 0.3 }, 0)
        .to([".sb-plans", ".sb-foot", ".sb-afterdim", ".sb-top"], { autoAlpha: 0, duration: 0.35, ease: "power2.in" }, 0) // from the plans: they step aside so the dive is seen
        // Skip comes up as the button that started the dive goes, and takes the focus that button had (so Enter or Space skips; nothing is left focused unseen)
        .fromTo(".sb-diveskip", { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: "power2.out" }, 0.15)
        .call(() => skipBtn.current?.focus({ preventScroll: true }), null, 0.2);
      const arrive = (x, y) => { // where the light ends, in screen pixels: the glow is centred there, and the next page opens from there
        try { sessionStorage.setItem("dmge-arrive", JSON.stringify({ x: x / window.innerWidth, y: y / window.innerHeight, t: Date.now() })); } catch { /* no memory: the next page just appears */ }
        bloom.style.setProperty("--ox", x + "px"); bloom.style.setProperty("--oy", y + "px");
      };
      whenDive(2500).then((clip) => {
        if (gone || went) return; // skipped while the clip was on its way
        if (!clip) { // the frames did not arrive: the plain dive stands in (the film falls toward the orb while a glow grows out of it)
          const r = fc.getBoundingClientRect(); arrive(r.left + r.width * ORB.x, r.top + r.height * ORB.y);
          leaving = gsap.timeline({ defaults: { ease: "none" }, onComplete: go })
            .to(".sb-reveal", { scale: 1.6, transformOrigin: `${ORB.x * 100}% ${ORB.y * 100}%`, duration: 1.7, ease: "power3.in" }, 0.1) // the objects drift outward as we fall in
            .to(bloom, { opacity: 1, duration: 0.5, ease: "power1.out" }, 0.15)
            .fromTo(bloom, { "--s": "9vmax" }, { "--s": "170vmax", duration: 1.6, ease: "power3.in" }, 0.15);
          return;
        }
        diving = true;
        const layer = dc.closest(".sb-dive"), pic = dc.parentElement, g = { vw: layer.clientWidth, vh: layer.clientHeight };
        g.fill = Math.max(g.vw, g.vh * 16 / 9); g.fit = portrait() ? g.fill : Math.min(g.vw, g.vh * 16 / 9); // portrait: the film already fills the screen
        const end = place(g, 1, 1); arrive(end.x + END.x * end.S, end.y + END.y * end.H);
        const n = diveUrls.length, secs = (n - 1) / DIVE_FPS, st = { f: 0, e: portrait() ? 1 : 0 }; // f: the frame; e: how far the picture has opened out
        const draw = () => { diveSeq.show(st.f); const q = place(g, st.f / (n - 1), st.e); pic.style.transform = `translate(${q.x.toFixed(1)}px, ${q.y.toFixed(1)}px) scale(${q.k.toFixed(4)})`; };
        draw();
        leaving = gsap.timeline({ defaults: { ease: "none" }, onComplete: go })
          .to(layer, { opacity: 1, duration: 0.25 }, 0) // its first frame is the film's picture, so the film is replaced without a seam
          .add(() => { filmSeq.release(); gsap.set(".sb-reveal", { visibility: "hidden" }); }, 0.3) // the clip covers the film now: let go of it
          .fromTo(st, { f: 0 }, { f: n - 1, duration: secs, onUpdate: draw }, 0) // the clip plays as it was made; it eases in by itself
          .fromTo(st, { e: st.e }, { e: 1, duration: OPEN_SECS, ease: "power2.inOut", onUpdate: draw }, 0)
          .to(pic.querySelector(".sb-dive-edge"), { opacity: 0, duration: OPEN_SECS, ease: "power2.inOut" }, 0) // the soft dark rim that hides the picture's straight edges goes as it fills the screen
          .fromTo(bloom, { opacity: 0 }, { opacity: 1, duration: BLOOM_SECS, ease: "power1.in" }, secs - BLOOM_SECS); // the last light becomes the glow the next page opens from
        // the whole dive the first time; after that the same picture, played faster, in SHORT_SECS (no memory, as in a private window: the whole dive each time)
        let seen = false;
        try { seen = localStorage.getItem(DIVE_SEEN) === "1"; localStorage.setItem(DIVE_SEEN, "1"); } catch { /* no memory */ }
        if (seen) leaving.timeScale(leaving.duration() / SHORT_SECS);
      });
    };
    const hurry = (e) => { if (leaving && leaving.time() > 0.8 && !e.repeat) leaving.timeScale(4); }; // not in the first moments: a double-click on the button must not skip it
    const hurryKey = (e) => { if (e.key === "Escape" || e.key === "Enter" || e.key === " ") hurry(e); };
    window.addEventListener("pointerdown", hurry); window.addEventListener("keydown", hurryKey);
    const back = (e) => { if (e.persisted && busy) window.location.reload(); }; // Back from the next page: start the landing afresh, not half flooded
    window.addEventListener("pageshow", back);

    return () => {
      gone = true; window.removeEventListener("pointerdown", hurry); window.removeEventListener("keydown", hurryKey);
      window.removeEventListener("pageshow", back); departRef.current = null; skipRef.current = null; lead?.kill(); leaving?.kill();
      window.removeEventListener("pointermove", move); window.removeEventListener("resize", resize);
      jellySeq.destroy(); filmSeq.destroy(); diveSeq.destroy(); fade?.kill(); wordsTl.current = null;
      gsap.ticker.remove(tick); lenis.destroy(); tl.scrollTrigger?.kill(); tl.kill(); after.scrollTrigger?.kill(); after.kill(); open.revert(); // revert, not kill: under StrictMode the effect runs twice, and a killed from() would leave the headline stranded below its line
    };
  }, [still]);

  // The pair of lines: the words of the first line appear one by one, a beat passes, then the second line does the same; both rest on screen together,
  // and dissolve into the black the film fades in from. The reading time is shared out by word count, so a short pair lingers and a long one moves on,
  // and the film always starts when the pair ends. A new pair is only swapped in while you are at the top, where none of it is on screen.
  useEffect(() => {
    const words = wordsTl.current;
    if (!words) return; // the still version: all the words just sit there
    words.clear();
    const lines = [...root.current.querySelectorAll(".sb-ln")].map((ln) => [...ln.querySelectorAll(".sb-word")]), all = lines.flat();
    const lastStart = MSG.span - MSG.hold - MSG.out - MSG.fade; // when the last word starts to appear
    const step = lastStart / (all.length - 1 + MSG.beat * (lines.length - 1));
    let k = 0;
    lines.forEach((ln, li) => ln.forEach((w) => words.fromTo(w, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: MSG.fade }, (k++ + li * MSG.beat) * step)));
    words.to(all, { opacity: 0, y: -16, duration: MSG.out * 0.6, stagger: { amount: MSG.out * 0.4 } }, lastStart + MSG.fade + MSG.hold); // a gentle left-to-right dissolve
    words.set({}, {}, MSG.span); // pins the length, so the film always starts when the pair ends
  }, [saying]);

  useEffect(() => { try { localStorage.setItem(LAST_KEY, saying); } catch { /* ignore */ } }, [saying]);

  // the landing is night whatever the app's theme, so a phone's browser bar is too (by day it stayed cream above the black page); the app's own colour
  // comes back when the landing goes
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) return undefined;
    const was = meta.getAttribute("content");
    meta.setAttribute("content", "#05030D");
    return () => meta.setAttribute("content", was);
  }, []);

  // click: ink splat at the pointer
  const splat = (e) => {
    const r = root.current.getBoundingClientRect();
    const s = document.createElement("i"); s.className = "sb-splat";
    s.style.left = e.clientX - r.left + "px"; s.style.top = e.clientY - r.top + "px";
    s.style.setProperty("--c", ["#FF9EC7", "#8EC5FF", "#9BF0C8", "#FFE98A", "#C7B8FF"][Math.floor(Math.random() * 5)]);
    root.current.appendChild(s); setTimeout(() => s.remove(), 900);
  };

  return (
    <div className="sb-root" ref={root} onPointerDown={splat}>
      {/* The way in, top right on every screen of the story: "Start pricing" (butter, and first for the keyboard) beside "Sign in". Both go straight to their
          page with no dive: they are the shortcut. The dive belongs to the story's own button at its end, and to "Start free" under the plans. Top left, the
          name of the place (not a link: this is its home), as the app's top bar has it; on a phone only the mark, so the two buttons keep their room. */}
      <header className="sb-top">
        <span className="sb-brand" role="img" aria-label="DMGE"><Wordmark size={18} color="#F6F0FF" /></span>
        <a className="sb-start" href={NEXT}>Start pricing</a>
        <a className="sb-signin" href={SIGN_IN}>Sign in</a>
      </header>
      <div className="sb-stage" aria-hidden="true">
        <div className="sb-world">
          <img className="sb-sky" src={sky} alt="" />
          <div className="sb-pieces">
            {PIECES.map((p, i) => (
              <img key={i} src={p.src} alt="" className="sb-piece" style={{ left: p.x + "%", top: p.y + "%", width: p.w + "vmin", "--d": p.d, animationDuration: p.t + "s" }} />
            ))}
          </div>
          <div className="sb-jelly-wrap"><canvas ref={jelly} className="sb-jelly" /></div>
        </div>
        <div className="sb-dim" />
        <div className="sb-reveal"><canvas ref={film} className="sb-film" /></div>
        <div className="sb-scrim" />
        <div className="sb-dive"><div className="sb-dive-pic"><canvas ref={dive} /><i className="sb-dive-edge" /></div></div>
      </div>

      <main className="sb-main">
        <div className="sb-track" style={still ? undefined : { height: TRACK_VH + "vh" }}>
          <section className="sb-hero">
            <h1 className="sb-h1" aria-label="Know what your work is worth.">
              <span className="sb-line"><span>Know what your <em>work</em> is worth.</span></span>
            </h1>
            <p className="sb-sub">Pick your craft, get three fair prices, and send the invoice. For creative freelancers.</p>
          </section>
          <p className="sb-hint">Scroll to start</p>
          <p className="sb-message">
            {/* read as one sentence (the words on screen are separate pieces, hidden from screen readers); a name on a plain <p> is not read by all of them */}
            <span className="sr-only">{plain(SAYINGS[saying].join(" "))}</span>
            {SAYINGS[saying].map((line, li) => (
              <span key={li} className="sb-ln">
                {wordsOf(line).flatMap((w, i) => [i ? " " : null, <span key={i} className="sb-word" aria-hidden="true">{w.accent ? <em>{w.text}</em> : w.text}</span>])}
              </span>
            ))}
          </p>
          <section className="sb-note" aria-labelledby="sb-note-h">
            <h2 className="sb-note-h" id="sb-note-h">Every price shows its <em>working</em>.</h2>
            <div className="sb-note-card">
              <p className="sb-note-lab">{EXAMPLE.title}</p>
              <ol className="sb-note-rows">
                {EXAMPLE.rows.map((r) => (
                  <li key={r.label} className="sb-note-row"><span>{r.label}{r.mult && <i>{times(r.mult)}</i>}</span><b>{dollars(r.value)}</b></li>
                ))}
              </ol>
              <div className="sb-note-tiers">
                <p className="sb-note-tier"><small>Budget</small><b>{dollars(EXAMPLE.budget)}</b></p>
                <p className="sb-note-tier is-fair"><small>Fair</small><b>{dollars(EXAMPLE.fair)}</b></p>
                <p className="sb-note-tier"><small>Premium</small><b>{dollars(EXAMPLE.premium)}</b></p>
              </div>
              <p className="sb-note-keep">Creative fee {dollars(EXAMPLE.fee)} + usage licence {dollars(EXAMPLE.licence)}. You keep about <b>{dollars(EXAMPLE.keep)}</b> after a {TAX_SET_ASIDE}% tax set-aside.</p>
            </div>
            <p className="sb-note-fine">An example, worked out with DMGE's own starter rates.</p>
          </section>
          {/* the crafts and the call to action: separate moments over the film; in the still version (reduced motion, data saver) they share one picture of the galaxy */}
          <div className="sb-finale">
            <section className="sb-crafts" aria-labelledby="sb-crafts-h">
              <h2 className="sb-crafts-h" id="sb-crafts-h">{CRAFTS.roles} roles. {CRAFTS.fields} fields. <em>Yours</em> is here.</h2>
              <ul className="sb-tags">
                {CRAFTS.shown.map((name) => <li key={name} className="sb-tag">{name}</li>)}
                <li className="sb-tag is-more">+{CRAFTS.more} more</li>
              </ul>
            </section>
            <div className="sb-cta">
              <h2>Your next quote <em>starts here.</em></h2>
              <a className="sb-btn" href={NEXT} onClick={(e) => departRef.current?.(e)}>Start pricing</a>
              <p className="sb-free">Free to start. No card needed.</p>
            </div>
          </div>
          <div className="sb-hud" aria-hidden="true"><span>{String(pct).padStart(3, "0")}%</span><span>{chapter}</span></div>
        </div>

        <section className="sb-plans" aria-labelledby="sb-plans-h">
          <h2 className="sb-plans-h" id="sb-plans-h">Free to <em>start</em>.</h2>
          <p className="sb-plans-sub">Upgrade when your work needs more room. Prices in US dollars.</p>
          <div className="sb-plan-grid">
            {PLANS.map((p) => (
              <article key={p.key} className="sb-plan" aria-labelledby={`sb-plan-${p.key}`}>
                <h3 id={`sb-plan-${p.key}`}>{p.name}</h3>
                <p className="sb-plan-price">{dollars(p.monthly)}{p.monthly > 0 && <small>a month</small>}</p>
                {p.monthly > 0 ? <p className="sb-plan-alt">or {dollars(p.annual)} a year</p> : <p className="sb-plan-pill">Free forever</p>}
                {p.offer && <p className="sb-plan-pill">{p.offer}</p>}
                <ul>{p.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
              </article>
            ))}
          </div>
          <a className="sb-btn sb-plans-go" href={NEXT} onClick={(e) => departRef.current?.(e)}>Start free</a>
        </section>
      </main>
      <footer className="sb-foot">
        <Wordmark size={18} color="#F6F0FF" />
        <span>© {new Date().getFullYear()} DMGE</span>
        <span className="sb-foot-gap" />
        <a href={SIGN_IN}>Sign in</a>
        {LEGAL_LINKS.map((l) => <a key={l.href} href={l.href}>{l.label}</a>)}
      </footer>
      <div className="sb-afterdim" aria-hidden="true" />
      <div className="sb-bloom" aria-hidden="true" />
      {/* the dive's way out: hidden (and out of the tab order) until a dive starts; the still version has no dive */}
      {!still && <button type="button" className="sb-diveskip" ref={skipBtn} onClick={() => skipRef.current?.()}>Skip<span className="sr-only"> to pricing</span></button>}
    </div>
  );
}
