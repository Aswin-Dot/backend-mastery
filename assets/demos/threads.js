import { h, checkbox } from "./_dom.js";

const FRAME_MS = 1000 / 60;
const FRAMES = 30;

/** Half a second of frames: what the JS thread, the UI thread and the animation each manage. */
export function mount(root) {
  let work = 8;
  let nativeDriver = false;

  const lanes = h("div", { class: "demo__lanes" });
  const note = h("p", { class: "demo__note" });
  const slider = h("input", { type: "range", min: "0", max: "80", value: String(work), "aria-label": "JavaScript work per update in milliseconds" });
  const sliderValue = h("b", { text: `${work} ms` });
  slider.addEventListener("input", () => { work = Number(slider.value); sliderValue.textContent = `${work} ms`; draw(); });

  root.append(
    h("p", { class: "demo__lead", text: "Each box is one frame (16.7 ms at 60 fps). Drag the slider to give the JS thread more work per update, then switch the animation to the native driver." }),
    lanes,
    h("div", { class: "demo__controls" }, [
      h("label", {}, [document.createTextNode("JS work per update"), slider, sliderValue]),
      checkbox("Animation runs on the native driver", nativeDriver, (v) => { nativeDriver = v; draw(); }),
    ]),
    note,
  );

  function lane(name, cells) {
    return h("div", { class: "demo__lane" }, [
      h("span", { text: name }),
      h("div", { class: "demo__track" }, cells.map((c) => h("div", { class: `demo__cell demo__cell--${c}` }))),
    ]);
  }

  function draw() {
    // JS can only deliver an update every `every` frames when its work overruns the frame budget.
    const every = Math.max(1, Math.ceil(work / FRAME_MS));
    const js = Array.from({ length: FRAMES }, (_, i) => (every === 1 ? "ok" : i % every === 0 ? "ok" : "busy"));
    const ui = Array.from({ length: FRAMES }, () => "ok");
    const screen = Array.from({ length: FRAMES }, (_, i) => (nativeDriver || i % every === 0 ? "ok" : "drop"));
    lanes.replaceChildren(lane("JS thread", js), lane("UI thread", ui), lane("Animation", screen));

    const jsFps = Math.round(60 / every);
    const seen = nativeDriver ? 60 : jsFps;
    note.replaceChildren(
      h("b", { text: `JS ${jsFps} fps · UI 60 fps · the animation moves at ${seen} fps. ` }),
      document.createTextNode(
        every === 1
          ? "JS finishes inside the frame budget, so nothing is dropped."
          : nativeDriver
            ? "JS is still overloaded, but the animation was handed to the UI thread up front, so it stays smooth. Taps that need JS will still feel late."
            : `JS needs ${every} frames per update, so a JS-driven animation skips ${every - 1} of every ${every} frames. The UI thread is idle and can't help: it's waiting for JS.`,
      ),
    );
  }
  draw();
}
