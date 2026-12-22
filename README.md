# Learning Trail

A personal, interactive learning site — one `#/` roadmap per subject, same engine underneath. Built for one person, on purpose: every module assumes you already know React Native and TypeScript, and ties back either to a hands-on project or a real production codebase instead of teaching from zero.

**→ [Open the site](https://aswin-dot.github.io/backend-mastery/)**

## Tracks

The site holds more than one independent learning track now — each its own outline, its own progress file in this repo, its own pace. `data/tracks.json` lists them; a small switcher in the masthead (the two-letter pill next to the settings cog) jumps between them.

| Track | Path | Days | What it covers |
|---|---|---|---|
| **Backend Mastery** | `#/` (default) | 45 | Mobile developer → backend engineer: Node/Express, PostgreSQL + Supabase, five practice projects, NestJS, a real production codebase, DevOps, AWS, system design. |
| **Mobile Architecture Mastery** | `#/t/mobile` | 31 | Engineering Lead → the go-to authority for everything mobile (with the breadth of knowledge a VP or Head of Mobile would need): a Day 1 setup module, the React Native New Architecture, offline-first data, native modules, scaling a codebase and a team, product/growth instrumentation, three full system-design case studies, three portfolio-grade build projects, and the leadership judgment that role actually tests. |

**Built for engineering with AI agents.** Every module in both tracks has two sections beyond the lesson itself: *Why it's this way* (the history and constraints behind the design) and *What the agent gets wrong* (the mistakes coding agents typically make on that topic, and how to catch them in review). Each phase has an **agent review drill**: an agent-written change with planted bugs to find before revealing the answer. Every build module ends with an agent-first pass: let the agent build it, predict, explain every line, break it, and rewrite the critical piece by hand. The point is the knowledge that stays valuable when code is cheap: mental models, the reasons behind designs, and review judgment.

**Lab repos.** Coding lessons come with ready-to-run code: [rn-lab](https://github.com/Aswin-Dot/rn-lab) for the mobile track and [backend-lab](https://github.com/Aswin-Dot/backend-lab) for Backend Mastery. Each lesson has a `lesson/<id>-start` branch (brief, `TODO`s, tests that fail until you're done) and a `lesson/<id>-done` branch (the reference solution). You work on `work/<id>`, open a PR into the start branch, and the lesson page reads that branch's CI status: "Mark complete" unlocks when the checks pass. The pilot covers mobile Days 1, 3, 4 and 6–9, and backend Days 3–6.

Adding a third track means: a new `outline-<id>.json`, a new `phases-<id>/` content directory, a new entry in `data/tracks.json` with its own `progressKey` and `progressFile`, and a `basePath` of `t/<id>` — the router, the store, and every view already generalize over that.

**Mobile Architecture Mastery's content status:** all 31 modules are written: a Day 1 "Start here" setup module (the `rn-lab` app, profilers, accounts, study routine), then 8 phases with full lessons, tasks, quizzes and resources — RN internals, state and offline-first, native platform depth, scaling codebases and teams, product/growth and AI-assisted engineering, three system-design case studies, three portfolio builds, and leadership.

**Daily alert:** the daily-plan workflow runs once per track. Mobile Architecture Mastery posts its own labelled comment to the same Daily Plan issue (via `TRACK=mobile`), starting once a Day 1 date is set in that track's Settings and synced to `progress-mobile.json`.

---

## Backend Mastery, in detail

An interactive 45-day path that takes a mobile developer from "I've only ever *called* APIs" to shipping production backend work — one module a day, 1–2 hours an evening.

---

## The path

| Phase | Days | Modules | Hours | Side quests | Focus |
|---|---|---|---|---|---|
| **0. Foundations** | 1–6 | 6 | 7.5 | 1 | The backend mental model — from `fetch()` to a layered server |
| **1. The Data Layer** | 7–10 | 4 | 5.0 | 1 | SQL, PostgreSQL, and what Supabase actually is |
| **2. Project 1: Task Manager** | 11–14 | 4 | 6.0 | — | Your first real API — auth, schema, RLS, services |
| **3. Real-time, Jobs & Files** | 15–20 | 6 | 8.8 | 2 | The concepts behind every chat screen, upload, and background task |
| **4. Production Data Patterns** | 21–27 | 7 | 9.8 | 3 | Money, search, caching, RBAC — plus API design and security done right |
| **5. NestJS** | 28–29 | 2 | 3.0 | 1 | The opinionated framework — DI, modules, guards, DTOs |
| **6. The Real Codebase** | 30–36 | 7 | 9.8 | 1 | Bun, Hono, Drizzle, RLS pools, twin job queues — and your first PRs |
| **7. DevOps & AWS** | 37–42 | 6 | 9.0 | 2 | Docker, CI/CD, observability, incident response, the AWS you actually need |
| **8. System Design & Mastery** | 43–45 | 3 | 4.5 | 2 | Design the systems you've been building — then prove it all |

**45 core modules · ~63 hours · 13 optional side quests** (another ~40 hours of depth for anything you want to go deeper on).

Modules unlock in sequence, so there's exactly one thing to do on any given evening. Side quests branch off each phase and never block the path — they're where the full project builds, Stripe, AWS deployment, and load testing live.

### How a module works

Each one follows the same shape, because the shape is the pedagogy:

1. **The problem** — a real scenario. A screen that double-charges. A feed showing duplicate items. A 3am page. You should recognize the symptom before you learn the fix.
2. **The idea** — plain English, one strong analogy, no jargon before it's defined.
3. **In practice** — code you can actually run.
4. **In your world** — how it maps onto your own projects and codebase.
5. **Watch out** — the gotchas.

Then a task checklist, a quiz with explanations, and links to the real documentation.

Around that core, each module can carry learning aids:

- **Watch first** — one or two short videos that explain the idea, each with a note on what to watch for.
- **Follow along** — a worked example on a different, smaller problem, revealed one step at a time.
- **See it move** — an interactive diagram on lessons where a picture beats a paragraph (threads and frames, the middleware pipeline, the offline outbox, index vs scan).
- **Stuck?** — on lab lessons, three levels of hint per TODO: a nudge, the approach, then nearly the code.
- **Warm-up** — before each quiz, two questions from earlier lessons. They aren't scored; recalling old material is what makes it stick.
- **Glossary** — the first use of a term in a lesson is underlined with its definition, and every track has a glossary page.

Some modules add a **deliberate trap**: build the naive version, break it on purpose, and see the failure mode with your own eyes. Enqueue a job on the wrong queue and watch it silently never run. Rename a response field and watch the mobile client get `undefined` with nothing in the logs. The traps are the curriculum; the working version is just the vehicle.

Phase-ending modules are **checkpoints** — a handful of questions to answer out loud, cold, with no notes. "Point at any line and tell me what breaks if I delete it" is the standard.

---

## Progress tracking

Progress lives in `localStorage` and, when a token is configured, syncs to `progress.json` in this repo — so it follows you across devices and the daily alert knows where you are.

**Setting up sync:**

1. Create a [fine-grained personal access token](https://github.com/settings/personal-access-tokens/new).
2. Scope it to **this repository only**, with **Contents: Read and write**. Nothing else.
3. Open **Settings** on the site and paste it in.

The token is stored only in your browser and sent only to `api.github.com`. It is never committed and never logged. Checking off a module commits an updated `progress.json`; if you complete something on another device first, the two are merged rather than overwritten.

No token? Progress still works locally, and **Settings → Backup** exports the same `progress.json` you can commit by hand.

---

## Daily alert

`.github/workflows/daily-plan.yml` runs every morning at **07:00 IST**, reads `progress.json`, works out which day is due, and comments on the pinned **Daily Plan** issue with a link straight to it.

The comment @mentions you, which is what makes GitHub notify you — install the GitHub mobile app and it arrives as a push. It also tells you when you've slipped behind the one-a-day pace, and nudges harder after two quiet days.

**Optional phone push via [ntfy](https://ntfy.sh):** set a repository variable named `NTFY_TOPIC` to a private topic name and subscribe to it in the ntfy app.

Test it any time from the Actions tab — **Daily plan → Run workflow**, with the dry-run box checked to print without posting.

---

## Local development

No build step, no dependencies. It's ES modules, hand-written CSS, and JSON.

```bash
python3 -m http.server 8080
```

Then open <http://localhost:8080>. (Opening `index.html` directly won't work — `fetch()` is blocked on `file://`.)

```
index.html                    shell
assets/app.js                 router (multi-track) + boot
assets/views.js               roadmap, module reader, settings — all track-aware
assets/store.js               progress state, derived stats, GitHub sync — one Store per track
assets/md.js                  markdown renderer (escape-first, no HTML passthrough)
assets/app.css               the whole design system
data/tracks.json              the list of tracks — add one here to add a track
data/outline.json             Backend Mastery's curriculum
data/outline-mobile.json      Mobile Architecture Mastery's curriculum
data/phases/content-*.json    Backend Mastery module content, one file per phase
data/phases-mobile/content-*.json  Mobile Architecture Mastery module content
scripts/daily-plan.mjs        the daily notifier — TRACK=<id> picks the track
scripts/validate-content.mjs  content linter — --outline/--dir pick the track
docs/content-spec.md          the style contract every module follows
```

**Validate content** after editing any phase file (defaults to Backend Mastery; pass `--outline`/`--dir` for another track):

```bash
node scripts/validate-content.mjs
node scripts/validate-content.mjs --outline data/outline-mobile.json --dir data/phases-mobile
```

It checks JSON shape, quiz answer ranges, that every resource URL is `https`, that no raw HTML leaked into the markdown, and that every module in `outline.json` has content.

**Preview a day's alert** without posting:

```bash
DRY_RUN=1 GITHUB_REPOSITORY=aswin-dot/backend-mastery node scripts/daily-plan.mjs
```

---

## Adding or editing content

`data/outline.json` defines the path — phases, day numbers, titles, time estimates. `data/phases/content-<phaseId>.json` holds the actual lessons, keyed by module id. Both are plain JSON with no build step, so a typo fix is a one-line commit.

If you write new modules, follow [`docs/content-spec.md`](docs/content-spec.md) — it's the contract that keeps every module readable in the same voice, and the validator enforces the mechanical half of it.

---

## License

MIT. The curriculum structure and site are free to reuse; if you fork it for your own ramp, the content spec is the part worth copying.
