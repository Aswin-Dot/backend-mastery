# Content Spec — Backend Mastery module content

This spec is written for the **Backend Mastery** track specifically (its facts below — his stack, his practice
projects — belong to that track). **Mobile Architecture Mastery** (`data/outline-mobile.json`,
`data/phases-mobile/`) follows the same narrative arc, markdown subset, and hard rules below, but with its own
facts: he's an Engineering Lead at Edirq on SameGen (React Native/TypeScript, Expo/EAS, Node/Postgres, PostHog,
Claude Code), targeting senior/lead/VP-of-mobile roles, with proof points at SameGen (led 3 devs, 1,600+ members
in 2 weeks), Pikvita (5k+ downloads, 450+ interviews) and Minto (100k+ downloads) to draw on instead of the five
Node/Supabase practice projects named below. One important difference in the hard rules below: **the validator's
raw-HTML check also flags TypeScript generics and JSX tags** (`getEnforcing<Spec>`, `<FlatList>`) because it
matches any `<letter`, case-insensitive — write code samples without angle brackets (`as Spec` instead of a
generic, `Row({ item })` instead of `<Row item={item} />`) rather than fighting the linter.

Lesson content for an interactive 45-day backend learning site built for **Aswin** — a senior React Native developer becoming a backend engineer and tech lead.

**What he already knows:** TypeScript, React Native, mobile app architecture, consuming REST APIs, git, shipping to app stores.
**What he doesn't:** servers, SQL, infrastructure, deployment.

**His context:** his company's app is a social app; its backend is Bun + Hono + Drizzle + Supabase Postgres with row-level security + pg-boss job queues on Railway. He also owns a second production backend built on NestJS. He has five practice projects (Express + Supabase + BullMQ) at `~/Documents/WorkFolder/SharedProjects/node+supabase/`: task-manager-api, chat-app-api, file-vault-api, marketplace-api, project-tracker-api.

`data/outline.json` is the source of truth for module ids, titles, summaries, day numbers, types, and time estimates. Read it first.

## Output format

Write ONE JSON file per phase at `data/phases/content-<phaseId>.json`:

```json
{
  "phaseId": "p0",
  "modules": {
    "m0-1": {
      "content": "<markdown string>",
      "tasks": ["<actionable checklist item>", "..."],
      "quiz": [
        { "q": "<question>", "options": ["a", "b", "c", "d"], "answer": 2, "explain": "<why>" }
      ],
      "resources": [ { "label": "<name>", "url": "https://..." } ],
      "trap": { "title": "<name>", "content": "<markdown>" },
      "drill": { "title": "<name>", "brief": "<markdown>", "code": "<markdown>", "answer": "<markdown>" },
      "code": { "repo": "Aswin-Dot/rn-lab", "lesson": "m1-4", "project": "hello-api" },
      "videos": [ { "title": "<exact title>", "by": "<channel>", "url": "https://www.youtube.com/watch?v=<id>", "why": "<what to watch for>" } ],
      "walkthrough": { "title": "<name>", "intro": "<markdown, optional>", "steps": [ { "title": "<name>", "body": "<markdown>" } ] },
      "hints": [ { "todo": "<which TODO>", "levels": ["<nudge>", "<approach>", "<nearly the code>"] } ],
      "demo": "<id of assets/demos/<id>.js>"
    }
  }
}
```

- `trap` is OPTIONAL — include only where the module is about a failure mode you want him to experience deliberately.
- `drill` is the **agent review drill** — one per phase, on the module where it fits best. `brief` sets the scene ("an agent wrote this and says it's production-ready"), `code` is a realistic agent-written diff, design summary or PR description with 4–7 planted problems, and `answer` lists each problem, why it matters, and the fix. The answer stays hidden behind a "Reveal the bugs" button. Plant the mistakes agents actually make (see below), not contrived ones.
- `code` links a module to its **lab repo** (`Aswin-Dot/rn-lab` for the mobile track, `Aswin-Dot/backend-lab` for this one). `lesson` must equal the module id; `project` is the folder inside the repo when there is one. The lab has two branches per lesson: `lesson/<id>-start` (brief in `lessons/<id>/LESSON.md`, `TODO`s, failing tests) and `lesson/<id>-done` (reference solution). The site shows a Lesson code card with the commands and links, reads CI status for the learner's `work/<id>` branch, and only enables "Mark complete" once those checks pass. Tasks for a code module start with "Start from `lesson/<id>-start` …" and include "Open a PR from `work/<id>` … and get the CI checks green."
- `videos` is the **Watch first** card: at most two per module. Only add a video you found by searching and confirmed exists (YouTube's oEmbed endpoint returns its real title and channel; use those for `title` and `by`). `why` says what to watch for in one or two sentences. Give a timestamp only if it comes from the video's own chapter list. `scripts/check-videos.mjs` runs weekly and fails if a video disappears.
- `walkthrough` is the **Follow along** worked example, shown one step at a time. Use a *different* small example from the lab's so it teaches the idea without giving away the exercise. 3–5 steps; each step is one move with its reason, and code where it helps. Skip it on checkpoints.
- `hints` are for lab modules only (the validator requires `code`). One entry per TODO, up to three levels that reveal progressively more: a nudge, the approach, then nearly the code. Never the full solution; that lives on the `-done` branch.
- `demo` names an interactive diagram in `assets/demos/`. Each demo is a module exporting `mount(el)`. Current ones: `threads`, `middleware`, `outbox`, `index`.
- **Glossary**: each track has `data/glossary-<track>.json` (`{ "terms": [ { "term", "aliases"?, "def" } ] }`), set as `glossary` in `data/tracks.json`. The first use of a term in a lesson gets a dotted underline with the definition on hover or tap, and `#/glossary` lists them all. Definitions are one or two plain sentences. Avoid everyday words as terms or aliases (use "Docker image", not "image"), because matching is by word.
- **Build modules** (`"type": "build"`) end their `tasks` with the agent-first pass: build it with a coding agent, predict before running, explain every line out loud, break it on purpose once, rewrite the most critical piece by hand.
- `quiz`: 3–5 questions, 4 options each, `answer` is the 0-based index, distractors must be plausible, `explain` teaches in 1–3 sentences.
- `tasks`: 3–7 concrete do-this items ("Write X", "Run Y and observe Z"), never vague ("understand X").
- `resources`: 2–5 REAL urls only — official docs (nodejs.org, expressjs.com, zod.dev, postgresql.org, supabase.com/docs, developer.mozilla.org, docs.nestjs.com, docs.bullmq.io, redis.io, docs.docker.com, docs.github.com, docs.aws.amazon.com, stripe.com/docs) or roadmap.sh tracks. **Never invent a URL.** Prefer stable top-level doc pages over deep anchors.

## Content style — this is the product, take it seriously

Every module's `content` follows this narrative arc, using these `##` headings exactly:

1. `## The problem` — open with a REAL story or scenario, 1–2 paragraphs. Prefer pain he'd recognize as a mobile dev (a screen that double-charges, a feed showing duplicate items, an upload that hangs at 99%, a 3am page) or an ops horror story. Name the symptom a user or developer actually sees.
2. `## The idea` — plain-English explanation with ONE strong analogy from his world (mobile dev, apps, everyday life). Never use jargon before defining it.
3. `## In practice` — concrete code. Short focused snippets with commentary between them, never one giant blob. TypeScript unless the topic is SQL/shell/config.
4. `## In your world` — 1–2 paragraphs connecting to his five practice projects and/or his work backend's patterns. This is where transfer actually happens; don't skip or pad it.
5. `## Why it's this way` — 1–2 paragraphs on the history and constraints that produced this design: what problem it solved, what it replaced, what it costs. This is the knowledge that lets him judge an agent's output instead of accepting it.
6. `## What the agent gets wrong` — 3–5 bullets on the mistakes coding agents typically make on this topic (outdated APIs, missing cleanup, races, security shortcuts, generic patterns that ignore this codebase's rules, tests that test the mock), each with how to spot it in review. Checkpoint and leadership modules can instead turn this into an exercise: ask an agent the checkpoint questions and grade its answers.
7. `## Watch out` — 2–4 bullet gotchas and misconceptions.

**Why sections 5 and 6 exist:** most code is now written with AI agents. The path's job is to build the mental models, history and review instincts that let him direct agents and catch what they get wrong — not to drill syntax an agent can produce. The validator requires both headings in every module.

Checkpoint modules (`"type": "checkpoint"` in the outline) additionally have `## Checkpoint` (before `## Watch out` or at the end) — 4–6 oral-exam-style questions he must answer cold, out loud, with no notes. These are NOT the quiz; they have no options and no answers listed. Model them on "what breaks if I delete this line?"

**Length:** 600–1000 words for core modules; 300–500 for side quests (they point into existing project guides rather than re-teaching).

**Voice:** direct, second person, warm but not fluffy. WHY before HOW. No filler openings ("In this module we will..."), no cheerleading, no em-dash-heavy AI cadence. Assume a smart peer who is new to this specific thing, not a beginner who is new to thinking.

## Markdown subset — the renderer supports ONLY this

`#`–`###` headings, paragraphs, `**bold**`, `*italic*`, `` `inline code` ``, fenced code blocks with a language tag (```ts, ```sql, ```bash, ```json), `-` lists, `1.` lists, `[text](url)`, `> blockquote`, `---` horizontal rule, and simple `|` tables with a `|---|` separator row.

NO html, NO images, NO nested lists, NO footnotes, NO task-list checkboxes.

## Hard rules

- **The JSON must parse and validate.** Run `node scripts/validate-content.mjs data/phases/<your-file>.json` and fix everything it reports before you finish.
- **Public-repo safety.** This repo will be public on GitHub. Never include company-internal URLs, secrets, environment values, or the specifics of any unfixed security issue in the work codebase. When referencing it, describe patterns generically ("a route that reaches for the privileged pool directly — your mentor will point you at a real instance"). Never name a vulnerable endpoint or file that contains a live vulnerability. Short idiomatic patterns (a `c.get("db")` call, a `createRoute` shape) are fine; proprietary code verbatim is not.
- **Re-teach, don't copy.** Source material named in your task is raw material. Extract and rewrite it in the style above. Never paste paragraphs wholesale.
- **roadmap.sh coverage.** Use the relevant roadmap.sh tracks (backend, devops, system-design, api-design, postgresql-dba, aws, backend-performance-best-practices, api-security-best-practices) as a mental checklist from your own knowledge of them — cover what he needs, skip what he doesn't, and link the track in resources where natural.
- **Reply with one line only:** file path, module count, validation status. Never paste the JSON into your reply.
