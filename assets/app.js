/** Router, boot, and event wiring. */

import { Store, hasLocalProgress, seedLocalProgress } from "./store.js";
import { roadmapView, moduleView, settingsView, finishHint, codeLinks, warmupView, glossaryView } from "./views.js";

const root = document.getElementById("app");
const contentCache = new Map(); // keyed "<trackId>:<phaseId>"
const stores = new Map();       // keyed by trackId, lazily built
let tracks = [];                // data/tracks.json's list, in display order
let store = null;               // the Store for whichever track is on screen

/* ── helpers ──────────────────────────────────────────── */

function toast(message, kind = "") {
  document.querySelector(".toast")?.remove();
  const el = document.createElement("div");
  el.className = `toast ${kind ? `toast--${kind}` : ""}`;
  el.textContent = message;
  document.body.append(el);
  setTimeout(() => el.remove(), 4200);
}

async function loadJson(path) {
  const res = await fetch(path, { cache: "no-cache" });
  if (!res.ok) throw new Error(`Could not load ${path} (${res.status})`);
  return res.json();
}

async function phaseContent(track, phaseId) {
  const key = `${track.id}:${phaseId}`;
  if (contentCache.has(key)) return contentCache.get(key);
  let data = null;
  try {
    data = await loadJson(`${track.phasesDir}/content-${phaseId}.json`);
  } catch {
    data = { modules: {} }; // content not written yet — the view says so
  }
  contentCache.set(key, data);
  return data;
}

/** Find a track by id, falling back to the default (first / no basePath) track. */
function findTrack(id) {
  return tracks.find((t) => t.id === id) || tracks.find((t) => !t.basePath) || tracks[0];
}

/** Lazily build and cache the Store for one track. */
async function ensureStore(trackId) {
  const track = findTrack(trackId);
  if (stores.has(track.id)) return stores.get(track.id);

  const outline = await loadJson(track.outline);
  if (!hasLocalProgress(track.progressKey)) {
    try {
      seedLocalProgress(track.progressKey, await loadJson(track.progressFile));
    } catch {
      /* no committed progress yet — defaults are fine */
    }
  }
  const s = new Store(outline, track);
  s.allTracks = tracks;
  s.codeStatus = new Map(); // moduleId → CI state of the learner's work branch (in memory only)
  stores.set(track.id, s);

  // Reconcile with the repo in the background so another device's progress shows up.
  if (s.canSync) {
    s.pull()
      .then((found) => { if (found && store === s) route(); })
      .catch(() => { /* offline or bad token — Settings surfaces it on demand */ });
  }
  return s;
}

/** Push progress in the background; never block the UI on the network. */
function syncQuietly(message) {
  if (!store.canSync) return;
  store.sync(message).catch((err) => toast(err.message, "bad"));
}

/* ── views ────────────────────────────────────────────── */

function mount(html, { scroll = true } = {}) {
  root.innerHTML = html;
  if (scroll) window.scrollTo({ top: 0, behavior: "instant" });
}

function trackHome(track) {
  return track.basePath ? `#/${track.basePath}` : "#/";
}

function showRoadmap() {
  document.title = store.outline.meta.title || store.track.title;
  mount(roadmapView(store));
}

async function showModule(id) {
  const mod = store.get(id);
  if (!mod) return showRoadmap();

  if (!store.isUnlocked(id)) {
    toast(`Day ${mod.day} is still locked — finish the earlier days first, or unlock everything in Settings.`);
    // Correct the URL too, so a refresh doesn't land back on the locked module.
    const home = trackHome(store.track);
    if (location.hash !== home) location.hash = home;
    else showRoadmap();
    return;
  }

  const pack = await phaseContent(store.track, mod.phase.id);
  const content = pack.modules?.[id] || null;

  document.title = `${mod.title} — ${store.track.title}`;
  mount(moduleView(store, mod, content));
  if (content) {
    wireModule(mod, content);
    wireAids(mod, content);
  }
}

async function showGlossary() {
  const terms = await loadGlossary(store.track);
  document.title = `Glossary — ${store.track.title}`;
  mount(glossaryView(store, terms));
}

function showSettings() {
  document.title = `Settings — ${store.track.title}`;
  mount(settingsView(store));
  wireSettings();
}

/* ── module interactions ──────────────────────────────── */

function wireModule(mod, content) {
  const tasks = content.tasks || [];
  const quiz = content.quiz || [];
  const answerKey = quiz.map((q) => q.answer);

  const refreshFinish = () => {
    const state = store.state(mod.id) || {};
    const checks = state.tasks || [];
    const answered = (state.quizAnswers || []).filter(Number.isInteger).length;
    const left = tasks.length - checks.filter(Boolean).length;
    const codeOk = !content.code || store.codeStatus.get(mod.id) === "passing";
    const ready = left <= 0 && answered >= quiz.length && codeOk;

    const line = document.getElementById("finish-state");
    const btn = document.getElementById("finish");
    const force = document.getElementById("force");

    if (line && !store.isDone(mod.id)) {
      line.innerHTML = ready
        ? `Ready to mark <b>day ${mod.day}</b> complete`
        : finishHint(left, answered, quiz.length, content.code, codeOk);
    }
    if (btn) btn.disabled = !ready;
    if (force && ready) force.remove();
  };

  root.querySelectorAll('input[data-task]').forEach((box) => {
    box.addEventListener("change", () => {
      const checks = Array.from(root.querySelectorAll('input[data-task]')).map((b) => b.checked);
      store.setTasks(mod.id, checks);
      refreshFinish();
    });
  });

  root.querySelectorAll("#quiz .opt").forEach((btn) => {
    btn.addEventListener("click", () => {
      const qi = Number(btn.dataset.q);
      const oi = Number(btn.dataset.o);
      const q = quiz[qi];
      const card = root.querySelector(`.q[data-q="${qi}"]`);
      if (!q || !card || card.dataset.settled) return;
      card.dataset.settled = "1";

      store.setQuizAnswer(mod.id, qi, oi, answerKey);

      card.querySelectorAll(".opt").forEach((o) => {
        const idx = Number(o.dataset.o);
        o.disabled = true;
        if (idx === q.answer) o.classList.add("opt--right");
        else if (idx === oi) o.classList.add("opt--wrong");
      });

      const why = card.querySelector(".q__why");
      why.innerHTML = `<b>${oi === q.answer ? "Correct." : "Not quite."}</b> ${escapeText(q.explain)}`;
      why.hidden = false;
      refreshFinish();
    });
  });

  const finish = (opts = {}) => {
    store.complete(mod.id);
    const label = opts.forced ? " (self-attested)" : "";
    syncQuietly(`progress: day ${mod.day} — ${mod.title}${label}`);
    const next = store.core.find((m) => !store.isDone(m.id));
    toast(next ? `Day ${mod.day} logged. Next up: ${next.title}` : `That was the last one. All ${store.total} days complete.`, "ok");
    showModule(mod.id);
  };

  if (content.code) {
    showCodeStatus(content.code, store.codeStatus.get(mod.id) || "checking");
    checkCode(mod, content.code).then((state) => {
      showCodeStatus(content.code, state);
      refreshFinish();
    });
  }

  const reveal = document.getElementById("drill-reveal");
  reveal?.addEventListener("click", () => {
    const answer = document.getElementById("drill-answer");
    const open = answer.hidden;
    answer.hidden = !open;
    reveal.setAttribute("aria-expanded", String(open));
    reveal.textContent = open ? "Hide the answer" : "Reveal the bugs";
  });

  document.getElementById("finish")?.addEventListener("click", () => finish());
  document.getElementById("force")?.addEventListener("click", () => finish({ forced: true }));
  document.getElementById("undo")?.addEventListener("click", () => {
    store.uncomplete(mod.id);
    syncQuietly(`progress: reopened day ${mod.day} — ${mod.title}`);
    showModule(mod.id);
  });
}

/* ── learning aids: worked example, diagram, glossary, warm-up ── */

const glossaryCache = new Map(); // trackId → [{ term, aliases?, def }]

async function loadGlossary(track) {
  if (!track.glossary) return [];
  if (!glossaryCache.has(track.id)) {
    const data = await loadJson(track.glossary).catch(() => ({ terms: [] }));
    glossaryCache.set(track.id, data.terms || []);
  }
  return glossaryCache.get(track.id);
}

function wireAids(mod, content) {
  // Worked example: reveal one step at a time.
  const steps = Array.from(root.querySelectorAll(".walk__step"));
  const next = document.getElementById("walk-next");
  const all = document.getElementById("walk-all");
  const reveal = (count) => {
    steps.forEach((s, i) => { s.hidden = i >= count; });
    if (count >= steps.length) { next?.remove(); all?.remove(); }
  };
  next?.addEventListener("click", () => {
    const shown = steps.filter((s) => !s.hidden).length;
    reveal(shown + 1);
    steps[shown]?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
  all?.addEventListener("click", () => reveal(steps.length));

  // Interactive diagram: each one is its own small module, loaded only when a lesson uses it.
  const demo = document.getElementById("demo");
  if (demo && /^[\w-]+$/.test(demo.dataset.demo)) {
    import(`./demos/${demo.dataset.demo}.js`)
      .then((m) => { if (demo.isConnected) { demo.innerHTML = ""; m.mount(demo); } })
      .catch(() => { demo.innerHTML = `<p class="demo__loading">Couldn't load this diagram.</p>`; });
  }

  const lesson = document.getElementById("lesson");
  loadGlossary(store.track).then((terms) => {
    if (lesson?.isConnected && terms.length) annotateTerms(lesson, terms);
  });

  mountWarmup(mod).catch(() => {});
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Underline the first use of each glossary term in the lesson text and attach its definition. */
function annotateTerms(container, terms) {
  const entries = [];
  for (const t of terms) for (const name of [t.term, ...(t.aliases || [])]) entries.push({ name, t });
  entries.sort((a, b) => b.name.length - a.name.length); // longest first, so "refresh token" beats "token"
  const used = new Set();
  const skip = (el) => el.closest("code, pre, a, h1, h2, h3, h4, .term");

  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);

  for (const node of nodes) {
    if (!node.parentElement || skip(node.parentElement)) continue;
    let rest = node;
    for (const { name, t } of entries) {
      if (used.has(t.term) || !rest?.nodeValue) continue;
      const m = new RegExp(`(^|[^\\w-])(${escapeRe(name)})(?![\\w-])`, "i").exec(rest.nodeValue);
      if (!m) continue;
      const start = m.index + m[1].length;
      const hit = rest.splitText(start);
      const after = hit.splitText(m[2].length);
      const span = document.createElement("span");
      span.className = "term";
      span.tabIndex = 0;
      span.dataset.def = t.def;
      span.setAttribute("aria-label", `${hit.nodeValue}: ${t.def}`);
      hit.replaceWith(span);
      span.textContent = m[2];
      used.add(t.term);
      rest = after; // keep looking for other terms in the remainder of this text node
    }
  }
}

/** Two questions from earlier days: roughly 2 and 6 lessons back, so recall is spaced. */
async function mountWarmup(mod) {
  const host = document.getElementById("warmup");
  const idx = store.core.findIndex((m) => m.id === mod.id);
  if (!host || idx < 1) return;

  const picks = [...new Set([idx - 2, idx - 6].map((i) => Math.max(0, Math.min(idx - 1, i))))];
  const items = [];
  for (const i of picks) {
    const earlier = store.core[i];
    const pack = await phaseContent(store.track, earlier.phase.id);
    const quiz = pack.modules?.[earlier.id]?.quiz || [];
    if (quiz.length) items.push({ mod: earlier, q: quiz[(mod.day + i) % quiz.length] });
  }
  if (!items.length || !host.isConnected) return;

  host.innerHTML = warmupView(items);
  host.hidden = false;
  host.querySelectorAll(".wopt").forEach((btn) => {
    btn.addEventListener("click", () => {
      const { q } = items[Number(btn.dataset.w)];
      const card = btn.closest(".q");
      const picked = Number(btn.dataset.o);
      card.querySelectorAll(".wopt").forEach((o) => {
        const oi = Number(o.dataset.o);
        o.disabled = true;
        if (oi === q.answer) o.classList.add("opt--right");
        else if (oi === picked) o.classList.add("opt--wrong");
      });
      const why = card.querySelector(".q__why");
      why.innerHTML = `<b>${picked === q.answer ? "Correct." : "Not quite."}</b> ${escapeText(q.explain)}`;
      why.hidden = false;
    });
  });
}

/* ── lab code: CI status for the learner's work branch ── */

const CODE_TTL_MS = 60_000;
const codeCheckedAt = new Map(); // moduleId → timestamp of the last status fetch

const CODE_TEXT = {
  checking: (b) => `Checking CI for <code>${b}</code>…`,
  passing: (b) => `✓ Checks passing on <code>${b}</code>. The code part of this lesson is done.`,
  failing: (b, l) => `✗ Checks failing on <code>${b}</code>. <a href="${l.checks}" target="_blank" rel="noopener noreferrer">See the run</a>`,
  running: (b, l) => `● Checks running on <code>${b}</code>… <a href="${l.checks}" target="_blank" rel="noopener noreferrer">Watch</a>`,
  none: (b) => `No CI run on <code>${b}</code> yet. Push the branch (or open the PR) to run the checks.`,
  nobranch: (b) => `No <code>${b}</code> branch yet. Create it from the start branch with the commands above.`,
  hidden: (b, l, repo) =>
    `Can't see <code>${repo}</code>: it's private, and the GitHub token in <a href="#/${store.track.basePath ? `${store.track.basePath}/` : ""}settings">Settings</a> can't read it. Make the repo public, or give that token read access to it (Actions and Contents).`,
  error: () => `Couldn't reach GitHub to check CI. Try again in a minute, or add a GitHub token in Settings (anonymous checks are limited to 60 an hour).`,
};

function showCodeStatus(code, state) {
  const el = document.getElementById("code-status");
  if (!el) return;
  el.dataset.state = state;
  el.innerHTML = (CODE_TEXT[state] || CODE_TEXT.error)(`work/${escapeText(code.lesson)}`, codeLinks(code), escapeText(code.repo));
}

/** passing | failing | running | none | nobranch | hidden | error — cached for a minute per module. */
async function checkCode(mod, code) {
  const cached = store.codeStatus.get(mod.id);
  if (cached && cached !== "error" && Date.now() - (codeCheckedAt.get(mod.id) || 0) < CODE_TTL_MS) return cached;

  const state = await fetchCodeStatus(code).catch(() => "error");
  store.codeStatus.set(mod.id, state);
  codeCheckedAt.set(mod.id, Date.now());
  return state;
}

async function fetchCodeStatus(code) {
  const api = `https://api.github.com/repos/${code.repo}`;
  const branch = `work/${code.lesson}`;
  const token = store.settings.token;

  // Use the token when there is one (private repos need it). A token that can't see this
  // repo answers 401/403/404, so retry anonymously: that works for a public repo.
  const get = async (url) => {
    const base = { Accept: "application/vnd.github+json" };
    let res = await fetch(url, { headers: token ? { ...base, Authorization: `Bearer ${token}` } : base });
    if (token && [401, 403, 404].includes(res.status)) res = await fetch(url, { headers: base });
    return res;
  };

  // GitHub answers 404 for a private repo you can't read, so check the repo first;
  // otherwise "can't see it" would look like "no branch yet".
  const repo = await get(api);
  if (repo.status === 404) return "hidden";
  if (!repo.ok) return "error";

  const head = await get(`${api}/branches/${branch}`);
  if (head.status === 404) return "nobranch";
  if (!head.ok) return "error";
  const sha = (await head.json()).commit?.sha;

  // Workflow runs for the branch's latest commit (the push run and the pull-request run).
  // The Actions API works with a fine-grained token that has "Actions: read".
  const res = await get(`${api}/actions/runs?head_sha=${sha}&per_page=20`);
  if (!res.ok) return "error";
  const { workflow_runs: runs = [] } = await res.json();
  if (!runs.length) return "none";
  if (runs.some((r) => r.status !== "completed")) return "running";
  return runs.every((r) => ["success", "skipped", "neutral"].includes(r.conclusion)) ? "passing" : "failing";
}

function escapeText(s) {
  const d = document.createElement("div");
  d.textContent = String(s);
  return d.innerHTML;
}

/* ── settings interactions ────────────────────────────── */

function wireSettings() {
  const val = (id) => document.getElementById(id).value.trim();

  document.getElementById("save").addEventListener("click", () => {
    // The field renders empty when a token is already saved, so an empty
    // value means "keep it" rather than "clear it".
    const typed = val("token");
    store.saveSettings({
      ...(typed ? { token: typed } : {}),
      owner: val("owner"),
      repo: val("repo"),
      unlockAll: document.getElementById("unlockAll").checked,
    });
    store.setStartDate(val("startsOn"));
    toast("Saved.", "ok");
    showSettings();
  });

  document.getElementById("cleartoken")?.addEventListener("click", () => {
    if (!confirm("Remove the saved token? Progress stays on GitHub, but this device stops syncing.")) return;
    store.saveSettings({ token: "", lastSynced: null });
    toast("Token removed — sync is off on this device.");
    showSettings();
  });

  document.getElementById("unlockAll").addEventListener("change", (e) => {
    store.saveSettings({ unlockAll: e.target.checked });
  });

  document.getElementById("syncnow").addEventListener("click", async (e) => {
    e.target.disabled = true;
    try {
      await store.sync("progress: manual sync");
      toast("Pushed to GitHub.", "ok");
      showSettings();
    } catch (err) {
      toast(err.message, "bad");
      e.target.disabled = false;
    }
  });

  document.getElementById("pullnow").addEventListener("click", async (e) => {
    e.target.disabled = true;
    try {
      const found = await store.pull();
      toast(found ? "Pulled and merged from GitHub." : "No progress.json in the repo yet.", found ? "ok" : "");
      showSettings();
    } catch (err) {
      toast(err.message, "bad");
      e.target.disabled = false;
    }
  });

  document.getElementById("export").addEventListener("click", () => {
    const blob = new Blob([store.exportJson()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "progress.json";
    a.click();
    URL.revokeObjectURL(a.href);
  });

  const file = document.getElementById("importfile");
  document.getElementById("importbtn").addEventListener("click", () => file.click());
  file.addEventListener("change", async () => {
    const f = file.files?.[0];
    if (!f) return;
    try {
      store.importJson(await f.text());
      toast("Progress restored.", "ok");
      showSettings();
    } catch (err) {
      toast(`Could not read that file — ${err.message}`, "bad");
    }
  });

  document.getElementById("reset").addEventListener("click", () => {
    if (!confirm("Clear all local progress? If sync is on you can pull it back from GitHub.")) return;
    store.importJson('{"version":1,"modules":{}}');
    toast("Local progress cleared.");
    showSettings();
  });
}

/* ── routing ──────────────────────────────────────────── */
//
// The default track's roadmap/module/settings stay at the root paths that
// have always worked here (#/, #/module/:id, #/settings) — bookmarks, the
// daily-alert links, and anything already pointing at those keep working.
// Every other track lives under #/t/<trackId>/...

function parseHash() {
  const hash = location.hash.replace(/^#/, "") || "/";
  const trackMatch = hash.match(/^\/t\/([\w-]+)(\/.*)?$/);
  if (trackMatch) return { trackId: trackMatch[1], rest: trackMatch[2] || "/" };
  return { trackId: findTrack(null).id, rest: hash };
}

async function route() {
  const { trackId, rest } = parseHash();
  store = await ensureStore(trackId);

  const moduleMatch = rest.match(/^\/module\/([\w.-]+)$/);
  if (moduleMatch) return showModule(moduleMatch[1]);
  if (rest === "/settings") return showSettings();
  if (rest === "/glossary") return showGlossary();
  return showRoadmap();
}

/* ── boot ─────────────────────────────────────────────── */

(async function boot() {
  try {
    ({ tracks } = await loadJson("data/tracks.json"));
    if (!Array.isArray(tracks) || !tracks.length) throw new Error("data/tracks.json has no tracks");
  } catch (err) {
    root.innerHTML = `<main class="wrap panel"><h1>Could not start</h1>
      <div class="notice notice--bad"><strong>${escapeText(err.message)}</strong>
      This site must be served over HTTP — opening index.html from the filesystem blocks fetch().
      Run <code>python3 -m http.server 8080</code> in the repo and open localhost:8080.</div></main>`;
    return;
  }

  try {
    await route();
  } catch (err) {
    root.innerHTML = `<main class="wrap panel"><h1>Could not start</h1>
      <div class="notice notice--bad"><strong>${escapeText(err.message)}</strong></div></main>`;
    return;
  }

  window.addEventListener("hashchange", route);
})();
