import "./google-signin.mjs";
import { formatGreetingTime, recentExpensesPage } from "./views.mjs";
import "./calendar.mjs";
import { initMobileHome, layoutMobileHome, updateMobileHome } from "./mobile-home.mjs";
let groupSelection = null;
const mobilePeopleComposing = new WeakSet();
import {
  parsePeople,
  finishPerson,
  suggestPeople,
  acceptPerson,
} from "./group-form.mjs";
import { createUpiLink } from "./payments.mjs";
import { Store, uid } from "./store.mjs";
import {
  esc,
  avatar,
  button,
  icon,
  link,
  toast,
  clearToast,
  copy,
  download,
  showError,
  trapDialog,
  today,
} from "./ui.mjs";
import {
  currencies,
  format,
  decimal,
  parseUnits,
  ratio,
  convert,
  allocate,
} from "./money.mjs";
import { balances, simplify, direct } from "./engine.mjs";
import { PICTURES, pictureFor, groupPicture } from "./pictures.mjs";
import {
  shell,
  groupHeader,
  homePage,
  groupPage,
  balancePage,
  settlePage,
  paymentsPage,
  peoplePage,
  groupCards,
  activeExpenses,
  self,
} from "./views.mjs";
import {
  newGroupPage,
  picturePanel,
  expenseDetail,
  payPanel,
  sharePanel,
  optionsPanel,
  settingsPage,
  shareText,
} from "./panels.mjs";
import { ExpenseEditor } from "./expense.mjs";
import { csv, shareImage, PhotoCrop } from "./media.mjs";
import { seedGroups } from "./seed.mjs";
const app = document.querySelector("#app"),
  overlay = document.querySelector("#overlay"),
  store = new Store();
let theme = "dark",
  currentGroup,
  filter = {},
  newDraft = {
    name: "",
    kind: "trip",
    currency: "INR",
    picture: "jetty",
    pictureChosen: false,
  },
  pictureTab = "Away",
  pictureChoice,
  editor,
  panelKey = "",
  installPrompt,
  payDraft,
  restoreFocus,
  externalCache = new Map();
const path = () => location.pathname;
const base = () => (currentGroup ? "/g/" + currentGroup.id : "/");
function applyTheme() {
  const pref = store.data?.profile.theme || "dark";
  theme =
    pref === "system"
      ? matchMedia("(prefers-color-scheme:dark)").matches
        ? "dark"
        : "light"
      : pref;
  document.documentElement.dataset.theme = theme;
  document.querySelector("meta[name=theme-color]").content = getComputedStyle(
    document.documentElement,
  )
    .getPropertyValue("--ground")
    .trim();
}
function navigate(url, replace = false) {
  const previous = path();
  const filterChange = previous === "/" && new URL(url, location.origin).pathname === "/" && !overlay.innerHTML;
  const previousFlow =
    previous.endsWith("/settle") && url.startsWith(previous)
      ? document.querySelector(".flow svg")?.cloneNode(true)
      : null;
  if (url !== location.pathname + location.search)
    history[replace ? "replaceState" : "pushState"](
      { from: previous },
      "",
      url,
    );
  if (!url.includes("/e/") && !url.includes("/add")) editor = null;
  panelKey = "";
  if (filterChange && updateMobileHome(() => homePage(store, theme))) return;
  render();
  if (previousFlow && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const flow = document.querySelector(".flow"),
      current = flow?.querySelector("svg");
    if (flow && current) {
      flow.classList.remove("sweep");
      Object.assign(previousFlow.style, {
        position: "absolute",
        inset: "0",
        zIndex: "0",
        animation: "none",
      });
      current.style.position = "relative";
      current.style.zIndex = "1";
      current.classList.add("sweep");
      flow.prepend(previousFlow);
      setTimeout(() => previousFlow.remove(), 1000);
    }
  }
  if (!isPanelRoute(url)) window.scrollTo(0, 0);
}
function isPanelRoute(p) {
  return (
    /\/(add|share|options|pay|picture|photo)(\?|$)|\/e\//.test(p) ||
    p === "/search"
  );
}
function closePanel() {
  if (store.conflict || panelKey === "tour" || panelKey === "onboarding-name")
    return;
  if (!isPanelRoute(path())) {
    clearOverlay();
    render();
    return;
  }
  if (history.state?.from && isPanelRoute(path())) history.back();
  else navigate(base(), true);
}
function saveGroup(g, action) {
  return store.save(g, action);
}
function changeGroup(action, fn) {
  const g = structuredClone(currentGroup);
  fn(g);
  saveGroup(g, action);
}
function panel(title, body) {
  return `<section class="panel" role="dialog" aria-modal="true" aria-labelledby="panel-title"><header class="panel-head"><h2 id="panel-title">${esc(title)}</h2><button class="icon-btn" data-action="close" aria-label="Close">${icon("close")}</button></header>${body}</section>`;
}
function mountOverlay(content, key) {
  overlay.innerHTML = `<div class="scrim">${content}</div>`;
  app.inert = true;
  document.body.style.overflow = "hidden";
  restoreFocus = trapDialog(overlay, closePanel);
  panelKey = key;
  setTimeout(
    () => overlay.querySelector("input,button,a[href],select")?.focus(),
    40,
  );
}
function clearOverlay() {
  if (overlay.innerHTML) {
    overlay.innerHTML = "";
    app.inert = false;
    document.body.style.overflow = "";
    restoreFocus?.();
  }
  panelKey = "";
}
function render() {
  if (!store.data) return;
  applyTheme();
  const pathname = path(),
    parts = pathname.split("/").filter(Boolean);
  currentGroup = parts[0] === "g" ? store.group(parts[1]) : null;
  document.title =
    (currentGroup ? currentGroup.name + " · " : "") + "TripSplit";
  if (parts[0] === "s" || parts[0] === "j") {
    clearOverlay();
    renderExternal(parts[0], parts[1]);
    return;
  }
  if (parts[0] === "signin") {
    clearOverlay();
    app.innerHTML = authPage(parts[1]);
    return;
  }
  let body = "";
  if (currentGroup) {
    const tab = parts[2] || "",
      view = ["balances", "settle", "people", "payments"].includes(tab)
        ? tab
        : "";
    let g = currentGroup;
    if (g.kind === "home" && !filter.month)
      filter.month = g.initialMonth || "2026-12";
    if (g.kind === "home" && filter.month)
      g = {
        ...g,
        expenses: g.expenses.filter((e) => e.date.startsWith(filter.month)),
        payments: g.payments.filter((e) => e.date.startsWith(filter.month)),
      };
    body =
      groupHeader(currentGroup, view, theme) +
      (view === "balances"
        ? balancePage(g, parts[3] ? decodeURIComponent(parts[3]) : self(g))
        : view === "settle"
          ? settlePage(
              g,
              matchMedia("(max-width: 768px)").matches
                ? "simplified"
                : new URLSearchParams(location.search).get("view") || "simplified",
            )
          : view === "people"
            ? peoplePage(g)
            : view === "payments"
              ? paymentsPage(g)
              : groupPage(g, filter));
  } else if (pathname === "/" || pathname === "/add" || pathname === "/search")
    body = homePage(store, theme);
  else if (pathname === "/groups/new") {
    if (
      !newDraft.name &&
      new URLSearchParams(location.search).get("kind") === "home"
    )
      newDraft.kind = "home";
    newDraft.suggestions = [
      ...new Set(
        store.groups
          .flatMap((g) => g.members.map((m) => m.name))
          .filter((n) => n !== "You"),
      ),
    ];
    body = newGroupPage(newDraft, theme);
  } else if (pathname === "/groups") {
    const mode = new URLSearchParams(location.search).get("filter") || "all",
      groups = store.groups.filter((g) =>
        mode === "settled"
          ? !Object.values(balances(g).net).some(Boolean)
          : mode === "open"
            ? !g.archived
            : true,
      );
    body = `<div class="plain-page all-groups-page"><div class="section-head"><h1>All groups</h1>${groupSelection ? `<div class="group-actions">${button(groups.filter((g) => !g.myRole || g.myRole === "owner").length && groups.filter((g) => !g.myRole || g.myRole === "owner").every((g) => groupSelection.has(g.id)) ? "Deselect all" : "Select all", "groups-select-all")}${button("Cancel", "groups-cancel")}${button("Delete (" + groupSelection.size + ")", "groups-confirm", false, `data-danger ${groupSelection.size ? "" : "disabled"}`)}</div>` : `<div class="group-actions desktop-group-actions">${link("New group", "/groups/new", "btn primary")}${button("Delete group", "groups-start", false, `data-danger ${store.groups.some((g) => !g.myRole || g.myRole === "owner") ? "" : "disabled"}`)}</div><div class="mobile-groups-menu"><button type="button" class="icon-btn" data-action="toggle-groups-menu" aria-label="Group actions" aria-expanded="false" aria-controls="groups-options">${icon("more-vertical")}</button><div id="groups-options" role="menu" hidden><a href="/groups/new" role="menuitem">${icon("plus")}New group</a><button type="button" role="menuitem" data-action="groups-start" data-danger ${store.groups.some(g => !g.myRole || g.myRole === "owner") ? "" : "disabled"}>${icon("trash")}Delete group</button></div></div>`}</div><nav class="tabs" style="margin-bottom:28px">${[
      ["all", "Everything"],
      ["open", "Open"],
      ["settled", "Settled"],
    ]
      .map(([v, l]) =>
        link(l, "/groups?filter=" + v, mode === v ? "active" : ""),
      )
      .join(
        "",
      )}</nav>${groups.length ? groupCards(groups, theme, groupSelection) : '<p class="muted">No groups here yet.</p>'}</div>`;
  } else if (pathname === "/activity") body = activityPage();
  else if (pathname === "/settings") body = settingsPage(store.data.profile, !!installPrompt && !appInstalled());
  else
    body = `<div class="plain-page"><div class="empty"><h1>That page wandered off</h1><p style="margin-top:24px">The link may have changed. Your groups are still here.</p>${link("Go home", "/", "btn primary")}</div></div>`;
  app.innerHTML = shell(store, body, currentGroup, pathname, theme);
  layoutMobileHome();
  if (isPanelRoute(pathname)) renderPanel();
  else clearOverlay();
  if (store.conflict) renderConflict();
}
function renderPanel() {
  const pathname = path();
  if (panelKey === pathname + location.search) return;
  const parts = pathname.split("/").filter(Boolean),
    type = parts[2];
  if (pathname === "/search") {
    mountOverlay(
      panel(
        "Search",
        `<div class="panel-body"><input id="global-search" class="wide" type="search" placeholder="Search expenses, people or amounts" aria-label="Search all expenses"><div id="global-results" style="margin-top:24px">${searchResults("")}</div></div>`,
      ),
      pathname,
    );
    return;
  }
  if (pathname === "/add" && !currentGroup) {
    mountOverlay(
      panel(
        "Add an expense",
        `<div class="panel-body stack"><h3>Which group?</h3>${store.groups.map((g) => link(esc(g.name), "/g/" + g.id + "/add", "btn")).join("")}${link("New group", "/groups/new", "link")}</div>`,
      ),
      pathname,
    );
    return;
  }
  if (!currentGroup) return clearOverlay();
  const g = currentGroup,
    key = pathname + location.search;
  if (type === "add" || (type === "e" && parts[4] === "edit")) {
    const expense =
      type === "e" ? g.expenses.find((e) => e.id === parts[3]) : undefined;
    if (
      !editor ||
      editor.group.id !== g.id ||
      editor.expense?.id !== expense?.id
    )
      editor = new ExpenseEditor(
        g,
        expense,
        (e) => {
          const current = structuredClone(store.group(g.id));
          if (current.closedMonths?.includes(e.date.slice(0, 7)))
            throw Error("This month is closed. Switch to an open month.");
          const i = current.expenses.findIndex((x) => x.id === e.id);
          if (i < 0) current.expenses.push(e);
          else current.expenses[i] = e;
          current.lastCurrency = e.currency;
          current.lastPayer = Object.keys(e.payers)[0];
          current.rates ||= {};
          if (e.currency !== current.currency)
            current.rates[e.currency] = rateString(e.rate);
          saveGroup(current, (expense ? "Changed " : "Added ") + e.title);
          editor = null;
          navigate("/g/" + g.id, true);
          if (!expense) clearToast();
          if (expense && !matchMedia("(max-width: 768px)").matches) toast("Expense updated", () => {
            const latest = structuredClone(store.group(g.id));
            latest.expenses[latest.expenses.findIndex((x) => x.id === e.id)] = expense;
            saveGroup(latest, "Undid " + e.title);
          });
        },
        closePanel,
      );
    overlay.innerHTML = '<div class="scrim"></div>';
    app.inert = true;
    document.body.style.overflow = "hidden";
    editor.mount(overlay.firstChild);
    trapDialog(overlay, closePanel);
    panelKey = key;
    return;
  }
  if (type === "e") {
    const e = g.expenses.find((x) => x.id === parts[3] && !x.deleted);
    mountOverlay(
      panel(
        e?.title || "Expense not found",
        e
          ? expenseDetail(g, e)
          : '<div class="panel-body">This expense was deleted. Restore it from Activity.</div>',
      ),
      key,
    );
  } else if (type === "share")
    mountOverlay(panel("Share " + g.name, sharePanel(g)), key);
  else if (type === "options")
    mountOverlay(panel("Group options", optionsPanel(g)), key);
  else if (type === "pay") {
    const q = new URLSearchParams(location.search),
      plan = [...simplify(balances(g).net), ...direct(g)],
      p = plan.find((p) => p.from === q.get("from") && p.to === q.get("to"));
    if (!p) {
      mountOverlay(
        panel(
          "All settled",
          '<div class="panel-body">There is no payment left for this pair.</div>',
        ),
        key,
      );
      return;
    }
    payDraft = {
      ...p,
      amount: Math.min(p.amount, Number(q.get("amount")) || p.amount),
    };
    let pending;
    try {
      pending = JSON.parse(sessionStorage.getItem("upi-pending"));
    } catch {}
    if (
      pending &&
      (pending.groupId !== g.id ||
        pending.from !== p.from ||
        pending.to !== p.to)
    )
      pending = null;
    mountOverlay(
      panel(
        "Pay " + p.to,
        payPanel(
          g,
          pending
            ? { ...payDraft, amount: Math.min(pending.amount, payDraft.amount) }
            : payDraft,
          !!pending,
        ),
      ),
      key,
    );
  } else if (type === "picture" && parts[3] !== "photo") {
    pictureChoice ??= g.photo ? "photo" : g.picture;
    mountOverlay(
      panel(
        "Change the picture",
        picturePanel(g, theme, pictureTab, pictureChoice),
      ),
      key,
    );
  } else if (type === "photo" || (type === "picture" && parts[3] === "photo")) {
    mountOverlay(panel("Your own photo", '<div id="photo-mount"></div>'), key);
    new PhotoCrop(overlay.querySelector("#photo-mount"), g.name, (photo) => {
      changeGroup("Changed the group photo", (n) => {
        n.photo = photo;
        n.pictureChosen = true;
      });
      navigate("/g/" + g.id, true);
      toast("Photo saved. Location and camera details removed.");
    }).mount();
  }
}
function rateString(r) {
  const n = (BigInt(r.n) * 1000000000n) / BigInt(r.d),
    s = n.toString().padStart(10, "0");
  return (s.slice(0, -9) + "." + s.slice(-9))
    .replace(/0+$/, "")
    .replace(/\.$/, "");
}
function activityPage() {
  return (
    '<div class="plain-page activity-expenses"><h1>Activity</h1><section><div class="section-head"><h2>Recent expenses</h2></div>' +
    recentExpensesPage(store.groups) +
    "</section></div>"
  );
}
function searchResults(q) {
  const results = store.groups
    .flatMap((g) =>
      activeExpenses(g)
        .filter(
          (e) =>
            !q ||
            `${e.title} ${Object.keys(e.payers)} ${format(e.amount, e.currency)}`
              .toLowerCase()
              .includes(q.toLowerCase()),
        )
        .map((e) => ({ g, e })),
    )
    .slice(0, 40);
  return (
    results
      .map(
        ({ g, e }) =>
          `<a class="settle-row" href="/g/${g.id}/e/${e.id}"><span class="category-icon">${icon(e.category)}</span><span class="grow">${esc(e.title)}<small>${esc(g.name)}, ${esc(e.date)}</small></span><strong>${format(e.settled, g.currency)}</strong></a>`,
      )
      .join("") ||
    `<div class="empty"><h2>No “${esc(q)}”</h2><p>Check the spelling, or search by person or amount.</p></div>`
  );
}
function renderConflict() {
  const c = store.conflict;
  mountOverlay(
    panel(
      "Two versions of this group",
      `<div class="panel-body stack"><p>You and someone else changed ${esc(c.remote.name)}. Both versions are saved until you choose.</p><h3>Yours</h3><pre style="white-space:pre-wrap">${esc(versionSummary(c.change.group, c.remote))}</pre>${button("Keep yours", "conflict-mine", true)}<h3>Theirs</h3><pre style="white-space:pre-wrap">${esc(versionSummary(c.remote, c.change.group))}</pre>${button("Keep theirs", "conflict-theirs")}<p class="muted">The chosen version replaces this group. Other groups keep their queued changes.</p></div>`,
    ),
    "conflict",
  );
}
function versionSummary(g, other) {
  const changed = g.expenses.filter(
    (e) =>
      JSON.stringify(e) !==
      JSON.stringify(other.expenses.find((n) => n.id === e.id)),
  );
  const details = changed
    .map(
      (e) =>
        e.title +
        (e.deleted ? " ? deleted" : "") +
        "\n" +
        format(e.settled, g.currency) +
        " ? " +
        e.mode +
        " ? " +
        e.date +
        "\nPaid by " +
        Object.entries(e.payers)
          .map(([n, v]) => n + " " + format(v, g.currency))
          .join(", ") +
        "\nShares: " +
        Object.entries(e.shares)
          .map(([n, v]) => n + " " + format(v, g.currency))
          .join(", ") +
        (e.note ? "\n" + e.note : ""),
    )
    .join("\n\n");
  const payments = g.payments
    .filter(
      (p) =>
        JSON.stringify(p) !==
        JSON.stringify(other.payments.find((n) => n.id === p.id)),
    )
    .map(
      (p) =>
        p.from +
        " paid " +
        p.to +
        " " +
        format(p.amount, g.currency) +
        (p.deleted ? " ? undone" : ""),
    )
    .join("\n");
  return (
    g.name +
    "\n" +
    activeExpenses(g).length +
    " expenses ? " +
    format(balances(g).total, g.currency) +
    "\n\n" +
    (details || payments || "Group options changed.") +
    (details && payments ? "\n\n" + payments : "")
  );
}
async function api(url, data) {
  const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),
    body = await r.json();
  if (!r.ok) throw Error(body.error || "Could not save");
  return body;
}
async function makeLink(type, disable = false) {
  await store.sync();
  if (store.data.queue.length)
    throw Error(
      "Your changes are saved here. Reconnect and sync before sharing a link.",
    );
  const data = await api("/api/share", {
    groupId: currentGroup.id,
    type,
    disable,
    expenses: !!document.querySelector("#share-expenses")?.checked,
    people: document.querySelector("#share-people")?.checked !== false,
  });
  if (disable) {
    toast("Link switched off");
    return;
  }
  const url = location.origin + (type === "invite" ? "/j/" : "/s/") + data.code;
  await copy(url);
  const result = document.querySelector("#share-link-result");
  if (result) result.textContent = url;
  return url;
}
function paymentAmount() {
  const amount = parseUnits(
    document.querySelector("#payment-amount").value,
    currentGroup.currency,
  );
  if (!amount || amount > payDraft.amount)
    throw Error(
      "Enter an amount from " +
        format(1, currentGroup.currency) +
        " to " +
        format(payDraft.amount, currentGroup.currency),
    );
  return amount;
}
function recordPayment() {
  try {
    const amount = paymentAmount(),
      method = document.querySelector("#payment-method").value,
      g = structuredClone(currentGroup),
      id = uid();
    g.payments.push({
      id,
      from: payDraft.from,
      to: payDraft.to,
      amount,
      method,
      date: today(),
      recordedBy: self(g),
    });
    saveGroup(
      g,
      `${payDraft.from} paid ${payDraft.to} ${format(amount, g.currency)}`,
    );
    sessionStorage.removeItem("upi-pending");
    navigate("/g/" + g.id + "/settle", true);
    toast("Payment recorded", () => {
      const latest = structuredClone(store.group(g.id));
      latest.payments.find((p) => p.id === id).deleted = true;
      saveGroup(latest, "Undid payment");
    });
  } catch (e) {
    document.querySelector("#payment-error").textContent = e.message;
  }
}
let installedOnDevice = false;
function standaloneApp() {
  return navigator.standalone === true || matchMedia("(display-mode: standalone), (display-mode: minimal-ui), (display-mode: window-controls-overlay)").matches;
}
function rememberInstalled() {
  installedOnDevice = true;
  installPrompt = null;
  try { localStorage.setItem("tripsplit-installed", "1"); } catch {}
}
function appInstalled() {
  if (standaloneApp()) rememberInstalled();
  try { return installedOnDevice || localStorage.getItem("tripsplit-installed") === "1"; }
  catch { return installedOnDevice; }
}
function syncInstallUI() {
  if (path() !== "/settings") return;
  const existing = document.querySelector("#install-setting");
  if (!installPrompt || appInstalled()) { existing?.remove(); return; }
  if (existing || !store.data) return;
  const template = document.createElement("template");
  template.innerHTML = settingsPage(store.data.profile, true);
  document.querySelectorAll(".settings-section")[1]?.append(template.content.querySelector("#install-setting"));
}
async function closeGroupsMenu() {
  const button = document.querySelector('[data-action="toggle-groups-menu"]'), menu = document.querySelector("#groups-options");
  if (!menu || menu.hidden) return;
  button?.setAttribute("aria-expanded", "false");
  menu.getAnimations().forEach(animation => animation.cancel());
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
    await menu.animate([{ opacity: 1, transform: "translateY(0)" }, { opacity: 0, transform: "translateY(-4px)" }], { duration: 140, easing: "ease-out" }).finished.catch(() => {});
  if (button?.getAttribute("aria-expanded") !== "true") menu.hidden = true;
}
document.addEventListener("pointerdown", e => {
  if (!e.target.closest(".mobile-groups-menu")) closeGroupsMenu();
});
async function action(a, t) {
  switch (a) {
    case "profile-photo":
      document.querySelector("#profile-photo-file").click();
      break;
    case "download-menu": {
      const menu = document.querySelector("#download-options");
      menu.hidden = !menu.hidden;
      t.setAttribute("aria-expanded", String(!menu.hidden));
      break;
    }

    case "groups-start":
      if (matchMedia("(max-width: 768px)").matches) await closeGroupsMenu();
      groupSelection = new Set();
      render();
      break;
    case "groups-cancel":
      groupSelection = null;
      render();
      break;
    case "groups-select-all": {
      const cards = [
        ...document.querySelectorAll(
          "[data-select-group]:not([aria-disabled=true])",
        ),
      ].map((el) => el.dataset.selectGroup);
      groupSelection = cards.every((id) => groupSelection.has(id))
        ? new Set()
        : new Set(cards);
      render();
      break;
    }
    case "groups-confirm": {
      const selected = store.groups.filter((g) => groupSelection?.has(g.id));
      if (!selected.length) return;
      mountOverlay(
        panel(
          "Delete " +
            selected.length +
            " group" +
            (selected.length === 1 ? "" : "s") +
            "?",
          '<div class="panel-body stack"><p>This will remove their expenses and settlement history.</p>' +
            (selected.some((g) => Object.values(balances(g).net).some(Boolean))
              ? '<p class="negative">Some selected groups still have unsettled balances.</p>'
              : "") +
            '</div><footer class="panel-foot">' +
            button("Cancel", "close") +
            button(
              "Delete " + selected.length + " groups",
              "groups-delete",
              false,
              "data-danger",
            ) +
            "</footer>",
        ),
        "bulk-delete",
      );
      break;
    }
    case "groups-delete": {
      const snapshots = store.groups
        .filter(
          (g) =>
            groupSelection?.has(g.id) && (!g.myRole || g.myRole === "owner"),
        )
        .map((g) => structuredClone(g));
      groupSelection = null;
      clearOverlay();
      for (const g of snapshots)
        store.save({ ...g, deleted: true }, "Deleted " + g.name);
      render();
      toast(snapshots.length + " groups deleted", () => {
        for (const snapshot of snapshots) {
          const latest = store.group(snapshot.id);
          store.save(
            {
              ...snapshot,
              version: latest?.version || snapshot.version,
              deleted: false,
            },
            "Restored " + snapshot.name,
          );
        }
        render();
      });
      break;
    }

    case "guest":
      localStorage.setItem("tripsplit-guest", "1");
      location.href = "/";
      break;
    case "tour-next":
      tourStep++;
      showTour();
      break;
    case "tour-back":
      tourStep--;
      showTour();
      break;
    case "tour-finish":
      store.profile({ tourCompleted: true });
      if (localStorage.getItem("tripsplit-authenticated") && navigator.onLine)
        await api("/api/auth/profile", store.data.profile);
      clearOverlay();
      render();
      break;
    case "signout":
      await leaveAccount(false);
      break;
    case "finish-mobile-people":
      if (matchMedia("(max-width: 768px)").matches)
        finishMobilePeople(document.querySelector("#group-people"));
      break;
    case "delete-account":
      mountOverlay(
        panel(
          "Delete your account?",
          '<div class="panel-body stack"><p>Your profile, owned groups and saved account data will be permanently deleted. Shared financial history in other people’s groups remains, with your account details removed. This cannot be undone.</p>' +
            button("Keep my account", "close") +
            button(
              "Delete my account permanently",
              "confirm-delete-account",
              true,
            ),
        ),
        "delete-account",
      );
      break;
    case "confirm-delete-account":
      await leaveAccount(true);
      break;

    case "close":
      sessionStorage.removeItem("upi-pending");
      closePanel();
      break;
    case "theme":
      store.profile({ theme: theme === "dark" ? "light" : "dark" });
      panelKey = "";
      render();
      break;
    case "set-theme":
      store.profile({ theme: t.dataset.theme });
      break;
    case "new-kind":
      newDraft.kind = t.dataset.kind;
      newDraft.start = "";
      render();
      break;
    case "new-pick":
      delete newDraft.photo;
      newDraft.picture = t.dataset.picture;
      newDraft.pictureChosen = true;
      render();
      break;
    case "new-picture":
      mountOverlay(
        panel(
          "Choose a picture",
          picturePanel(
            { ...newDraft, name: newDraft.name || "Your group" },
            theme,
            pictureTab,
            groupPicture(newDraft),
          ),
        ),
        "new-picture",
      );
      break;
    case "picture-tab":
      pictureTab = t.dataset.tab;
      if (path() === "/groups/new")
        mountOverlay(
          panel(
            "Choose a picture",
            picturePanel(
              { ...newDraft, name: newDraft.name || "Your group" },
              theme,
              pictureTab,
              groupPicture(newDraft),
            ),
          ),
          "new-picture",
        );
      else {
        panelKey = "";
        renderPanel();
      }
      break;
    case "picture-pick":
      if (path() === "/groups/new") {
        delete newDraft.photo;
        newDraft.picture = t.dataset.picture;
        newDraft.pictureChosen = true;
        mountOverlay(
          panel(
            "Choose a picture",
            picturePanel(
              { ...newDraft, name: newDraft.name || "Your group" },
              theme,
              pictureTab,
              newDraft.picture,
            ),
          ),
          "new-picture",
        );
      } else {
        pictureChoice = t.dataset.picture;
        panelKey = "";
        renderPanel();
      }
      break;
    case "picture-auto":
      if (path() === "/groups/new") {
        newDraft.pictureChosen = false;
        delete newDraft.photo;
        clearOverlay();
        render();
      } else {
        changeGroup("Reset picture from name", (g) => {
          g.pictureChosen = false;
          g.picture = pictureFor(g.name, g.kind).id;
          delete g.photo;
        });
        navigate(base(), true);
      }
      break;
    case "picture-save":
      if (path() === "/groups/new") {
        clearOverlay();
        render();
      } else {
        changeGroup("Changed the group picture", (g) => {
          g.picture = pictureChoice;
          g.pictureChosen = true;
          if (pictureChoice !== "photo") delete g.photo;
        });
        pictureChoice = undefined;
        navigate(base(), true);
      }
      break;
    case "picture":
      pictureChoice = undefined;
      navigate(base() + "/picture");
      break;
    case "photo":
      if (path() === "/groups/new") {
        mountOverlay(
          panel("Your own photo", '<div id="photo-mount"></div>'),
          "new-photo",
        );
        new PhotoCrop(
          overlay.querySelector("#photo-mount"),
          newDraft.name || "Your group",
          (photo) => {
            newDraft.photo = photo;
            newDraft.pictureChosen = true;
            clearOverlay();
            render();
          },
        ).mount();
      } else navigate(base() + "/picture/photo");
      break;
    case "edit-expense":
      editor = null;
      navigate(base() + "/e/" + t.dataset.id + "/edit");
      break;
    case "delete-expense": {
      const id = t.dataset.id,
        gid = currentGroup.id,
        old = structuredClone(currentGroup.expenses.find((e) => e.id === id));
      changeGroup("Deleted " + old.title, (g) => {
        g.expenses.find((e) => e.id === id).deleted = true;
      });
      navigate(base(), true);
      toast(old.title + " deleted", () => {
        const g = structuredClone(store.group(gid));
        g.expenses[g.expenses.findIndex((e) => e.id === id)] = old;
        saveGroup(g, "Restored " + old.title);
      });
      break;
    }
    case "undo-payment":
      changeGroup(
        "Undid payment",
        (g) => (g.payments.find((p) => p.id === t.dataset.id).deleted = true),
      );
      toast("Payment undone");
      break;
    case "record-payment":
      recordPayment();
      break;
    case "copy-upi":
      await copy(t.dataset.upi);
      break;
    case "upi": {
      try {
        const amount = paymentAmount(),
          member = currentGroup.members.find((m) => m.name === payDraft.to);
        if (currentGroup.currency !== "INR")
          throw Error("UPI supports INR payments.");
        const upiLink = createUpiLink(
          member,
          amount,
          currentGroup.currency,
          "TripSplit: " + currentGroup.name,
        );
        sessionStorage.setItem(
          "upi-pending",
          JSON.stringify({ ...payDraft, amount, groupId: currentGroup.id }),
        );
        document.querySelector("#payment-method").value = "UPI";
        location.href = upiLink;
        document.querySelector("#panel-title").textContent =
          "Confirm your payment";
        document.querySelector("[data-action=record-payment]").textContent =
          "Yes, paid";
      } catch (e) {
        document.querySelector("#payment-error").textContent = e.message;
      }
      break;
    }
    case "share-link":
      await makeLink("summary");
      break;
    case "disable-summary":
      await makeLink("summary", true);
      break;
    case "invite":
      await makeLink("invite");
      break;
    case "disable-invite":
      await makeLink("invite", true);
      break;
    case "share-text":
      await copy(shareText(currentGroup));
      break;
    case "share-image":
      await shareImage(currentGroup);
      break;
    case "share-story":
      await shareImage(currentGroup, true);
      break;
    case "share-pdf":
      window.print();
      break;
    case "csv":
      download(
        currentGroup.name + ".csv",
        csv([currentGroup]),
        "text/csv;charset=utf-8",
      );
      break;
    case "csv-all":
      download("TripSplit.csv", csv(store.groups), "text/csv;charset=utf-8");
      break;
    case "download-all":
      download(
        "TripSplit-backup.json",
        JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            groups: store.groups,
            activity: store.data.activity,
          },
          null,
          2,
        ),
        "application/json",
      );
      break;
    case "save-options": {
      const name = document.querySelector("#option-name").value.trim(),
        dates = document.querySelector("#option-dates").value,
        edit = document.querySelector("#members-edit").checked,
        reminders = document.querySelector("#group-reminders").checked;
      changeGroup("Changed group options", (g) => {
        g.name = name;
        g.dates = dates;
        g.membersCanEdit = edit;
        g.reminders = reminders;
        if (!g.pictureChosen) g.picture = pictureFor(name, g.kind).id;
      });
      navigate(base(), true);
      toast("Group options saved");
      break;
    }
    case "archive":
      changeGroup(
        currentGroup.archived ? "Reopened group" : "Archived group",
        (g) => (g.archived = !g.archived),
      );
      navigate("/groups");
      toast("Group updated");
      break;
    case "open-delete-group": {
      if (!matchMedia("(max-width: 768px)").matches) break;
      const section = overlay.querySelector(".mobile-delete-confirm");
      section.hidden = false;
      t.hidden = true;
      section.querySelector("button").focus({ preventScroll: true });
      section.scrollIntoView({ block: "nearest", behavior: "smooth" });
      break;
    }
    case "cancel-delete-group": {
      const section = overlay.querySelector(".mobile-delete-confirm");
      section.hidden = true;
      const trigger = overlay.querySelector('[data-action="open-delete-group"]');
      trigger.hidden = false;
      trigger.focus({ preventScroll: true });
      break;
    }
    case "toggle-groups-menu": {
      const menu = document.querySelector("#groups-options");
      if (t.getAttribute("aria-expanded") === "true") await closeGroupsMenu();
      else {
        menu.getAnimations().forEach(animation => animation.cancel());
        t.setAttribute("aria-expanded", "true");
        menu.hidden = false;
      }
      break;
    }
    case "delete-group":
      changeGroup("Deleted group for everyone", (g) => (g.deleted = true));
      navigate("/");
      toast("Group deleted for everyone");
      break;
    case "toggle-person":
      changeGroup("Changed participation for " + t.dataset.name, (g) => {
        const m = g.members.find((m) => m.name === t.dataset.name);
        m.active = m.active === false;
      });
      break;
    case "remind": {
      const g = store.group(t.dataset.group) || currentGroup;
      await copy(
        `${t.dataset.from}, a reminder to settle ${g.name}.\n\n${shareText(g)}`,
      );
      toast("Reminder copied. Send it to your friend.");
      break;
    }
    case "repeat-bills":
      addRepeatingBills();
      break;
    case "close-month": {
      const month = filter.month || "2026-12";
      changeGroup("Closed " + month, (g) => {
        g.closedMonths ||= [];
        if (!g.closedMonths.includes(month)) g.closedMonths.push(month);
      });
      toast("Month closed. Its record is kept.");
      break;
    }
    case "restore-activity":
      restoreActivity(t.dataset.id);
      break;
    case "conflict-mine":
      store.resolve(true);
      clearOverlay();
      render();
      break;
    case "conflict-theirs":
      store.resolve(false);
      clearOverlay();
      render();
      break;
    case "change-currency":
      currencyPanel();
      break;
    case "preview-currency":
      previewCurrency();
      break;
    case "save-currency":
      saveCurrency();
      break;
    case "install":
      if (installPrompt && !appInstalled()) {
        const prompt = installPrompt;
        installPrompt = null;
        try {
          await prompt.prompt();
          const choice = await prompt.userChoice;
          if (choice?.outcome === "accepted") rememberInstalled();
        } finally { syncInstallUI(); }
      }
      break;
    case "load-samples": {
      const krabi = await fetch("/app/krabi.json").then((r) => r.json());
      for (const g of seedGroups(krabi)) {
        g.id += "-" + uid().slice(0, 8);
        g.version = 0;
        store.save(g, "Added sample group");
      }
      break;
    }
    case "clear-samples":
      mountOverlay(
        panel(
          "Start fresh",
          `<div class="panel-body stack"><p>Archive the sample groups to keep their records and start with your own groups.</p>${button("Archive sample groups", "archive-samples", true)}</div>`,
        ),
        "clear-samples",
      );
      break;
    case "archive-samples":
      for (const g of store.groups.filter((g) =>
        /^(krabi|flat-402|football|ladakh)-/.test(g.id),
      ))
        store.save({ ...g, archived: true }, "Archived sample group");
      clearOverlay();
      navigate("/groups/new");
      break;
    case "join": {
      const code = path().split("/")[2],
        name = document.querySelector("#join-name").value,
        result = await api("/api/join", { code, name }),
        g = { ...result.group, myRole: "link", myName: name },
        i = store.data.groups.findIndex((x) => x.id === g.id);
      if (i < 0) store.data.groups.push(g);
      else store.data.groups[i] = g;
      store.persist();
      navigate("/g/" + g.id);
      break;
    }
  }
}
function addRepeatingBills() {
  const month = filter.month || today().slice(0, 7);
  if (currentGroup.closedMonths?.includes(month))
    throw Error("This month is closed.");
  const g = structuredClone(currentGroup),
    templates = new Map();
  for (const e of g.expenses.filter((e) => !e.deleted && e.repeats))
    templates.set(e.repeatSource || e.id, e);
  let count = 0;
  for (const [source, e] of templates) {
    if (
      g.expenses.some(
        (n) =>
          !n.deleted &&
          (n.repeatSource || n.id) === source &&
          n.date.startsWith(month),
      )
    )
      continue;
    const day = Math.min(
      Number(e.date.slice(-2)),
      new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate(),
    );
    g.expenses.push({
      ...structuredClone(e),
      id: uid(),
      repeatSource: source,
      date: month + "-" + String(day).padStart(2, "0"),
      version: 1,
    });
    count++;
  }
  if (count) saveGroup(g, "Added " + count + " monthly bills");
  toast(
    count ? count + " monthly bills added" : "Monthly bills are already here.",
  );
}
function restoreActivity(id) {
  const a = store.data.activity.find((a) => a.id === id),
    g = structuredClone(store.group(a.groupId));
  for (const field of ["expenses", "payments"]) {
    const before = a.before?.[field] || [],
      after = a.after?.[field] || [];
    for (const changed of after.filter(
      (n) =>
        JSON.stringify(n) !== JSON.stringify(before.find((o) => o.id === n.id)),
    )) {
      const original = before.find((o) => o.id === changed.id),
        i = g[field].findIndex((n) => n.id === changed.id);
      if (original) {
        if (i < 0) g[field].push(original);
        else g[field][i] = original;
      } else if (i >= 0) g[field][i].deleted = true;
    }
    for (const removed of before.filter(
      (o) => !after.some((n) => n.id === o.id),
    ))
      if (!g[field].some((n) => n.id === removed.id)) g[field].push(removed);
  }
  if (a.before && a.before.name !== a.after.name) g.name = a.before.name;
  saveGroup(g, "Restored change: " + a.action);
  toast("Change restored");
}
let currencyPreview;
function currencyPanel() {
  mountOverlay(
    panel(
      "Change settling currency",
      `<div class="panel-body stack"><p>Every expense needs a rate in the new currency. Old amounts stay recorded.</p><label class="field">New currency<select id="new-settling-currency">${Object.keys(
        currencies,
      )
        .map(
          (c) =>
            `<option ${c === currentGroup.currency ? "selected" : ""}>${c}</option>`,
        )
        .join(
          "",
        )}</select></label>${[...new Set(currentGroup.expenses.map((e) => e.currency))].map((c) => `<label class="row"><span class="grow">1 ${c} in the new currency</span><input inputmode="decimal" data-rate-currency="${c}" style="width:120px" value="1"></label>`).join("")}<label class="row"><span class="grow">1 ${currentGroup.currency} for past payments</span><input id="payment-conversion-rate" style="width:120px" inputmode="decimal" value="1"></label><div id="currency-preview"></div></div><footer class="panel-foot">${button("Preview changes", "preview-currency", true)}${button("Save currency", "save-currency", false, "disabled")}</footer>`,
    ),
    "currency",
  );
}
function previewCurrency() {
  const currency = document.querySelector("#new-settling-currency").value,
    g = structuredClone(currentGroup),
    rates = Object.fromEntries(
      [...document.querySelectorAll("[data-rate-currency]")].map((el) => [
        el.dataset.rateCurrency,
        ratio(el.value),
      ]),
    );
  for (const e of g.expenses) {
    const rate =
        e.currency === currency ? { n: "1", d: "1" } : rates[e.currency],
      amount = convert(e.amount, e.currency, currency, rate);
    e.payers = allocate(amount, e.payers);
    e.shares = allocate(amount, e.shares);
    e.settled = amount;
    e.rate = rate;
  }
  const paymentRate = ratio(
    document.querySelector("#payment-conversion-rate").value,
  );
  g.paymentConversionRate = paymentRate;
  for (const p of g.payments)
    p.amount = convert(p.amount, g.currency, currency, paymentRate);
  g.currency = currency;
  g.rates = {};
  currencyPreview = g;
  document.querySelector("#currency-preview").innerHTML =
    `<h3>What will change</h3>${activeExpenses(g)
      .map(
        (e) =>
          `<div class="split-row"><span class="grow">${esc(e.title)}</span><strong>${format(e.settled, currency)}</strong></div>`,
      )
      .join(
        "",
      )}<p class="muted" style="margin-top:16px">Balances: ${Object.entries(
      balances(g).net,
    )
      .map(([n, a]) => esc(n) + " " + format(a, currency, true))
      .join(" · ")}</p>`;
  document.querySelector("[data-action=save-currency]").disabled = false;
}
function saveCurrency() {
  if (!currencyPreview) throw Error("Preview the new amounts first.");
  saveGroup(
    currencyPreview,
    "Changed settling currency to " + currencyPreview.currency,
  );
  currencyPreview = null;
  navigate(base(), true);
}
function authPage() {
  const error = new URLSearchParams(location.search).get("error");
  return `<main id="main" class="auth-page"><img class="hero-image" src="/images/jetty.jpg" alt=""><div class="auth-content"><a class="logo" href="/signin">TripSplit</a><h1>Shared expenses,<br>settled simply.</h1><p class="muted">Add what you spent. TripSplit works out who pays whom, in as few payments as it can.</p><a href="/api/auth/google" data-external class="btn google-signin">Continue with Google</a>${error ? '<p class="negative" role="alert">' + (error === "google_not_configured" ? "Google sign-in needs server configuration. Set the Google client ID, client secret and public URL." : "Google sign-in could not finish. Please try again.") + "</p>" : ""}<button class="btn wide" data-action="guest">Try without an account</button></div></main>`;
}
let tourStep = 0;
function showNamePrompt() {
  mountOverlay(
    '<section class="onboarding-name" role="dialog" aria-modal="true" aria-labelledby="name-title"><span class="onboarding-eyebrow">WELCOME TO TRIPSPLIT</span><h2 id="name-title">What should we call you?</h2><p>Before we show you around, tell us your name so we can make this feel a little more like you.</p><form id="onboarding-name-form"><label for="onboarding-name">Your name</label><input id="onboarding-name" name="name" maxlength="80" required autocomplete="given-name" value="' +
      esc(store.data.profile.name === "Guest" ? "" : store.data.profile.name) +
      '"><div class="row"><button class="btn primary" type="submit">Let&#39;s get started</button><small>You can change this later in Settings.</small></div></form></section>',
    "onboarding-name",
  );
  overlay.querySelector(".scrim").classList.add("onboarding-scrim");
}
function showTour() {
  document
    .querySelectorAll(".tour-highlight")
    .forEach((el) => el.classList.remove("tour-highlight"));
  const mobileTour = matchMedia("(max-width: 768px)").matches;
  const steps = mobileTour ? [
    {
      label: "Home",
      title: "Your shared spending, at a glance",
      text: "See your balances and groups here. Create a group to start sharing expenses with your people.",
      target: '.mobile-nav a[href="/"]',
      icon: "home",
    },
    {
      label: "Groups",
      title: "Start with a group",
      text: "Open Groups to find your trips, flats and events, or create a new group. People and dates can come later.",
      target: '.mobile-nav a[href="/groups"]',
      icon: "groups",
    },
    {
      label: "Activity",
      title: "Keep up with shared expenses",
      text: "See recent expenses across your groups. Open a group to review who paid, how bills are split and what is left to settle.",
      target: '.mobile-nav a[href="/activity"]',
      icon: "clock",
    },
    {
      label: "More",
      title: "Make TripSplit yours",
      text: "Open More to update your profile, change the theme or download your data. Your settings are all in one place.",
      target: '.mobile-nav a[href="/settings"]',
      icon: "menu",
    },
  ] : [
    {
      label: "Home",
      title: "Your shared spending, at a glance",
      text: "See what you owe and what is coming back to you. Your balance updates as expenses and payments are added.",
      target: '.sidebar .side-link[href="/"]',
      icon: "home",
    },
    {
      label: "Groups",
      title: "Start with a group",
      text: "Create a Trip, Flat / Home, or Event. Add people by name and choose the currency you will settle in.",
      target: '.side-groups a[href="/groups/new"]',
      icon: "groups",
    },
    {
      label: "Expenses & settlements",
      title: "Add a bill. Leave the maths to us.",
      text: "Inside a group, add an expense, choose who paid and adjust each share. Then use Settle up to see who pays whom in fewer transfers.",
      target: '.sidebar a[href="/groups"]',
      icon: "check",
    },
    {
      label: "Your profile",
      title: "Make TripSplit yours",
      text: "Add your photo, change your name or theme, and download your data in Settings. Your changes are saved on this device, even without signal.",
      target: ".account a",
      icon: "settings",
    },
  ];
  const step = steps[tourStep];
  let target = document.querySelector(step.target);
  if (!target?.getClientRects().length)
    target =
      document.querySelector(
        tourStep === 0 ? '.mobile-nav a[href="/"]' : ".mobile-nav",
      ) || document.querySelector(".hero");
  const rect = target?.getBoundingClientRect() || {
    left: 24,
    top: 24,
    width: 200,
    height: 50,
    right: 224,
    bottom: 74,
  };
  mountOverlay(
    '<div class="tour-spotlight" aria-hidden="true"></div><section class="tour-card" role="dialog" aria-modal="true" aria-labelledby="tour-title"><div class="tour-progress" aria-label="Tour progress">' +
      steps
        .map(
          (_, i) =>
            '<span class="' + (i <= tourStep ? "complete" : "") + '"></span>',
        )
        .join("") +
      '</div><div class="tour-label"><span class="tour-icon">' +
      icon(step.icon) +
      "</span><strong>" +
      step.label +
      '</strong><span class="muted">Step ' +
      (tourStep + 1) +
      ' of 4</span></div><h2 id="tour-title">' +
      step.title +
      "</h2><p>" +
      step.text +
      "</p><footer>" +
      button("Skip tour", "tour-finish") +
      '<div class="row">' +
      (tourStep ? button("Back", "tour-back") : "") +
      button(
        tourStep === 3 ? "Start using TripSplit" : "Next",
        tourStep === 3 ? "tour-finish" : "tour-next",
        true,
      ) +
      "</div></footer></section>",
    "tour",
  );
  overlay.querySelector(".scrim").classList.add("tour-scrim");
  const spot = overlay.querySelector(".tour-spotlight"),
    card = overlay.querySelector(".tour-card");
  if (mobileTour) {
    card.dataset.mobileTarget = step.target;
    positionMobileTour();
    document.fonts.ready.then(positionMobileTour);
    return;
  }
  Object.assign(spot.style, {
    left: Math.max(4, rect.left - 5) + "px",
    top: Math.max(4, rect.top - 5) + "px",
    width: Math.min(innerWidth - 8, rect.width + 10) + "px",
    height: Math.min(innerHeight - 8, rect.height + 10) + "px",
  });
  const width = Math.min(470, innerWidth - 32),
    height = card.getBoundingClientRect().height;
  let left = rect.right + 24,
    top = Math.max(20, rect.top);
  if (left + width > innerWidth - 16) {
    left = Math.max(16, Math.min(rect.left, innerWidth - width - 16));
    top = rect.bottom + 22;
  }
  if (top + height > innerHeight - 16)
    top = Math.max(16, rect.top - height - 22);
  Object.assign(card.style, {
    width: width + "px",
    left: left + "px",
    top: Math.min(top, innerHeight - height - 16) + "px",
  });
}

function positionMobileTour() {
  if (panelKey !== "tour" || !matchMedia("(max-width: 768px)").matches) return;
  const card = overlay.querySelector(".tour-card"),
    spot = overlay.querySelector(".tour-spotlight"),
    target = card?.dataset.mobileTarget && document.querySelector(card.dataset.mobileTarget);
  if (!target || !spot) return;
  const viewport = window.visualViewport,
    viewportTop = viewport?.offsetTop || 0,
    viewportLeft = viewport?.offsetLeft || 0,
    viewportHeight = viewport?.height || innerHeight,
    viewportWidth = viewport?.width || innerWidth,
    bottom = viewportTop + viewportHeight,
    rect = target.getBoundingClientRect(),
    width = Math.min(420, viewportWidth - 32),
    visible = rect.top < bottom - 8 && rect.bottom > viewportTop;
  spot.hidden = !visible;
  overlay.querySelector(".tour-scrim")?.classList.toggle("mobile-tour-keyboard", !visible);
  const left = Math.max(viewportLeft + 4, rect.left - 4),
    right = Math.min(viewportLeft + viewportWidth - 4, rect.right + 4),
    top = Math.max(viewportTop + 4, rect.top - 4),
    spotBottom = Math.min(bottom - 4, rect.bottom + 4),
    cardBottom = visible ? top - 12 : bottom - 16;
  Object.assign(spot.style, { left: left + "px", top: top + "px", width: Math.max(0, right - left) + "px", height: Math.max(0, spotBottom - top) + "px" });
  Object.assign(card.style, {
    width: width + "px",
    left: viewportLeft + (viewportWidth - width) / 2 + "px",
    maxHeight: Math.max(1, cardBottom - viewportTop - 16) + "px",
  });
  card.style.top = Math.max(viewportTop + 16, cardBottom - card.getBoundingClientRect().height) + "px";
}

window.visualViewport?.addEventListener("resize", positionMobileTour);
window.visualViewport?.addEventListener("scroll", positionMobileTour);
document.addEventListener("submit", async (e) => {
  if (e.target.id !== "onboarding-name-form") return;
  e.preventDefault();
  const name = document.querySelector("#onboarding-name").value.trim();
  if (!name) {
    document.querySelector("#onboarding-name").focus();
    return;
  }
  store.data.profileDirty = true;
  store.profile({ name, nameConfirmed: true });
  if (localStorage.getItem("tripsplit-authenticated") && navigator.onLine) {
    try {
      await api("/api/auth/profile", store.data.profile);
      store.data.profileDirty = false;
      store.persist();
    } catch {
      toast("Your name is saved here and will sync when connected.");
    }
  }
  tourStep = 0;
  showTour();
});
window.addEventListener("resize", () => {
  if (panelKey !== "tour") return;
  if (matchMedia("(max-width: 768px)").matches && overlay.querySelector(".tour-card")?.dataset.mobileTarget)
    positionMobileTour();
  else showTour();
});
matchMedia("(max-width: 768px)").addEventListener("change", () => {
  if (store.data && currentGroup && /\/settle\/?$/.test(path()) && panelKey !== "tour") render();
  else if (store.data && path() === "/activity") render();
  else if (store.data && path() === "/" && !overlay.innerHTML) render();
});
async function leaveAccount(deleting = false) {
  await store.sync();
  if (store.data.queue.length)
    throw Error(
      "Reconnect and sync your saved changes before " +
        (deleting ? "deleting your account." : "signing out."),
    );
  if (!deleting && localStorage.getItem("tripsplit-authenticated"))
    await api("/api/auth/profile", store.data.profile);
  await api(deleting ? "/api/auth/delete" : "/api/auth/logout", {});
  await store.durable;
  store.suspended = true;
  localStorage.setItem("tripsplit-account-reset", String(Date.now()));
  store.db?.close();
  localStorage.removeItem("tripsplit-v1");
  localStorage.removeItem("tripsplit-guest");
  localStorage.removeItem("tripsplit-authenticated");
  localStorage.removeItem("tripsplit-demo");
  for (const key of Object.keys(localStorage))
    if (key.startsWith("draft:")) localStorage.removeItem(key);
  await new Promise((resolve, reject) => {
    const r = indexedDB.deleteDatabase("tripsplit");
    r.onsuccess = resolve;
    r.onerror = () => reject(r.error);
    r.onblocked = () =>
      reject(
        Error("Close other TripSplit tabs to finish clearing this device."),
      );
  });
  location.replace("/signin");
}
async function renderExternal(type, code) {
  const key = type + code;
  app.innerHTML = `<main class="auth-page" id="main"><div class="auth-content"><h1>Opening ${type === "j" ? "your invite" : "the summary"}…</h1></div></main>`;
  try {
    let data = navigator.onLine ? null : externalCache.get(key);
    if (!data) {
      const r = await fetch("/api/links/" + encodeURIComponent(code));
      data = await r.json();
      if (!r.ok) throw Error(data.error);
      externalCache.set(key, data);
    }
    if (path() !== "/" + type + "/" + code) return;
    if (data.type !== (type === "j" ? "invite" : "summary"))
      throw Error("This link is off");
    const g = data.group;
    if (type === "j") {
      app.innerHTML = `<main id="main" class="auth-page"><img class="hero-image" src="/images/${g.picture}${theme === "light" ? "_day" : ""}.jpg" alt=""><div class="auth-content"><a class="logo" href="/">TripSplit</a><h1>You’re invited to ${esc(g.name)}</h1><p class="muted">Pick your name. Everything you’ve already shared stays with you.</p><div class="field" style="margin-top:28px"><label for="join-name">Who are you?</label><select id="join-name">${g.members
        .filter((m) => !m.claimed && m.name !== "You")
        .map((m) => `<option>${esc(m.name)}</option>`)
        .join(
          "",
        )}</select></div>${button("Join " + esc(g.name), "join", true)}${link("Go home", "/", "btn")}</div></main>`;
    } else {
      const b = data.balances || balances(g),
        plan = data.plan || simplify(b.net);
      app.innerHTML = `<main class="auth-page" id="main" style="display:block"><div class="summary-page"><div class="row between"><a class="logo" href="/">TripSplit</a><span class="muted">Shared summary · read only</span></div><h1>${esc(g.name)}</h1><p>${esc(g.dates || "")} · ${g.memberCount || g.members.length} people shared ${format(b.total, g.currency)}</p><section style="margin-top:40px"><h2>Settle in ${plan.length} payments</h2>${plan.map((p) => `<div class="payment-row"><span class="grow">${esc(p.from)} pays ${esc(p.to)}</span><strong>${format(p.amount, g.currency)}</strong></div>`).join("") || "<p>All settled</p>"}</section>${
        data.options.people
          ? `<section class="recent"><h2>Who spent what</h2>${Object.entries(
              b.net,
            )
              .map(
                ([n, a]) =>
                  `<div class="settle-row"><span class="grow">${esc(n)}</span><span>${format(b.paid[n], g.currency)} paid · ${format(b.share[n], g.currency)} share</span><strong>${format(a, g.currency, true)}</strong></div>`,
              )
              .join("")}</section>`
          : ""
      }${
        data.options.expenses
          ? `<section class="recent"><h2>Every expense</h2>${activeExpenses(g)
              .map(
                (e) =>
                  `<div class="settle-row"><span class="grow">${esc(e.title)}<small>${esc(e.date)}</small></span><strong>${format(e.settled, g.currency)}</strong></div>`,
              )
              .join("")}</section>`
          : ""
      }</div></main>`;
    }
  } catch {
    app.innerHTML = `<main class="auth-page" id="main"><div class="auth-content"><h1>${navigator.onLine ? "This link is off" : "No signal"}</h1><p class="muted">${navigator.onLine ? "Ask the person who sent it for a new one." : "Reconnect to open this shared link."}</p>${link("Go to TripSplit", "/", "btn primary")}</div></main>`;
  }
}
document.addEventListener("click", (e) => {
  const card = e.target.closest("[data-select-group]");
  if (card && groupSelection) {
    e.preventDefault();
    if (card.getAttribute("aria-disabled") !== "true") {
      const id = card.dataset.selectGroup;
      groupSelection.has(id)
        ? groupSelection.delete(id)
        : groupSelection.add(id);
      render();
    }
    return;
  }

  const dateField = e.target.closest("input[type=date],input[type=month]");
  if (dateField) {
    try {
      dateField.showPicker?.();
    } catch {}
  }
  const person = e.target.closest("[data-person]");
  if (person) {
    e.preventDefault();
    const input = document.querySelector("#group-people");
    input.value = acceptPerson(input.value, person.dataset.person);
    newDraft.people = input.value;
    input.focus();
    showPeopleSuggestions();
    return;
  }
  const a = e.target.closest("a[href]");
  if (
    a &&
    a.origin === location.origin &&
    !a.hasAttribute("data-external") &&
    !a.download &&
    !a.target &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.shiftKey &&
    e.button === 0
  ) {
    e.preventDefault();
    if (a.pathname.split("/")[2] !== path().split("/")[2]) filter = {};
    if (matchMedia("(max-width: 768px)").matches && a.closest(".mobile-groups-menu"))
      closeGroupsMenu().then(() => navigate(a.pathname + a.search));
    else navigate(a.pathname + a.search);
    return;
  }
  const t = e.target.closest("[data-action]");
  if (t) {
    e.preventDefault();
    Promise.resolve(action(t.dataset.action, t)).catch(showError);
  }
});
document.addEventListener("submit", async (e) => {
  try {
    const form = e.target;
    if (
      ![
        "new-group-form",
        "quick-add",
        "add-person",
        "profile-form",
        "signin-form",
      ].includes(form.id)
    )
      return;
    e.preventDefault();
    const data = new FormData(form);
    if (form.id === "new-group-form") {
      // Some software keyboards submit the form for Done without a keydown.
      if (matchMedia("(max-width: 768px)").matches && document.activeElement?.id === "group-people") {
        finishMobilePeople(document.activeElement);
        return;
      }
      const names = [
          "You",
          ...String(data.get("people") || "")
            .split(",")
            .map((n) => n.trim())
            .filter(Boolean),
        ],
        name = String(data.get("name")).trim(),
        kind = newDraft.kind,
        start = data.get("start"),
        end = data.get("end");
      if (kind === "trip" && start && end && end < start)
        throw Error("End date must come after the start date.");
      const g = {
        id: uid(),
        name,
        kind,
        currency: data.get("currency"),
        lastCurrency: data.get("currency"),
        picture: groupPicture({ ...newDraft, name }),
        pictureChosen: newDraft.pictureChosen,
        photo: newDraft.photo,
        dates:
          kind === "home"
            ? "Every month"
            : start
              ? end
                ? start + " to " + end
                : start
              : kind === "evening"
                ? "One evening"
                : "Dates to come",
        members: names.map((name, i) => ({
          name,
          role: i ? "member" : "owner",
          active: true,
          upi: i ? "" : store.data.profile.upi || "",
        })),
        expenses: [],
        payments: [],
        initialMonth:
          kind === "home" ? start || today().slice(0, 7) : undefined,
        closedMonths: [],
        version: 0,
      };
      store.save(g, "Created " + name);
      newDraft = {
        name: "",
        kind: "trip",
        currency: store.data.profile.currency || "INR",
        pictureChosen: false,
      };
      navigate("/g/" + g.id);
      clearToast();
    }
    if (form.id === "quick-add") {
      const g = store.groups.find((g) => !g.archived) || store.groups[0];
      if (!g) throw Error("Create a group first.");
      localStorage.setItem(
        "draft:" + g.id,
        JSON.stringify({
          text: String(data.get("line")),
          mode: "Shares",
          manual: {},
          values: {},
          date: today(),
          note: "",
          repeats: false,
          multi: false,
          payValues: {},
        }),
      );
      navigate("/g/" + g.id + "/add");
    }
    if (form.id === "add-person") {
      const name = String(data.get("name")).trim();
      if (!name) throw Error("Enter a name.");
      changeGroup("Added " + name, (g) =>
        g.members.push({ name, role: "member", active: true, upi: "" }),
      );
      toast(name + " added");
    }
    if (form.id === "profile-form") {
      const name = String(data.get("name")).trim(),
        upi = String(data.get("upi")).trim();
      if (upi && !/^[\w.\-]{2,}@[\w.\-]{2,}$/.test(upi))
        throw Error("Enter a valid UPI ID, such as name@bank.");
      store.profile({ name, upi });
      if (localStorage.getItem("tripsplit-authenticated"))
        await api("/api/auth/profile", store.data.profile);
      for (const g of store.groups.filter(
        (g) => !g.myRole || g.myRole === "owner",
      )) {
        const n = structuredClone(g);
        const m = n.members.find((m) => m.name === "You");
        if (m) m.upi = upi;
        store.save(n, "Updated your UPI ID");
      }
      toast("Your details are saved");
    }
    if (form.id === "signin-form") {
      try {
        await api("/api/auth/request", { email: data.get("email") });
        navigate("/signin/sent");
      } catch (error) {
        document.querySelector("#signin-error").textContent = error.message;
      }
    }
  } catch (error) {
    showError(error);
  }
});
document.addEventListener("input", (e) => {
  const t = e.target;
  if (t.id === "group-name") {
    newDraft.name = t.value;
    const id = groupPicture(newDraft),
      match = pictureFor(newDraft.name, newDraft.kind),
      p = PICTURES.find((p) => p.id === id),
      preview = document.querySelector("#new-picture-preview");
    preview.querySelector("img").src =
      newDraft.photo ||
      "/images/" + id + (theme === "light" ? "_day" : "") + ".jpg";
    preview.querySelector("h2").textContent = t.value || "Your group";
    document.querySelector("#picture-label").textContent = p.label;
    document.querySelector("#picture-reason").textContent =
      newDraft.pictureChosen
        ? "You chose this. It won’t change if you edit the name."
        : match.matched
          ? "Picked from the name."
          : "No match for this name, so this is a general picture.";
    document.querySelector("#create-group").textContent =
      "Create " + (t.value.trim() || "group");
    document.querySelector("#create-group").disabled = !t.value.trim();
  }
  if (t.id === "group-people") {
    if (!e.isComposing && !mobilePeopleComposing.has(t)) normalizeMobilePeople(t, e);
    newDraft.people = t.value;
    showPeopleSuggestions();
  }
  if (t.id === "expense-search") {
    filter.q = t.value;
    const selection = t.selectionStart;
    render();
    const next = document.querySelector("#expense-search");
    next.focus();
    try {
      next.setSelectionRange(selection, selection);
    } catch {}
  }
  if (t.id === "global-search")
    document.querySelector("#global-results").innerHTML = searchResults(
      t.value,
    );
  if (t.matches("[data-rate-currency],#payment-conversion-rate")) {
    currencyPreview = null;
    const save = document.querySelector("[data-action=save-currency]");
    if (save) save.disabled = true;
  }
});
document.addEventListener("change", (e) => {
  const t = e.target;
  if (t.id === "payer-filter") filter.payer = t.value;
  if (t.id === "category-filter") filter.category = t.value;
  if (t.id === "sort-filter") filter.sort = t.value;
  if (t.id === "month-select") filter.month = t.value;
  if (
    ["payer-filter", "category-filter", "sort-filter", "month-select"].includes(
      t.id,
    )
  )
    render();
  if (t.id === "usual-currency") store.profile({ currency: t.value });
  if (t.id === "group-currency") newDraft.currency = t.value;
  if (t.id === "starts-on") newDraft.start = t.value;
  if (t.id === "ends-on") newDraft.end = t.value;
  if (t.id === "new-settling-currency") {
    currencyPreview = null;
    document.querySelector("[data-action=save-currency]").disabled = true;
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && document.querySelector('[data-action="toggle-groups-menu"][aria-expanded="true"]')) {
    e.preventDefault();
    closeGroupsMenu();
    document.querySelector('[data-action="toggle-groups-menu"]')?.focus();
    return;
  }
  if (
    groupSelection &&
    e.key === " " &&
    e.target.matches("[data-select-group]")
  ) {
    e.preventDefault();
    e.target.click();
    return;
  }
  if (groupSelection && e.key === "Escape" && !overlay.innerHTML) {
    e.preventDefault();
    groupSelection = null;
    render();
    return;
  }

  if (
    e.target.id === "group-people" &&
    !e.isComposing &&
    (e.key === " " || e.key === "Enter")
  ) {
    e.preventDefault();
    e.stopPropagation();
    if (e.key === " ") {
      e.target.value = finishPerson(e.target.value);
      newDraft.people = e.target.value;
      showPeopleSuggestions();
    } else {
      e.target.value = parsePeople(e.target.value).join(", ");
      newDraft.people = e.target.value;
      const list = document.querySelector("#people-suggestions");
      if (list) list.hidden = true;
      e.target.setAttribute("aria-expanded", "false");
      e.target.blur();
    }
    return;
  }

  if (e.defaultPrevented) return;
  if (e.key === "Escape" && overlay.innerHTML && !store.conflict) {
    closePanel();
    return;
  }
  if (
    /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) ||
    e.metaKey ||
    e.ctrlKey ||
    e.altKey
  )
    return;
  if (e.key.toLowerCase() === "n") {
    e.preventDefault();
    navigate(currentGroup ? base() + "/add" : "/add");
  }
  if (e.key === "/") {
    e.preventDefault();
    navigate("/search");
  }
});
window.addEventListener("popstate", () => {
  panelKey = "";
  editor = null;
  if (!overlay.innerHTML && updateMobileHome(() => homePage(store, theme))) return;
  render();
});
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  if (standaloneApp()) return;
  // A new browser offer confirms eligibility again after an uninstall.
  installedOnDevice = false;
  try { localStorage.removeItem("tripsplit-installed"); } catch {}
  installPrompt = e;
  syncInstallUI();
});
window.addEventListener("appinstalled", () => { rememberInstalled(); syncInstallUI(); });
window.addEventListener("storage", e => { if (e.key === "tripsplit-installed") syncInstallUI(); });
matchMedia("(display-mode: standalone)").addEventListener("change", () => { appInstalled(); syncInstallUI(); });
initMobileHome(navigate);
appInstalled();
window.addEventListener("offline", render);
window.addEventListener("online", () => {
  externalCache.clear();
  render();
});
window.addEventListener("focus", () => {
  if (
    sessionStorage.getItem("upi-pending") &&
    currentGroup &&
    path().includes("/pay")
  ) {
    panelKey = "";
    render();
  }
});
matchMedia("(prefers-color-scheme:dark)").addEventListener("change", () => {
  if (store.data?.profile.theme === "system") {
    panelKey = "";
    render();
  }
});
store.addEventListener("change", render);
store.addEventListener("sync", () => {
  if (matchMedia("(max-width: 768px)").matches && path() === "/" && !overlay.innerHTML && !store.data.queue.length) {
    applyTheme();
    if (updateMobileHome(() => homePage(store, theme), { animate: false })) {
      if (navigator.onLine) document.querySelector(".offline")?.remove();
      return;
    }
  }
  const old = currentGroup?.version,
    latest = currentGroup && store.group(currentGroup.id);
  if (!overlay.innerHTML || old !== latest?.version) render();
  else {
    const bar = document.querySelector(".offline");
    if (bar && !store.data.queue.length && navigator.onLine) bar.remove();
  }
});
store.addEventListener("conflict", renderConflict);
store.addEventListener("syncerror", () =>
  toast("Saved on this device. " + store.lastError),
);
try {
  const session = await fetch("/api/auth/session")
    .then((r) => r.json())
    .catch(() => ({
      authenticated: localStorage.getItem("tripsplit-authenticated") === "1",
    }));
  if (
    !session.authenticated &&
    !localStorage.getItem("tripsplit-guest") &&
    !/^\/(s|j)\//.test(path())
  ) {
    store.data = { profile: { theme: "dark" } };
    history.replaceState({}, "", "/signin" + location.search);
    app.innerHTML = authPage();
  } else {
    await store.init();
    if (session.authenticated) {
      localStorage.setItem("tripsplit-authenticated", "1");
      store.data.profile = { ...store.data.profile, ...session.profile };
      store.persist();
    }

    render();
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    setInterval(() => {
      if (!document.hidden) store.sync();
    }, 15000);
    if (
      !store.data.profile.tourCompleted &&
      !localStorage.getItem("tripsplit-demo") &&
      !/^\/(s|j)\//.test(path())
    )
      store.data.profile.nameConfirmed ? showTour() : showNamePrompt();
  }
} catch (e) {
  app.innerHTML = `<main class="auth-page"><div class="auth-content"><h1>That didn’t load</h1><p>${esc(e.message)}</p><a class="btn primary" href="/">Try again</a></div></main>`;
}

function normalizeMobilePeople(input, event) {
  if (!matchMedia("(max-width: 768px)").matches || event?.inputType?.startsWith("delete")) return;
  const caret = input.selectionStart ?? input.value.length;
  const prefix = input.value.slice(0, caret);
  if (!/\s$/.test(prefix) || !prefix.trim()) return;
  const normalized = finishPerson(prefix);
  input.value = normalized + input.value.slice(caret);
  input.setSelectionRange(normalized.length, normalized.length);
}
function finishMobilePeople(input) {
  if (!input) return;
  input.value = parsePeople(input.value).join(", ");
  newDraft.people = input.value;
  const list = document.querySelector("#people-suggestions");
  if (list) list.hidden = true;
  input.setAttribute("aria-expanded", "false");
  input.blur();
}
document.addEventListener("compositionstart", e => {
  if (e.target.id === "group-people" && matchMedia("(max-width: 768px)").matches)
    mobilePeopleComposing.add(e.target);
});
document.addEventListener("compositionend", e => {
  if (!mobilePeopleComposing.has(e.target)) return;
  mobilePeopleComposing.delete(e.target);
  normalizeMobilePeople(e.target, e);
  newDraft.people = e.target.value;
  showPeopleSuggestions();
});
document.addEventListener("beforeinput", e => {
  if (e.target.id === "group-people" && matchMedia("(max-width: 768px)").matches && !e.isComposing && ["insertLineBreak", "insertParagraph"].includes(e.inputType)) {
    e.preventDefault();
    finishMobilePeople(e.target);
  }
});
function showPeopleSuggestions() {
  const input = document.querySelector("#group-people"),
    list = document.querySelector("#people-suggestions");
  if (!input || !list) return;
  const names = suggestPeople(input.value, newDraft.suggestions || []);
  list.innerHTML = names
    .map(
      (n) =>
        '<button type="button" role="option" data-person="' +
        esc(n) +
        '">' +
        esc(n) +
        "</button>",
    )
    .join("");
  list.hidden = !names.length;
  input.setAttribute("aria-expanded", String(!!names.length));
}
document.addEventListener("focusin", (e) => {
  if (e.target.id === "group-people") {
    if (matchMedia("(max-width: 768px)").matches) {
      e.target.setAttribute("enterkeyhint", "done");
      e.target.setAttribute("autocapitalize", "words");
      e.target.setAttribute("autocorrect", "off");
    }
    showPeopleSuggestions();
  }
});
document.addEventListener("pointerdown", (e) => {
  const option = e.target.closest("[data-person]");
  if (option) {
    e.preventDefault();
  } else if (!e.target.closest(".people-autocomplete")) {
    const list = document.querySelector("#people-suggestions");
    if (list) {
      list.hidden = true;
      document
        .querySelector("#group-people")
        .setAttribute("aria-expanded", "false");
    }
  }
});
document.addEventListener("keydown", (e) => {
  const input = document.querySelector("#group-people"),
    list = document.querySelector("#people-suggestions");
  if (!input || !list || !e.target.closest(".people-autocomplete")) return;
  if (e.key === "Escape") {
    list.hidden = true;
    input.setAttribute("aria-expanded", "false");
  }
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    const buttons = [...list.querySelectorAll("button")],
      i = buttons.indexOf(document.activeElement);
    buttons[
      (i + (e.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length
    ]?.focus();
  }
  if (e.target.dataset.person && e.key === "Enter") {
    e.preventDefault();
    input.value = acceptPerson(input.value, e.target.dataset.person);
    newDraft.people = input.value;
    input.focus();
    showPeopleSuggestions();
  }
});

document.addEventListener("change", async (e) => {
  if (e.target.id !== "profile-photo-file") return;
  try {
    const file = e.target.files[0];
    if (!file) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 20 * 1024 * 1024
    )
      throw Error("Choose a JPG, PNG or WebP photo up to 20 MB.");
    const image = await createImageBitmap(file, {
        imageOrientation: "from-image",
      }),
      canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext("2d"),
      side = Math.min(image.width, image.height);
    ctx.drawImage(
      image,
      (image.width - side) / 2,
      (image.height - side) / 2,
      side,
      side,
      0,
      0,
      256,
      256,
    );
    image.close();
    store.data.profileDirty = true;
    store.profile({ photo: canvas.toDataURL("image/jpeg", 0.88) });
    if (navigator.onLine && localStorage.getItem("tripsplit-authenticated")) {
      await api("/api/auth/profile", store.data.profile);
      store.data.profileDirty = false;
      store.persist();
    }
    toast("Profile photo saved");
  } catch (error) {
    showError(error);
  }
});
document.addEventListener("click", (e) => {
  const menu = document.querySelector("#download-options");
  if (menu && !e.target.closest(".download-menu")) {
    menu.hidden = true;
    document
      .querySelector("[data-action=download-menu]")
      ?.setAttribute("aria-expanded", "false");
  }
  if (
    e.target.closest("[data-action=csv-all],[data-action=download-all]") &&
    menu
  ) {
    menu.hidden = true;
    document
      .querySelector("[data-action=download-menu]")
      ?.setAttribute("aria-expanded", "false");
  }
});

setInterval(() => {
  const now = new Date();
  for (const element of document.querySelectorAll(".greeting-datetime, .mobile-datetime")) {
    element.textContent = formatGreetingTime(now);
    element.dateTime = now.toISOString();
  }
}, 30000);
