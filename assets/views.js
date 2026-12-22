/** View rendering. Each view returns an HTML string; handlers bind after mount. */

import { renderMarkdown, escapeHtml, splitSections } from "./md.js";

const TICK = '<svg viewBox="0 0 12 12"><path d="M2 6.4 4.6 9 10 3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/* A real cog: toothed ring + hub. The previous 8-spoke version read as a sun. */
const COG = `<svg viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round">
  <path d="M10.6 2.8a1 1 0 0 1 1-.8h.8a1 1 0 0 1 1 .8l.25 1.5a7.6 7.6 0 0 1 1.72.72l1.24-.88a1 1 0 0 1 1.28.1l.57.57a1 1 0 0 1 .1 1.28l-.88 1.24c.3.53.54 1.11.71 1.72l1.5.25a1 1 0 0 1 .81 1v.8a1 1 0 0 1-.8 1l-1.5.25a7.6 7.6 0 0 1-.72 1.72l.88 1.24a1 1 0 0 1-.1 1.28l-.57.57a1 1 0 0 1-1.28.1l-1.24-.88c-.53.3-1.11.54-1.72.71l-.25 1.5a1 1 0 0 1-1 .81h-.8a1 1 0 0 1-1-.8l-.25-1.5a7.6 7.6 0 0 1-1.72-.72l-1.24.88a1 1 0 0 1-1.28-.1l-.57-.57a1 1 0 0 1-.1-1.28l.88-1.24a7.6 7.6 0 0 1-.71-1.72l-1.5-.25a1 1 0 0 1-.81-1v-.8a1 1 0 0 1 .8-1l1.5-.25a7.6 7.6 0 0 1 .72-1.72l-.88-1.24a1 1 0 0 1 .1-1.28l.57-.57a1 1 0 0 1 1.28-.1l1.24.88a7.6 7.6 0 0 1 1.72-.71z"/>
  <circle cx="12" cy="12" r="2.9"/>
</svg>`;

const ARROW_LEFT = '<svg viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>';

const KIND = { lesson: "read", build: "build", checkpoint: "checkpoint" };

function fmtMins(m) {
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest ? `${h}h ${rest}m` : `${h} hr`;
}

const fmtDate = (d) =>
  d ? d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—";

/** "3 hours ago" / "yesterday" — friendlier than a raw timestamp. */
function relativeTime(date) {
  const mins = Math.round((Date.now() - date.getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs > 1 ? "s" : ""} ago`;
  const days = Math.round(hrs / 24);
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  return `on ${fmtDate(date)}`;
}

/* ── masthead ─────────────────────────────────────────── */

/** "" for the default track, "t/<id>/" for any other — prefixes every in-app link. */
const base = (store) => (store.track.basePath ? `${store.track.basePath}/` : "");

export function masthead(store, onSettings = false) {
  const done = store.doneCount();
  const pct = Math.round((done / store.total) * 100);
  const streak = store.streak();
  const day = store.currentDay();
  const allDone = done === store.total;
  const b = base(store);

  const switcher = (store.allTracks || []).length > 1
    ? `<div class="trackswitch">
        ${store.allTracks.map((t) => {
          const href = t.basePath ? `#/${t.basePath}` : "#/";
          const on = t.id === store.track.id;
          return `<a class="trackswitch__pill ${on ? "trackswitch__pill--on" : ""}" href="${href}" title="${escapeHtml(t.title)}">${escapeHtml(t.mark)}</a>`;
        }).join("")}
      </div>`
    : "";

  return `
    <header class="masthead">
      <div class="wrap masthead__inner">
        <a class="brand" href="#/${b}">
          <span class="brand__mark">${escapeHtml(store.track.mark)}</span>
          <span class="brand__name">${escapeHtml(store.track.title)}</span>
        </a>
        <div class="gauges">
          <div class="gauge ${allDone ? "" : "gauge--hot"}">
            <div class="gauge__val">${allDone ? store.total : day}<em>/${store.total}</em></div>
            <div class="gauge__lbl">${allDone ? "complete" : "day"}</div>
          </div>
          <div class="gauge">
            <div class="gauge__val">${pct}<em>%</em></div>
            <div class="gauge__lbl">done</div>
          </div>
          <div class="gauge">
            <div class="gauge__val">${streak}</div>
            <div class="gauge__lbl">streak</div>
          </div>
        </div>
        <nav class="masthead__nav">
          ${switcher}
          <a class="iconbtn ${onSettings ? "iconbtn--on" : ""}" href="${onSettings ? `#/${b}` : `#/${b}settings`}"
             title="${onSettings ? "Back to the trail" : "Settings"}" aria-label="${onSettings ? "Back to the trail" : "Settings"}">
            ${onSettings ? ARROW_LEFT : COG}
          </a>
        </nav>
      </div>
      <div class="meter"><div class="meter__fill" style="width:${pct}%"></div></div>
    </header>`;
}

/* ── roadmap ──────────────────────────────────────────── */

export function roadmapView(store) {
  const next = store.nextModule();
  const done = store.doneCount();
  const pace = store.pace();
  const eta = store.etaDate();
  const b = base(store);

  let paceLine = "";
  if (pace !== null && done > 0 && done < store.total) {
    if (pace >= 1) paceLine = `${pace} day${pace > 1 ? "s" : ""} ahead of pace`;
    else if (pace <= -1) paceLine = `${Math.abs(pace)} day${pace < -1 ? "s" : ""} behind pace`;
    else paceLine = "on pace";
  }

  const waiting = store.daysUntilStart();
  const startLabel = store.plannedStart()
    ? new Date(`${store.plannedStart()}T00:00:00`).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })
    : null;

  const kicker = waiting
    ? `Day 1 begins ${escapeHtml(startLabel)} · ${waiting} day${waiting > 1 ? "s" : ""} to go`
    : `Today · Day ${next?.day} of ${store.total}`;

  const dispatch = next
    ? `
    <div class="dispatch rise-in" style="--i:2">
      <div class="dispatch__body">
        <div class="dispatch__kicker">${kicker}</div>
        <h2 class="dispatch__title">${escapeHtml(next.title)}</h2>
        <p class="dispatch__sum">${escapeHtml(next.summary)}</p>
      </div>
      <a class="btn btn--go" href="#/${b}module/${next.id}">${waiting ? "Read ahead" : "Start"} · ${fmtMins(next.estMinutes)}</a>
    </div>`
    : `
    <div class="dispatch rise-in" style="--i:2">
      <div class="dispatch__body">
        <div class="dispatch__kicker">Expedition complete</div>
        <h2 class="dispatch__title">All ${store.total} modules done</h2>
        <p class="dispatch__sum">Every core module is behind you. The side quests are where the depth lives now.</p>
      </div>
      <a class="btn" href="#/${b}module/${store.core[store.core.length - 1].id}">Revisit the last day</a>
    </div>`;

  const stats = [
    `${done}/${store.total} modules`,
    waiting ? `starts ${fmtDate(new Date(`${store.plannedStart()}T00:00:00`))}` : paceLine,
    done < store.total ? `${Math.round(store.minutesRemaining() / 60)} hrs left` : "",
    eta ? `finish ~${fmtDate(eta)}` : "",
  ].filter(Boolean);

  const t = store.track;

  return `
    ${masthead(store)}
    <main class="wrap">
      <section class="brief">
        <div class="brief__eyebrow rise-in" style="--i:0">${escapeHtml(t.eyebrow || `${store.total} days`)} · ${store.outline.phases.length} phases · one module a day</div>
        <h1 class="rise-in" style="--i:1">${escapeHtml(t.heroPrefix || "")}<br>to <em>${escapeHtml(t.heroEm || t.title)}</em></h1>
        <p class="brief__lede rise-in" style="--i:1">${escapeHtml(store.outline.meta.description)}</p>
        ${dispatch}
        <p class="brief__stats rise-in" style="--i:3">${stats.map(escapeHtml).join(" &nbsp;·&nbsp; ")}</p>
      </section>
      <section class="trail">
        ${store.outline.phases.map((p, i) => camp(store, p, i)).join("")}
      </section>
    </main>`;
}

function camp(store, phase, index) {
  const quests = store.questsFor(phase.id);
  const coreDone = phase.modules.filter((m) => store.isDone(m.id)).length;
  const complete = coreDone === phase.modules.length;

  return `
    <section class="camp rise-in" style="--phase:${phase.color};--i:${4 + index}">
      <div class="camp__head">
        <div class="camp__num">${phase.num}</div>
        <div class="camp__meta">
          <h2 class="camp__title">${escapeHtml(phase.title)}</h2>
          <p class="camp__tag">${escapeHtml(phase.tagline)}</p>
        </div>
        <div class="camp__days">${complete ? "cleared" : escapeHtml(phase.days)}</div>
      </div>
      <ul class="legs">
        ${phase.modules.map((m) => leg(store, m, phase)).join("")}
        ${quests.length
          ? `<li class="quests__label">Side quests · optional</li>` + quests.map((q) => leg(store, q, phase, true)).join("")
          : ""}
      </ul>
    </section>`;
}

function leg(store, mod, phase, quest = false) {
  const done = store.isDone(mod.id);
  const unlocked = store.isUnlocked(mod.id);
  const isNext = !quest && store.nextModule()?.id === mod.id;

  const cls = ["leg"];
  if (quest) cls.push("leg--quest");
  if (done) cls.push("leg--done");
  else if (isNext) cls.push("leg--now");
  else if (unlocked) cls.push("leg--open");
  else cls.push("leg--locked");

  const dayLabel = quest ? "side quest" : `Day ${mod.day}`;
  const tags = [
    `<span class="chip chip--kind">${KIND[mod.type] || mod.type}</span>`,
    `<span class="chip chip--time">${fmtMins(mod.estMinutes)}</span>`,
    done ? `<span class="chip chip--done">done</span>` : "",
    mod.project ? `<span class="chip">${escapeHtml(mod.project)}</span>` : "",
  ].filter(Boolean).join("");

  const inner = `
    <span class="leg__pin">${done ? TICK : ""}</span>
    <span class="leg__row1">
      <span class="leg__day">${dayLabel}</span>
      <span class="leg__name">${escapeHtml(mod.title)}</span>
    </span>
    <p class="leg__sum">${escapeHtml(mod.summary)}</p>
    <span class="leg__tags">${tags}</span>`;

  if (!unlocked) {
    return `<li class="${cls.join(" ")}" style="--phase:${phase.color}">
      <div class="leg__card" title="Finish the earlier days to open this">${inner}</div>
    </li>`;
  }
  return `<li class="${cls.join(" ")}" style="--phase:${phase.color}">
    <a class="leg__card" href="#/${base(store)}module/${mod.id}">${inner}</a>
  </li>`;
}

/* ── module reader ────────────────────────────────────── */

export function moduleView(store, mod, content) {
  const phase = mod.phase;
  const state = store.state(mod.id) || {};
  const idx = store.core.findIndex((m) => m.id === mod.id);
  const prev = idx > 0 ? store.core[idx - 1] : null;
  const nextMod = idx >= 0 && idx < store.core.length - 1 ? store.core[idx + 1] : null;
  const b = base(store);

  if (!content) {
    return `${masthead(store)}
      <main class="wrap reader" style="--phase:${phase.color}">
        <div class="reader__top"><a class="backlink" href="#/${b}">← the trail</a></div>
        <div class="reader__head">
          <div class="reader__phase">${escapeHtml(phase.title)}</div>
          <h1 class="reader__title">${escapeHtml(mod.title)}</h1>
          <p class="reader__sum">${escapeHtml(mod.summary)}</p>
        </div>
        <div class="notice notice--warn">
          <strong>This module's content hasn't been written yet.</strong>
          Its lesson lives in <code>${store.track.phasesDir}/content-${phase.id}.json</code> under the key <code>${mod.id}</code>.
        </div>
      </main>`;
  }

  const sections = splitSections(content.content);
  const bodyHtml = sections
    .map((s) => (s.title ? `<h2>${escapeHtml(s.title)}</h2>\n${renderMarkdown(s.body)}` : renderMarkdown(s.body)))
    .join("\n");

  const tasks = content.tasks || [];
  const checks = state.tasks || [];
  const quiz = content.quiz || [];
  const resources = content.resources || [];
  const done = store.isDone(mod.id);

  const tasksHtml = tasks.length
    ? `
    <section class="block">
      <div class="block__head"><span class="block__n">DO</span><h2 class="block__t">Work the module</h2></div>
      <p class="block__hint">Hands on keyboard. These are the reps — reading alone doesn't stick.</p>
      <ul class="tasks">
        ${tasks.map((t, i) => `
          <li>
            <label class="task">
              <input type="checkbox" data-task="${i}" ${checks[i] ? "checked" : ""}>
              <span class="task__box">${TICK}</span>
              <span class="task__label">${renderInlineOnly(t)}</span>
            </label>
          </li>`).join("")}
      </ul>
    </section>`
    : "";

  const quizHtml = quiz.length
    ? `
    <section class="block">
      <div class="block__head"><span class="block__n">CHECK</span><h2 class="block__t">Prove it stuck</h2></div>
      <p class="block__hint">Answer before you scroll back. Getting one wrong is more useful than guessing right.</p>
      <div class="quiz" id="quiz">
        ${quiz.map((q, qi) => {
          const picked = (state.quizAnswers || [])[qi];
          const settled = Number.isInteger(picked);
          return `
          <div class="q" data-q="${qi}">
            <p class="q__stem"><span>Q${qi + 1}</span>${renderInlineOnly(q.q)}</p>
            <div class="q__opts">
              ${q.options.map((o, oi) => {
                let cls = "opt";
                if (settled) {
                  if (oi === q.answer) cls += " opt--right";
                  else if (oi === picked) cls += " opt--wrong";
                }
                return `<button class="${cls}" data-q="${qi}" data-o="${oi}" ${settled ? "disabled" : ""}>
                  <span class="opt__k">${String.fromCharCode(65 + oi)}</span>
                  <span>${renderInlineOnly(o)}</span>
                </button>`;
              }).join("")}
            </div>
            <p class="q__why" ${settled ? "" : "hidden"}>${settled
              ? `<b>${picked === q.answer ? "Correct." : "Not quite."}</b> ${renderInlineOnly(q.explain)}`
              : ""}</p>
          </div>`;
        }).join("")}
      </div>
    </section>`
    : "";

  const trapHtml = content.trap
    ? `
    <div class="trap">
      <div class="trap__kicker">Deliberate trap</div>
      <h3 class="trap__title">${escapeHtml(content.trap.title)}</h3>
      <div class="prose">${renderMarkdown(content.trap.content)}</div>
    </div>`
    : "";

  // Agent review drill: an agent-written change with planted bugs. The answer
  // stays hidden until the reader has tried, so it's a button, not a trap callout.
  const drill = content.drill;
  const drillHtml = drill
    ? `
    <section class="drill">
      <div class="drill__kicker">Agent review drill</div>
      <h3 class="drill__title">${escapeHtml(drill.title)}</h3>
      <div class="prose">${renderMarkdown(drill.brief)}</div>
      <div class="prose drill__code">${renderMarkdown(drill.code)}</div>
      <button class="btn btn--ghost drill__btn" id="drill-reveal" aria-expanded="false" aria-controls="drill-answer">Reveal the bugs</button>
      <div class="prose drill__answer" id="drill-answer" hidden>${renderMarkdown(drill.answer)}</div>
    </section>`
    : "";

  const resourcesHtml = resources.length
    ? `
    <section class="block">
      <div class="block__head"><span class="block__n">REF</span><h2 class="block__t">Go deeper</h2></div>
      <ul class="links">
        ${resources.map((r) => {
          let host = "";
          try { host = new URL(r.url).hostname.replace(/^www\./, ""); } catch { host = ""; }
          return `<li><a href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer">
            <span>${escapeHtml(r.label)}</span><small>${escapeHtml(host)}</small></a></li>`;
        }).join("")}
      </ul>
    </section>`
    : "";

  // Learning aids: a video to watch first, a worked example to follow, an interactive
  // diagram, and graded hints for the lab's TODOs. All optional per module.
  const videos = content.videos || [];
  const videosHtml = videos.length
    ? `
    <section class="aid aid--watch" aria-label="Watch first">
      <div class="aid__kicker">Watch first</div>
      <ul class="watch">
        ${videos.map((v) => `
          <li>
            <a href="${escapeHtml(v.url)}" target="_blank" rel="noopener noreferrer">
              <span class="watch__play" aria-hidden="true">▶</span>
              <span class="watch__body"><b>${escapeHtml(v.title)}</b><small>${escapeHtml(v.by || "")}</small></span>
            </a>
            ${v.why ? `<p class="watch__why">${renderInlineOnly(v.why)}</p>` : ""}
          </li>`).join("")}
      </ul>
    </section>`
    : "";

  const demoHtml = content.demo
    ? `
    <section class="aid aid--demo" aria-label="Interactive diagram">
      <div class="aid__kicker">See it move</div>
      <div class="demo" id="demo" data-demo="${escapeHtml(content.demo)}"><p class="demo__loading">Loading the diagram…</p></div>
    </section>`
    : "";

  const walk = content.walkthrough;
  const walkHtml = walk && walk.steps?.length
    ? `
    <section class="block walk" id="walk">
      <div class="block__head"><span class="block__n">FOLLOW</span><h2 class="block__t">${escapeHtml(walk.title || "A worked example")}</h2></div>
      <p class="block__hint">A small solved example, one step at a time. Type it out, don't just read it. Then do the tasks below on your own.</p>
      ${walk.intro ? `<div class="prose">${renderMarkdown(walk.intro)}</div>` : ""}
      <ol class="walk__steps">
        ${walk.steps.map((st, i) => `
          <li class="walk__step" data-step="${i}" ${i === 0 ? "" : "hidden"}>
            <h3 class="walk__title"><span>Step ${i + 1} of ${walk.steps.length}</span>${escapeHtml(st.title)}</h3>
            <div class="prose">${renderMarkdown(st.body)}</div>
          </li>`).join("")}
      </ol>
      ${walk.steps.length > 1 ? `<div class="walk__nav">
        <button class="btn" id="walk-next">Next step</button>
        <button class="btn btn--ghost" id="walk-all">Show all steps</button>
      </div>` : ""}
    </section>`
    : "";

  const hints = content.hints || [];
  const HINT_LABELS = ["Hint 1 · a nudge", "Hint 2 · the approach", "Hint 3 · nearly the code"];
  const hintsHtml = hints.length
    ? `
    <section class="block hints">
      <div class="block__head"><span class="block__n">STUCK?</span><h2 class="block__t">Hints, before the solution</h2></div>
      <p class="block__hint">Open one level at a time, and try again after each. The solution branch is the last resort.</p>
      ${hints.map((h) => `
        <div class="hint">
          <div class="hint__todo">${renderInlineOnly(h.todo)}</div>
          ${h.levels.map((lvl, i) => `
            <details class="hint__level">
              <summary>${HINT_LABELS[i] || `Hint ${i + 1}`}</summary>
              <div class="prose">${renderMarkdown(lvl)}</div>
            </details>`).join("")}
        </div>`).join("")}
    </section>`
    : "";

  const answered = (state.quizAnswers || []).filter(Number.isInteger).length;
  const tasksLeft = tasks.length - checks.filter(Boolean).length;
  // A lesson with lab code is only ready once its CI checks pass on the learner's work branch.
  const code = content.code;
  const codeOk = !code || store.codeStatus?.get(mod.id) === "passing";
  const ready = tasksLeft <= 0 && answered >= quiz.length && codeOk;

  const stateLine = done
    ? `Completed <b>${new Date(state.completedAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</b>`
    : ready
      ? `Ready to mark <b>day ${mod.day}</b> complete`
      : finishHint(tasksLeft, answered, quiz.length, code, codeOk);

  return `
    ${masthead(store)}
    <main class="wrap reader" style="--phase:${phase.color}">
      <div class="reader__top">
        <a class="backlink" href="#/${b}">← the trail</a>
        <span class="reader__topright">
          ${store.track.glossary ? `<a class="backlink" href="#/${b}glossary">Glossary</a>` : ""}
          <span class="chip">${escapeHtml(phase.days)}</span>
        </span>
      </div>
      <div class="reader__head">
        <div class="reader__phase">Phase ${phase.num} · ${escapeHtml(phase.title)}</div>
        <h1 class="reader__title">${escapeHtml(mod.title)}</h1>
        <p class="reader__sum">${escapeHtml(mod.summary)}</p>
        <div class="reader__facts">
          <span class="chip chip--kind">${KIND[mod.type] || mod.type}</span>
          <span class="chip">${mod.optional ? "side quest" : `day ${mod.day}`}</span>
          <span class="chip">${fmtMins(mod.estMinutes)}</span>
          ${mod.project ? `<span class="chip">${escapeHtml(mod.project)}</span>` : ""}
        </div>
      </div>

      ${videosHtml}
      ${code ? codeCard(code) : ""}
      <article class="prose" id="lesson">${bodyHtml}</article>
      ${demoHtml}
      ${walkHtml}
      ${trapHtml}
      ${drillHtml}
      ${tasksHtml}
      ${hintsHtml}
      <section class="block warmup" id="warmup" hidden></section>
      ${quizHtml}
      ${resourcesHtml}

      <div class="finish ${done ? "finish--done" : ""}">
        <div class="finish__state" id="finish-state">${stateLine}</div>
        <div class="finish__row">
          ${done
            ? `<button class="btn btn--ghost" id="undo">Reopen this module</button>`
            : `<button class="btn btn--go" id="finish" ${ready ? "" : "disabled"}>Mark day ${mod.day} complete</button>
               ${ready ? "" : `<button class="btn btn--ghost" id="force">Complete anyway</button>`}`}
          ${nextMod && done ? `<a class="btn" href="#/${b}module/${nextMod.id}">Next · ${escapeHtml(nextMod.title)}</a>` : ""}
        </div>
      </div>

      <nav class="pager">
        ${prev ? `<a href="#/${b}module/${prev.id}"><small>← Day ${prev.day}</small><span>${escapeHtml(prev.title)}</span></a>` : "<span></span>"}
        ${nextMod ? `<a href="#/${b}module/${nextMod.id}" style="text-align:right"><small>Day ${nextMod.day} →</small><span>${escapeHtml(nextMod.title)}</span></a>` : "<span></span>"}
      </nav>
    </main>`;
}

/** Two questions from earlier days, shown before the module's own quiz. Not saved, not graded. */
export function warmupView(items) {
  return `
    <div class="block__head"><span class="block__n">RECALL</span><h2 class="block__t">Warm-up from earlier days</h2></div>
    <p class="block__hint">Two questions from lessons you've already done. They don't count toward completion; they keep old material from fading.</p>
    <div class="quiz">
      ${items.map((it, i) => `
        <div class="q" data-w="${i}">
          <p class="q__stem"><span>Day ${it.mod.day}</span>${renderInlineOnly(it.q.q)}</p>
          <div class="q__opts">
            ${it.q.options.map((o, oi) => `<button class="opt wopt" data-w="${i}" data-o="${oi}">
              <span class="opt__k">${String.fromCharCode(65 + oi)}</span><span>${renderInlineOnly(o)}</span>
            </button>`).join("")}
          </div>
          <p class="q__why" hidden></p>
        </div>`).join("")}
    </div>`;
}

/** The track's glossary: every term with its plain-words definition. */
export function glossaryView(store, terms) {
  const b = base(store);
  const sorted = [...terms].sort((x, y) => x.term.localeCompare(y.term, undefined, { sensitivity: "base" }));
  return `
    ${masthead(store)}
    <main class="wrap reader">
      <div class="reader__top"><a class="backlink" href="#/${b}">← the trail</a></div>
      <div class="reader__head">
        <div class="reader__phase">${escapeHtml(store.track.title)}</div>
        <h1 class="reader__title">Glossary</h1>
        <p class="reader__sum">${sorted.length} terms in plain words. In lessons, the first use of each term is underlined: hover or tap it for the definition.</p>
      </div>
      <dl class="glossary">
        ${sorted.map((t) => `<div class="glossary__row"><dt>${escapeHtml(t.term)}</dt><dd>${renderInlineOnly(t.def)}</dd></div>`).join("")}
      </dl>
    </main>`;
}

/** What's still missing before a module can be marked complete. Shared with app.js. */
export function finishHint(tasksLeft, answered, quizTotal, code, codeOk) {
  const parts = [];
  if (tasksLeft > 0) parts.push(`<b>${tasksLeft}</b> task${tasksLeft === 1 ? "" : "s"} left`);
  if (answered < quizTotal) parts.push(`quiz ${answered}/${quizTotal}`);
  if (code && !codeOk) parts.push(`CI checks not passing on <code>work/${escapeHtml(code.lesson)}</code>`);
  return parts.join(" · ") || "Almost there";
}

/** Links into the lab repo for a lesson that has code, plus a live CI status line. */
export function codeLinks(code) {
  const gh = `https://github.com/${code.repo}`;
  const start = `lesson/${code.lesson}-start`;
  return {
    start: `${gh}/tree/${start}`,
    brief: `${gh}/blob/${start}/lessons/${code.lesson}/LESSON.md`,
    pr: `${gh}/compare/${start}...work/${code.lesson}?expand=1`,
    solution: `${gh}/compare/${start}...lesson/${code.lesson}-done`,
    checks: `${gh}/actions?query=branch%3Awork%2F${encodeURIComponent(code.lesson)}`,
  };
}

function codeCard(code) {
  const l = codeLinks(code);
  const repoName = code.repo.split("/")[1];
  const cmd = [
    `git clone https://github.com/${code.repo}  # once`,
    `cd ${repoName} && git fetch origin`,
    `git switch -c work/${code.lesson} origin/lesson/${code.lesson}-start`,
    code.project ? `cd ${code.project} && npm ci && npm test` : `npm ci && npm test`,
  ].join("\n");
  return `
    <section class="code" aria-label="Lesson code">
      <div class="code__kicker">Lesson code · ${escapeHtml(code.repo)}</div>
      <p class="code__lead">This lesson has a ready-to-run starting point, a brief, and tests that define done. Your code is done when CI is green on your pull request.</p>
      <pre class="code__cmd"><code>${escapeHtml(cmd)}</code></pre>
      <div class="code__links">
        <a class="btn" href="${escapeHtml(l.start)}" target="_blank" rel="noopener noreferrer">Start branch</a>
        <a class="btn" href="${escapeHtml(l.brief)}" target="_blank" rel="noopener noreferrer">Brief</a>
        <a class="btn" href="${escapeHtml(l.pr)}" target="_blank" rel="noopener noreferrer">Open your PR</a>
        <a class="btn btn--ghost" href="${escapeHtml(l.solution)}" target="_blank" rel="noopener noreferrer">Compare with solution</a>
      </div>
      <div class="code__status" id="code-status" data-state="checking">Checking CI for <code>work/${escapeHtml(code.lesson)}</code>…</div>
    </section>`;
}

/** Escape, then allow only inline code/bold/links — used for tasks and quiz text. */
function renderInlineOnly(text) {
  const html = renderMarkdown(String(text));
  return html.replace(/^<p>/, "").replace(/<\/p>$/, "");
}

/* ── settings ─────────────────────────────────────────── */

export function settingsView(store) {
  const s = store.settings;
  const b = base(store);
  const repoUrl = `https://github.com/${s.owner}/${s.repo}`;
  const pagesUrl = `https://${(s.owner || "your-name").toLowerCase()}.github.io/${s.repo || "backend-mastery"}/`;

  const lastSynced = store.progress.lastSynced;
  const syncedAgo = lastSynced ? relativeTime(new Date(lastSynced)) : null;
  const done = store.doneCount();
  const pace = store.pace();
  const waiting = store.daysUntilStart();
  const eta = store.etaDate();

  // Progress can be ahead of what's on GitHub if a sync failed while offline.
  const unsynced = lastSynced && store.progress.lastActivity
    ? new Date(store.progress.lastActivity) > new Date(lastSynced)
    : Boolean(store.progress.lastActivity) && !lastSynced;

  const statusNotice = !store.canSync
    ? `<div class="notice notice--warn">
         <strong>Sync is off — progress lives in this browser only.</strong>
         Add a token below so it survives a cleared cache and so the daily alert knows which day you're on.
       </div>`
    : `<div class="notice ${unsynced ? "notice--warn" : "notice--ok"}">
         <strong>${unsynced ? "Local changes not yet pushed." : "Sync is on."}</strong>
         ${syncedAgo ? `Last pushed to GitHub ${escapeHtml(syncedAgo)}.` : "Nothing pushed yet."}
         ${unsynced ? `Hit <strong>Sync now</strong> to catch GitHub up.` : ""}
       </div>`;

  const paceWord = waiting
    ? `starts in ${waiting} day${waiting > 1 ? "s" : ""}`
    : pace === null ? "not started"
    : pace >= 1 ? `${pace} day${pace > 1 ? "s" : ""} ahead`
    : pace <= -1 ? `${Math.abs(pace)} day${pace < -1 ? "s" : ""} behind`
    : "on pace";

  return `
    ${masthead(store, true)}
    <main class="wrap panel">
      <div class="reader__top"><a class="backlink" href="#/${b}">← the trail</a></div>
      <h1>Settings <small style="font-weight:400;opacity:0.6">— ${escapeHtml(store.track.title)}</small></h1>

      <dl class="statgrid">
        <div><dt>Progress</dt><dd>${done} <em>/ ${store.total}</em></dd></div>
        <div><dt>Pace</dt><dd class="${pace !== null && pace <= -2 ? "statgrid__warn" : ""}">${escapeHtml(paceWord)}</dd></div>
        <div><dt>Streak</dt><dd>${store.streak()} <em>d</em></dd></div>
        <div><dt>Projected finish</dt><dd>${eta ? escapeHtml(fmtDate(eta)) : "done"}</dd></div>
      </dl>

      ${statusNotice}

      <div class="field">
        <label for="token">GitHub token</label>
        <input type="password" id="token" value="" autocomplete="off" spellcheck="false"
               placeholder="${s.token ? "•••••••• saved — paste a new one to replace it" : "github_pat_..."}">
        <p class="field__note">
          A <strong>fine-grained</strong> token with <code>Contents: Read and write</code> on
          <code>${escapeHtml(s.owner || "owner")}/${escapeHtml(s.repo || "repo")}</code> and nothing else.
          Kept in this browser's localStorage, sent only to api.github.com, never committed.
          ${s.token ? "Leave this blank to keep the token you already saved." : ""}
          This token and the repo below are shared across every track on this site; each track syncs its own
          progress file — this one is <code>${escapeHtml(store.remoteFile)}</code>.
        </p>
        ${s.token ? `<p class="field__note"><button class="linkbtn" id="cleartoken">Remove the saved token</button> — turns sync off on this device.</p>` : ""}
      </div>

      <div class="field row2">
        <div>
          <label for="owner">Repo owner</label>
          <input type="text" id="owner" value="${escapeHtml(s.owner)}" spellcheck="false">
        </div>
        <div>
          <label for="repo">Repo name</label>
          <input type="text" id="repo" value="${escapeHtml(s.repo)}" spellcheck="false">
        </div>
      </div>

      <div class="field">
        <label for="startsOn">Day 1 date</label>
        <input type="date" id="startsOn" value="${escapeHtml(store.plannedStart() || "")}">
        <p class="field__note">
          Anchors your pace and the daily alert. ${store.daysUntilStart()
            ? `Day 1 is <strong>${store.daysUntilStart()} day${store.daysUntilStart() > 1 ? "s" : ""}</strong> away — the alert stays quiet until then.`
            : "Change it if you need to restart the clock."}
        </p>
      </div>

      <div class="field">
        <label class="switch">
          <input type="checkbox" id="unlockAll" ${s.unlockAll ? "checked" : ""}>
          <span class="switch__track"></span>
          <span>Unlock every module</span>
        </label>
        <p class="field__note">Off by default so the path stays sequential. Turn it on to jump ahead or revisit anything.</p>
      </div>

      <div class="field">
        <div class="finish__row">
          <button class="btn btn--go" id="save">Save</button>
          <button class="btn" id="syncnow" ${store.canSync ? "" : "disabled"}>Sync now</button>
          <button class="btn btn--ghost" id="pullnow" ${store.canSync ? "" : "disabled"}>Pull from GitHub</button>
        </div>
      </div>

      <hr class="sep">

      <div class="field">
        <div class="field__legend">Backup</div>
        <div class="finish__row">
          <button class="btn" id="export">Download ${escapeHtml(store.remoteFile)}</button>
          <button class="btn btn--ghost" id="importbtn">Restore from file</button>
          <input type="file" id="importfile" accept="application/json,.json" hidden>
        </div>
        <p class="field__note">Works with or without a token — the same file ${store.track.id === "backend" ? "the workflow reads" : "Sync pushes"}.</p>
      </div>

      <hr class="sep">

      ${store.track.id !== "backend" ? `
      <div class="field">
        <div class="field__legend">Daily alert</div>
        <p class="field__note" style="margin-top:0">
          Every morning at 07:00 IST the daily-plan workflow reads this track's
          <code>${escapeHtml(store.remoteFile)}</code> and comments on the repo's <strong>Daily Plan</strong> issue
          with the module that's due, labelled <em>${escapeHtml(store.track.title)}</em> and linked straight into it.
          It stays quiet until you set a <strong>Day 1 date</strong> above and <strong>Sync</strong> once, so the
          workflow can see it. The GitHub mobile app turns the comment into a push notification.
        </p>
      </div>
      <hr class="sep">` : `
      <div class="field">
        <div class="field__legend">Daily alert</div>
        <p class="field__note" style="margin-top:0">
          Every morning at <strong>07:00 IST</strong> a GitHub Action reads <code>progress.json</code>, works out
          which day is due, and comments on the pinned <strong>Daily Plan</strong> issue with an @mention — which
          arrives as a phone push if you have the GitHub mobile app installed.
          ${waiting ? `It stays quiet until Day 1 and posts one heads-up the day before.` : ""}
        </p>
        <ul class="links">
          <li><a href="${escapeHtml(repoUrl)}/issues?q=is%3Aissue+label%3Adaily-plan" target="_blank" rel="noopener noreferrer">
            <span>Daily Plan issue</span><small>today's module</small></a></li>
          <li><a href="${escapeHtml(repoUrl)}/actions/workflows/daily-plan.yml" target="_blank" rel="noopener noreferrer">
            <span>Run the alert now</span><small>actions → run workflow</small></a></li>
          <li><a href="${escapeHtml(repoUrl)}/commits/main/progress.json" target="_blank" rel="noopener noreferrer">
            <span>Your synced progress history</span><small>commits</small></a></li>
          <li><a href="${escapeHtml(repoUrl)}/settings/variables/actions" target="_blank" rel="noopener noreferrer">
            <span>Add an ntfy push</span><small>set NTFY_TOPIC</small></a></li>
        </ul>
      </div>
      <hr class="sep">`}

      <div class="field">
        <div class="field__legend">Danger</div>
        <button class="btn btn--ghost" id="reset">Reset all local progress</button>
        <p class="field__note">Clears this browser's progress. If sync is on, pull from GitHub afterwards to restore.</p>
      </div>
    </main>`;
}
