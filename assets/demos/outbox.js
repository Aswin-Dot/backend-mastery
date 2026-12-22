import { h, button, checkbox } from "./_dom.js";

/** The offline outbox: notes saved on the phone, queued, and delivered to a server exactly once (or not). */
export function mount(root) {
  let online = false;
  let idempotent = true;
  let dropNext = false;
  let n = 0;
  let notes = [];   // { id, text, synced }
  let outbox = [];  // { key, noteId, text, attempts }
  let server = [];  // { text, key }
  const seen = new Set();

  const cols = h("div", { class: "demo__cols" });
  const note = h("p", { class: "demo__note", text: "You're offline. Add a couple of notes, then go online and sync." });
  const dropBox = checkbox("Lose the next response (server applies it, phone never hears back)", dropNext, (v) => { dropNext = v; });

  root.append(
    h("p", { class: "demo__lead", text: "A note is saved on the phone and queued in the same step. Sync sends the queue in order. Try losing a response with idempotency keys on, then off." }),
    cols,
    h("div", { class: "demo__controls" }, [
      button("Add note", add),
      button("Sync", sync, "btn btn--go"),
      checkbox("Online", online, (v) => { online = v; say(v ? "Back online. Press Sync (a real app syncs automatically on reconnect)." : "Offline. Notes still save instantly."); }),
      checkbox("Server honours idempotency keys", idempotent, (v) => { idempotent = v; }),
      dropBox,
      button("Reset", reset, "btn btn--ghost"),
    ]),
    note,
  );

  const say = (text) => { note.textContent = text; };
  const col = (title, items) => h("div", { class: "demo__col" }, [h("h4", { text: title }), ...items]);
  const item = (text, kind = "") => h("div", { class: `demo__item ${kind ? `demo__item--${kind}` : ""}`, text });

  function draw() {
    const counts = {};
    for (const s of server) counts[s.text] = (counts[s.text] || 0) + 1;
    cols.replaceChildren(
      col("Phone · notes", notes.map((x) => item(`${x.synced ? "✓" : "⏳"} ${x.text}`, x.synced ? "ok" : "pending"))),
      col("Phone · outbox", outbox.map((x) => item(`${x.key} → ${x.text}${x.attempts ? ` (tries: ${x.attempts})` : ""}`, "pending"))),
      col("Server", server.map((x) => item(x.text, counts[x.text] > 1 ? "bad" : "ok"))),
    );
  }

  function add() {
    n++;
    const text = `note ${n}`;
    notes.push({ id: n, text, synced: false });
    outbox.push({ key: `key-${n}`, noteId: n, text, attempts: 0 });
    say(`"${text}" is on the phone already, and its mutation is in the outbox with its own key. No network needed.`);
    draw();
  }

  function sync() {
    if (!outbox.length) return say("Nothing to send.");
    if (!online) {
      outbox[0].attempts++;
      draw();
      return say("Offline: the send failed, so the entry stays queued and will be retried later with backoff. Nothing is lost.");
    }
    let sent = 0;
    while (outbox.length) {
      const entry = outbox[0];
      const duplicate = seen.has(entry.key);
      if (!(idempotent && duplicate)) server.push({ text: entry.text, key: entry.key });
      seen.add(entry.key);
      if (dropNext) {
        dropNext = false;
        dropBox.querySelector("input").checked = false;
        entry.attempts++;
        draw();
        return say("The server applied the write, but the response was lost. The phone can't tell, so the entry stays queued. Press Sync again to retry with the same key.");
      }
      outbox.shift();
      notes.find((x) => x.id === entry.noteId).synced = true;
      sent++;
      if (duplicate) {
        draw();
        return say(idempotent
          ? "Retried with the same key: the server recognised it and did not apply it twice. Exactly one copy."
          : "Retried, and the server applied it again: a duplicate (in red). This is what idempotency keys prevent.");
      }
    }
    draw();
    say(`Sent ${sent} in order. The outbox is empty and every note is marked synced.`);
  }

  function reset() {
    n = 0; notes = []; outbox = []; server = []; seen.clear();
    say("Reset. Add a couple of notes, then go online and sync.");
    draw();
  }
  draw();
}
