import { h, button, checkbox } from "./_dom.js";

const STEPS = ["helmet + cors", "express.json", "requestLog", "requireAuth", "route handler", "notFound", "errorHandler"];
const DETAIL = {
  "helmet + cors": "security headers, CORS",
  "express.json": "parses the body",
  requestLog: "times the request",
  requireAuth: "checks the token",
  "route handler": "GET /api/me",
  notFound: "nothing matched",
  errorHandler: "last stop for errors",
};

const SCENARIOS = {
  "Valid token": { stopAt: "route handler", end: "ok", out: "200 with the user. Every step called next() until the handler sent the response." },
  "No token": { stopAt: "requireAuth", end: "bad", out: "401 missing_bearer_token. requireAuth answered and did not call next(), so the handler never ran." },
  "Unknown route": { stopAt: "notFound", skip: ["route handler"], end: "bad", out: "404 not_found. No route matched, so the request fell through to notFound." },
  "Handler throws": { stopAt: "errorHandler", skip: ["notFound"], throwsAt: "route handler", end: "bad", out: "500 internal_error. The error skipped ahead to errorHandler, which logged it and hid the details." },
  "A middleware forgets next()": { stopAt: "requestLog", end: "hang", out: "No response at all. The request hangs until the client times out, and nothing is logged. That silence is the symptom to remember." },
};

/** A request walking the middleware pipeline, one step at a time. */
export function mount(root) {
  let scenario = "Valid token";
  let wrongOrder = false;
  let timer = null;

  const flow = h("div", { class: "demo__flow" });
  const note = h("p", { class: "demo__note", text: "Pick a request and send it." });
  const select = h("select", { "aria-label": "Request" }, Object.keys(SCENARIOS).map((s) => h("option", { text: s })));
  select.addEventListener("change", () => { scenario = select.value; reset(); });

  root.append(
    h("p", { class: "demo__lead", text: "Middleware runs in the order it was registered (left to right here). Each step either answers the request or passes it on with next()." }),
    flow,
    h("div", { class: "demo__controls" }, [
      h("label", {}, [document.createTextNode("Request"), select]),
      checkbox("Register errorHandler before the routes (wrong)", wrongOrder, (v) => { wrongOrder = v; reset(); }),
      button("Send request", run, "btn btn--go"),
    ]),
    note,
  );

  const order = () => (wrongOrder ? ["helmet + cors", "express.json", "requestLog", "errorHandler", "requireAuth", "route handler", "notFound"] : STEPS);

  function reset() {
    clearTimeout(timer);
    flow.replaceChildren(...order().map((name) => h("div", { class: "demo__node", "data-name": name }, [h("b", { text: name }), document.createTextNode(DETAIL[name])])));
    note.textContent = "Pick a request and send it.";
  }

  function run() {
    reset();
    const sc = SCENARIOS[scenario];
    const names = order();
    // With the error handler registered early, a later throw has no handler after it to catch it.
    const lostError = wrongOrder && sc.throwsAt;
    const path = [];
    for (const name of names) {
      if (name === "errorHandler" && (!sc.throwsAt || wrongOrder)) { path.push([name, "skip"]); continue; }
      if (sc.skip?.includes(name) && !(lostError && name === "notFound")) { path.push([name, "skip"]); continue; }
      if (lostError && name === "route handler") { path.push([name, "bad"]); break; }
      if (name === sc.stopAt) { path.push([name, sc.end === "ok" ? "ok" : "bad"]); break; }
      path.push([name, name === sc.throwsAt ? "bad" : "on"]);
    }
    let i = 0;
    const tick = () => {
      if (i >= path.length) {
        note.replaceChildren(h("b", { text: "Result: " }), document.createTextNode(
          lostError
            ? "Express's default handler answers with a 500 and an HTML stack trace page. Your errorHandler ran too early to see the error: it only catches errors from steps registered before it."
            : sc.out,
        ));
        return;
      }
      const [name, state] = path[i++];
      flow.querySelector(`[data-name="${name}"]`).classList.add(`demo__node--${state}`);
      timer = setTimeout(tick, state === "skip" ? 120 : 420);
    };
    tick();
  }
  reset();
}
