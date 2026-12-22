#!/usr/bin/env node
// Validates a phase content JSON file against the outline and content rules.
// Usage: node scripts/validate-content.mjs data/phases/content-p0.json [...more]
// With no file args, validates every content-*.json in the outline's phase
// directory and checks that all outline modules are covered across the set.
//
// Defaults to the Backend Mastery track. For another track pass:
//   node scripts/validate-content.mjs --outline data/outline-mobile.json --dir data/phases-mobile

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HTML_RE = /<[a-z]+[\s>]/i; // any <letter… — also catches JSX and TS generics, so write samples without them

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const rawArgs = process.argv.slice(2);
let outlinePath = "data/outline.json";
let dirPath = "data/phases";
const args = [];
for (let i = 0; i < rawArgs.length; i++) {
  if (rawArgs[i] === "--outline") outlinePath = rawArgs[++i];
  else if (rawArgs[i] === "--dir") dirPath = rawArgs[++i];
  else args.push(rawArgs[i]);
}

const outline = JSON.parse(readFileSync(join(root, outlinePath), "utf8"));

const allIds = new Map();
for (const ph of outline.phases) for (const m of ph.modules) allIds.set(m.id, ph.id);
for (const sq of outline.sideQuests) allIds.set(sq.id, sq.phase);

const errors = [];
const covered = new Set();

function validateFile(path) {
  let data;
  try {
    data = JSON.parse(readFileSync(path, "utf8"));
  } catch (e) {
    errors.push(`${path}: JSON PARSE FAILED — ${e.message}`);
    return;
  }
  if (!data.modules || typeof data.modules !== "object") {
    errors.push(`${path}: missing "modules" object`);
    return;
  }
  for (const [id, mod] of Object.entries(data.modules)) {
    const where = `${path} → ${id}`;
    if (!allIds.has(id)) errors.push(`${where}: id not present in outline.json`);
    covered.add(id);
    if (typeof mod.content !== "string" || mod.content.length < 400)
      errors.push(`${where}: content missing or too short (<400 chars)`);
    if (HTML_RE.test(mod.content || ""))
      errors.push(`${where}: content appears to contain raw HTML`);
    if (!Array.isArray(mod.tasks) || mod.tasks.length < 2)
      errors.push(`${where}: needs >=2 tasks`);
    if (!Array.isArray(mod.quiz) || mod.quiz.length < 2)
      errors.push(`${where}: needs >=2 quiz questions`);
    for (const [i, q] of (mod.quiz || []).entries()) {
      if (!q.q || !Array.isArray(q.options) || q.options.length < 2)
        errors.push(`${where}: quiz[${i}] malformed`);
      else if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= q.options.length)
        errors.push(`${where}: quiz[${i}].answer out of range`);
      if (!q.explain) errors.push(`${where}: quiz[${i}] missing explain`);
    }
    if (!Array.isArray(mod.resources) || mod.resources.length < 1)
      errors.push(`${where}: needs >=1 resource`);
    for (const [i, r] of (mod.resources || []).entries()) {
      if (!r.label || !/^https:\/\//.test(r.url || ""))
        errors.push(`${where}: resources[${i}] needs label + https url`);
    }
    if (mod.trap && (!mod.trap.title || !mod.trap.content))
      errors.push(`${where}: trap needs title + content`);
    if (mod.drill) {
      for (const k of ["title", "brief", "code", "answer"])
        if (typeof mod.drill[k] !== "string" || !mod.drill[k].trim())
          errors.push(`${where}: drill needs a non-empty "${k}"`);
      for (const k of ["brief", "code", "answer"])
        if (HTML_RE.test(mod.drill[k] || "")) errors.push(`${where}: drill.${k} appears to contain raw HTML`);
    }
    if (mod.code) {
      const { repo, lesson, project } = mod.code;
      if (!/^[\w.-]+\/[\w.-]+$/.test(repo || "")) errors.push(`${where}: code.repo must be "owner/name"`);
      if (lesson !== id) errors.push(`${where}: code.lesson must equal the module id (${id})`);
      if (project !== undefined && !/^[\w.-]+$/.test(project)) errors.push(`${where}: code.project must be a folder name`);
    }
    // Learning aids (all optional): videos, a worked example, graded hints, an interactive diagram.
    const str = (v) => typeof v === "string" && v.trim().length > 0;
    const noHtml = (v, label) => { if (HTML_RE.test(v || "")) errors.push(`${where}: ${label} appears to contain raw HTML`); };
    if (mod.videos) {
      if (!Array.isArray(mod.videos) || !mod.videos.length) errors.push(`${where}: videos must be a non-empty array`);
      else mod.videos.forEach((v, i) => {
        if (!str(v.title) || !str(v.by)) errors.push(`${where}: videos[${i}] needs title and by`);
        if (!/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/.test(v.url || "")) errors.push(`${where}: videos[${i}].url must be https://www.youtube.com/watch?v=<id>`);
        noHtml(v.why, `videos[${i}].why`);
      });
    }
    if (mod.walkthrough) {
      const w = mod.walkthrough;
      if (!str(w.title) || !Array.isArray(w.steps) || w.steps.length < 2) errors.push(`${where}: walkthrough needs a title and at least 2 steps`);
      else w.steps.forEach((st, i) => {
        if (!str(st.title) || !str(st.body)) errors.push(`${where}: walkthrough.steps[${i}] needs title and body`);
        noHtml(st.body, `walkthrough.steps[${i}].body`);
      });
      noHtml(w.intro, "walkthrough.intro");
    }
    if (mod.hints) {
      if (!Array.isArray(mod.hints) || !mod.hints.length) errors.push(`${where}: hints must be a non-empty array`);
      else mod.hints.forEach((hn, i) => {
        if (!str(hn.todo) || !Array.isArray(hn.levels) || hn.levels.length < 1 || hn.levels.length > 3 || !hn.levels.every(str))
          errors.push(`${where}: hints[${i}] needs a todo and 1–3 levels`);
        else hn.levels.forEach((lvl, k) => noHtml(lvl, `hints[${i}].levels[${k}]`));
      });
      if (!mod.code) errors.push(`${where}: hints are for lab lessons, but this module has no code field`);
    }
    if (mod.demo !== undefined && !existsSync(join(root, "assets/demos", `${mod.demo}.js`)))
      errors.push(`${where}: demo "${mod.demo}" has no assets/demos/${mod.demo}.js`);

    // Every module teaches the "why" and how to review an agent's version of it.
    if (typeof mod.content === "string") {
      for (const h of ["## Why it's this way", "## What the agent gets wrong"])
        if (!mod.content.includes(h)) errors.push(`${where}: content missing "${h}" section`);
    }
  }
}

const files = args.length
  ? args
  : readdirSync(join(root, dirPath))
      .filter((f) => f.startsWith("content-") && f.endsWith(".json"))
      .map((f) => join(root, dirPath, f));

for (const f of files) validateFile(f);

if (!args.length) {
  for (const id of allIds.keys())
    if (!covered.has(id)) errors.push(`COVERAGE: ${id} has no content in any file`);
}

// Glossaries: every track's glossary file must parse, with a term and a plain-text definition per entry.
if (!args.length) {
  const { tracks } = JSON.parse(readFileSync(join(root, "data/tracks.json"), "utf8"));
  for (const t of tracks.filter((t) => t.glossary)) {
    try {
      const seen = new Set();
      for (const g of JSON.parse(readFileSync(join(root, t.glossary), "utf8")).terms || []) {
        const where = `${t.glossary} "${g.term}"`;
        if (!g.term || !g.def) errors.push(`${where}: needs term and def`);
        if (HTML_RE.test(g.def || "")) errors.push(`${where}: def appears to contain raw HTML`);
        if (seen.has(String(g.term).toLowerCase())) errors.push(`${where}: duplicate term`);
        seen.add(String(g.term).toLowerCase());
      }
    } catch (e) {
      errors.push(`${t.glossary}: ${e.message}`);
    }
  }
}

if (errors.length) {
  console.error(`✗ ${errors.length} problem(s):\n` + errors.map((e) => `  - ${e}`).join("\n"));
  process.exit(1);
}
console.log(`✓ ${files.length} file(s) valid, ${covered.size} module(s) checked`);
