/** Tiny DOM helper shared by the interactive diagrams. Text is always set as text, never as HTML. */
export function h(tag, attrs = {}, children = []) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of [].concat(children)) if (c) el.append(c);
  return el;
}

export const button = (label, onclick, cls = "btn") => h("button", { class: cls, type: "button", text: label, onclick });

export function checkbox(label, checked, onchange) {
  const input = h("input", { type: "checkbox", checked, onchange: () => onchange(input.checked) });
  return h("label", {}, [input, document.createTextNode(label)]);
}
