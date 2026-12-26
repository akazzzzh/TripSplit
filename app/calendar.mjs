import { icon, esc } from "./ui.mjs";
let active = null,
  popover = null,
  month = new Date();
function close() {
  popover?.remove();
  popover = null;
  active = null;
}
function enhance() {
  for (const input of document.querySelectorAll(
    'input[type="date"],input[type="month"]',
  )) {
    if (input.dataset.calendarReady) continue;
    input.dataset.calendarReady = "1";
    const wrapper = document.createElement("div");
    wrapper.className = "calendar-control";
    input.before(wrapper);
    wrapper.append(input);
    input.hidden = true;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "calendar-trigger";
    button.dataset.calendarFor = input.id;
    button.setAttribute(
      "aria-label",
      document.querySelector(`label[for="${input.id}"]`)?.textContent ||
        "Choose date",
    );
    button.innerHTML =
      "<span>" +
      esc(input.value || (input.type === "month" ? "mm-yyyy" : "dd-mm-yyyy")) +
      "</span>" +
      icon("calendar");
    wrapper.append(button);
  }
}
function draw() {
  if (!active) return;
  const year = month.getFullYear(),
    m = month.getMonth(),
    isMonth = active.type === "month";
  popover.innerHTML =
    '<header><button type="button" data-cal-nav="-1" aria-label="Previous ' +
    (isMonth ? "year" : "month") +
    '">‹</button><strong>' +
    (isMonth
      ? year
      : month.toLocaleDateString(undefined, {
          month: "long",
          year: "numeric",
        })) +
    '</strong><button type="button" data-cal-nav="1" aria-label="Next ' +
    (isMonth ? "year" : "month") +
    '">›</button></header><div class="calendar-grid ' +
    (isMonth ? "month-grid" : "") +
    '">' +
    (isMonth
      ? Array.from(
          { length: 12 },
          (_, i) =>
            `<button type="button" data-cal-value="${year}-${String(i + 1).padStart(2, "0")}">${new Date(year, i, 1).toLocaleDateString(undefined, { month: "short" })}</button>`,
        ).join("")
      : "<span>Su</span><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span>" +
        Array.from(
          { length: new Date(year, m, 1).getDay() },
          () => "<span></span>",
        ).join("") +
        Array.from({ length: new Date(year, m + 1, 0).getDate() }, (_, i) => {
          const value = `${year}-${String(m + 1).padStart(2, "0")}-${String(i + 1).padStart(2, "0")}`;
          return `<button type="button" data-cal-value="${value}" aria-pressed="${value === active.value}">${i + 1}</button>`;
        }).join("")) +
    '</div><footer><button type="button" data-cal-value="">Clear</button><button type="button" data-cal-today>Today</button></footer>';
}
function choose(value) {
  const input = active;
  input.value = value;
  close();
  input.dispatchEvent(new Event("change", { bubbles: true }));
  input.dispatchEvent(new Event("input", { bubbles: true }));
  enhance();
  const button = document.querySelector(`[data-calendar-for="${input.id}"]`);
  if (button) {
    button.querySelector("span").textContent =
      value || (input.type === "month" ? "mm-yyyy" : "dd-mm-yyyy");
    button.focus({ preventScroll: true });
  }
}
document.addEventListener("click", (e) => {
  const trigger = e.target.closest("[data-calendar-for]");
  if (trigger) {
    e.preventDefault();
    close();
    active = document.getElementById(trigger.dataset.calendarFor);
    month = new Date(
      (active.value || new Date().toLocaleDateString("en-CA")).slice(0, 7) +
        "-01T12:00:00",
    );
    popover = document.createElement("div");
    popover.className = "trip-calendar";
    popover.setAttribute("role", "dialog");
    popover.setAttribute(
      "aria-label",
      active.type === "month" ? "Choose month" : "Choose date",
    );
    document.body.append(popover);
    draw();
    const rect = trigger.getBoundingClientRect();
    popover.style.left =
      Math.min(rect.left, innerWidth - popover.offsetWidth - 12) + "px";
    popover.style.top =
      (rect.bottom + popover.offsetHeight + 8 < innerHeight
        ? rect.bottom + 6
        : Math.max(8, rect.top - popover.offsetHeight - 6)) + "px";
    return;
  }
  if (!popover) return;
  const value = e.target.closest("[data-cal-value]");
  if (value) {
    choose(value.dataset.calValue);
    return;
  }
  if (e.target.closest("[data-cal-today]")) {
    choose(
      new Date()
        .toLocaleDateString("en-CA")
        .slice(0, active.type === "month" ? 7 : 10),
    );
    return;
  }
  const nav = e.target.closest("[data-cal-nav]");
  if (nav) {
    active.type === "month"
      ? month.setFullYear(month.getFullYear() + Number(nav.dataset.calNav))
      : month.setMonth(month.getMonth() + Number(nav.dataset.calNav));
    draw();
    return;
  }
  if (!e.target.closest(".trip-calendar")) close();
});
document.addEventListener(
  "keydown",
  (e) => {
    if (popover && e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  },
  true,
);
new MutationObserver(enhance).observe(document.body, {
  childList: true,
  subtree: true,
});
enhance();
