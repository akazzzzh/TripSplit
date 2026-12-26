export const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const paths = {
  "more-vertical": "M12 5h.01M12 12h.01M12 19h.01",
  trash: "M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7",
  "add-square": "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2M12 8v8M8 12h8",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2",
  menu: "M4 6h16M4 12h16M4 18h16",
  calendar: "M4 5h16v16H4zM4 10h16M8 3v4M16 3v4",
  home: "M3 10 12 3l9 7v11h-6v-7H9v7H3z",
  groups:
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M16 3a4 4 0 0 1 0 8M22 21v-2a4 4 0 0 0-3-3.87M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  activity: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4",
  search: "M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0",
  plus: "M12 4v16M4 12h16",
  close: "M6 6l12 12M18 6 6 18",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  sun: "M12 1v2M12 21v2M1 12h2M21 12h2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0",
  Food: "M5 3v7m3-7v7m-6-7v7c0 4 6 4 6 0M5 13v8M17 3v18m0-18c-5 2-5 9 0 9",
  Transport: "M4 16v-4l2-5h12l2 5v4zM4 12h16M6 16v3M18 16v3M7 14h.01M17 14h.01",
  Travel: "m22 2-7 9 4 8-2 2-6-7-5 3-2-2 3-5-6-6 2-2 8 4z",
  Stay: "M3 18V9h18v9M3 14h18M6 9V5h12v4M3 18v3M21 18v3",
  Groceries: "M2 3h3l3 13h11l3-10H6M10 21h.01M18 21h.01",
  Activities:
    "M3 7h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4zM14 7v3m0 2v2m0 2v3",
  Other: "M4 5h16v15H4zM8 9h8M8 13h8M8 17h4",
  check: "m5 12 4 4L20 5",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  download: "M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4",
  share: "M12 16V3m-4 4 4-4 4 4M5 11v10h14V11",
  back: "m14 5-7 7 7 7",
  edit: "m16 3 5 5-12 12H4v-5z",
  settings: "M4 6h16M4 12h16M4 18h16M9 3v6M15 9v6M8 15v6",
};
export const icon = (name = "Other") =>
  `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name] || paths.Other}"/></svg>`;
export const avatar = (name, index = 0) =>
  `<span class="avatar ${name === "You" ? "self" : name === "Tara" ? "guest" : "tint" + (index % 4)}" aria-hidden="true">${esc(name === "You" ? "Y" : name.slice(0, 2))}</span>`;
export const button = (text, action, primary = false, extra = "") =>
  `<button class="btn ${primary ? "primary" : ""}" data-action="${action}" ${extra}>${text}</button>`;
export const link = (text, url, cls = "") =>
  `<a href="${esc(url)}" class="${cls}">${text}</a>`;
export function toast(message, undo) {
  const host = document.querySelector("#toast");
  host.innerHTML = `<div class="toast"><span>${esc(message)}</span>${undo ? "<button data-undo>Undo</button>" : ""}</div>`;
  if (undo)
    host.querySelector("button").onclick = () => {
      undo();
      host.innerHTML = "";
    };
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (host.innerHTML = ""), 8000);
}
export function clearToast() {
  clearTimeout(toast.timer);
  document.querySelector("#toast")?.replaceChildren();
}
export function download(name, text, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([text], { type })),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast("Copied");
  } catch {
    const t = document.createElement("textarea");
    t.value = text;
    document.body.append(t);
    t.select();
    document.execCommand("copy");
    t.remove();
    toast("Copied");
  }
}
export function showError(e) {
  toast(e.message || String(e));
}
export const today = () => new Date().toLocaleDateString("en-CA");
export function displayDate(date) {
  return new Date(date + "T12:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });
}
export function trapDialog(el, onClose) {
  const prev = document.activeElement;
  el.onkeydown = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    }
    if (e.key === "Tab") {
      const all = [
        ...el.querySelectorAll(
          "a[href],button:not([disabled]),input:not([disabled]),select,textarea,summary",
        ),
      ].filter((x) => x.getClientRects().length);
      if (!all.length) return;
      const first = all[0],
        last = all.at(-1);
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };
  return () => prev?.focus();
}
