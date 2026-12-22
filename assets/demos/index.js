import { h, button, checkbox } from "./_dom.js";

const ROWS = 256;

/** Finding one row: scanning the table versus walking an index. */
export function mount(root) {
  let useIndex = false;
  let target = 187;
  let timer = null;

  const grid = h("div", { class: "demo__rows" }, Array.from({ length: ROWS }, () => h("div", { class: "demo__row" })));
  const note = h("p", { class: "demo__note", text: "Each small box is a row, sorted by id. Press Find." });
  const slider = h("input", { type: "range", min: "1", max: String(ROWS), value: String(target), "aria-label": "Row to find" });
  const label = h("b", { text: `id ${target}` });
  slider.addEventListener("input", () => { target = Number(slider.value); label.textContent = `id ${target}`; });

  root.append(
    h("p", { class: "demo__lead", text: "A query for one row has two ways to find it: read rows until it turns up, or use an index (a sorted tree) to jump there." }),
    grid,
    h("div", { class: "demo__controls" }, [
      h("label", {}, [document.createTextNode("Find"), slider, label]),
      checkbox("Use the index", useIndex, (v) => { useIndex = v; }),
      button("Find", run, "btn btn--go"),
    ]),
    note,
  );

  function run() {
    clearInterval(timer);
    const cells = Array.from(grid.children);
    cells.forEach((c) => { c.className = "demo__row"; });

    // The order rows are read in: one by one, or by halving the range like a B-tree descent.
    const reads = [];
    if (useIndex) {
      let lo = 1, hi = ROWS;
      while (lo <= hi) {
        const mid = Math.floor((lo + hi) / 2);
        reads.push(mid);
        if (mid === target) break;
        if (mid < target) lo = mid + 1; else hi = mid - 1;
      }
    } else {
      for (let i = 1; i <= target; i++) reads.push(i);
    }

    let i = 0;
    timer = setInterval(() => {
      const perTick = useIndex ? 1 : 4;
      for (let k = 0; k < perTick && i < reads.length; k++, i++) {
        cells[reads[i] - 1].classList.add(reads[i] === target ? "demo__row--hit" : "demo__row--read");
      }
      if (i >= reads.length) {
        clearInterval(timer);
        note.replaceChildren(
          h("b", { text: `Read ${reads.length} of ${ROWS} rows. ` }),
          document.createTextNode(useIndex
            ? "Each step halves what's left. At a million rows that's about 20 steps, which is why an indexed lookup stays fast as the table grows. The cost: every insert and update must keep the index in order."
            : "A scan reads every row before the target. At a million rows that's up to a million reads, for every query. Tick \"Use the index\" and find the same row."),
        );
      }
    }, useIndex ? 260 : 16);
  }
}
