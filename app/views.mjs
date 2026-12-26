import { esc, avatar, button, icon, link, displayDate } from "./ui.mjs";
import { format, currencies } from "./money.mjs";
import { balances, simplify, direct } from "./engine.mjs";
export const self = (g) => g.myName || "You";
export const activeExpenses = (g) => g.expenses.filter((e) => !e.deleted);
export const activePayments = (g) => g.payments.filter((e) => !e.deleted);
export const owing = (v, cur, subject = "You") =>
  `${subject} ${v < 0 ? "owe" : v > 0 ? "get back" : "are settled"}${v ? " " + format(Math.abs(v), cur) : ""}`;
export function picture(g, theme = "dark") {
  const settled =
    g.expenses?.length && !Object.values(balances(g).net).some(Boolean);
  const id = g.picture === "krabi" && settled ? "dawn" : g.picture || "jetty";
  return g.photo || `/images/${id}${theme === "light" ? "_day" : ""}-960.webp`;
}
export function shell(store, body, g, pathname, theme) {
  const groups = store.groups.filter((g) => !g.archived),
    nav = [
      ["home", "Home", "/"],
      ["groups", "Groups", "/groups"],
      ["activity", "Activity", "/activity"],
    ];
  return `<aside class="sidebar"><a class="logo" href="/">TripSplit</a><a href="/search" class="btn search-btn" title="Search (/)">${icon("search")}<span class="nav-text">Search</span></a><nav aria-label="Main navigation">${nav.map(([i, l, p]) => `<a class="side-link ${pathname === p ? "active" : ""}" href="${p}" title="${l}">${icon(i)}<span class="nav-text">${l}</span></a>`).join("")}</nav><p class="side-label">Your groups</p><nav class="side-groups" aria-label="Your groups">${groups.map((n) => `<a class="side-link ${g?.id === n.id ? "active" : ""}" href="/g/${n.id}" title="${esc(n.name)}"><img src="${picture(n, theme)}" width="24" height="24" alt="" loading="lazy"><span class="nav-text">${esc(n.name)}</span></a>`).join("")}<a class="side-link" href="/groups/new" title="New group">${icon("plus")}<span class="nav-text">New group</span></a></nav><div class="account row"><a href="/settings" class="row grow">${avatar("You")}<span class="account-name">${esc(store.data.profile.name)}</span></a><button class="icon-btn" data-action="theme" aria-label="Switch theme">${icon("sun")}</button></div></aside><main id="main" tabindex="-1">${mobileAppHeader()}${!navigator.onLine || store.data.queue.length ? `<div class="offline" role="status">${!navigator.onLine ? "No signal. " : ""}${store.data.queue.length} change${store.data.queue.length === 1 ? "" : "s"} saved here${store.data.queue.length ? " and will send later" : ""}. ${store.lastError ? esc(store.lastError) : "Everything still works."}</div>` : ""}${body}</main>${mobileNavigation(g, pathname)}`;
}
export function groupHeader(g, tab, theme) {
  return `<header class="hero group-hero"><div class="phone-header"><a class="icon-btn" href="/" aria-label="Back">${icon("back")}</a><span class="grow"></span><a class="icon-btn" href="/g/${g.id}/share" aria-label="Share">${icon("share")}</a><a class="icon-btn" href="/g/${g.id}/options" aria-label="Group options">${icon("more")}</a></div><img class="hero-image" src="${picture(g, theme)}" ${g.photo ? "" : `srcset="${picture(g, theme).replace("-960", "-480")} 480w, ${picture(g, theme)} 960w, ${picture(g, theme).replace("-960", "-1600")} 1600w" sizes="(min-width:1200px) calc(100vw - 240px), 100vw"`} alt="" fetchpriority="high"><div class="hero-top"><div class="grow"><h1 class="${g.name.length > 18 ? "long" : ""}">${esc(g.name)}</h1><p>${esc(g.dates || (g.kind === "home" ? "Every month" : g.kind === "evening" ? "One evening" : "A trip"))}, ${g.members.length} people</p></div><div class="hero-actions">${link("Add expense", "/g/" + g.id + "/add", "btn primary")}${link("Share", "/g/" + g.id + "/share", "btn")}<a href="/g/${g.id}/options" class="icon-btn" aria-label="Group options">${icon("more")}</a></div></div><nav class="tabs" aria-label="Group navigation">${[
    ["", "Expenses"],
    ["balances", "Balances"],
    ["settle", "Settle up"],
    ["people", "People"],
  ]
    .map(
      ([t, l]) =>
        `<a href="/g/${g.id}${t ? "/" + t : ""}" class="${tab === t ? "active" : ""}" ${tab === t ? 'aria-current="page"' : ""}>${l}</a>`,
    )
    .join("")}</nav></header>`;
}
export function stats(items) {
  return `<section class="stats" aria-label="At a glance">${items.map(({ label, amount, currency = "INR", note = "", cls = "" }) => `<div class="stat"><p class="muted">${esc(label)}</p><div class="number ${cls}">${format(Math.abs(amount), currency)}</div><small>${esc(note)}</small></div>`).join("")}</section>`;
}
export function groupStats(g) {
  const b = balances(g),
    me = self(g),
    n = b.net[me] || 0,
    incoming = activePayments(g)
      .filter((p) => p.to === me)
      .reduce((s, p) => s + p.amount, 0),
    plan = simplify(b.net),
    counter = plan.find((p) => (n < 0 ? p.from === me : p.to === me));
  return stats([
    {
      label: g.kind === "home" ? "Spent this month" : "Total spent",
      amount: b.total,
      currency: g.currency,
      note: `${activeExpenses(g).length} expenses`,
    },
    {
      label: "Your share",
      amount: b.share[me] || 0,
      currency: g.currency,
      note: b.total
        ? Math.round(((b.share[me] || 0) * 100) / b.total) + "% of the total"
        : "Nothing yet",
    },
    {
      label: "You paid",
      amount: (b.paid[me] || 0) - incoming,
      currency: g.currency,
      note: incoming
        ? "After " + format(incoming, g.currency) + " back"
        : "Before settlements",
    },
    {
      label: n < 0 ? "You owe" : "You get back",
      amount: n,
      currency: g.currency,
      cls: n < 0 ? "negative" : "positive",
      note: counter
        ? n < 0
          ? "To " + counter.to
          : "From " + counter.from
        : "All settled",
    },
  ]);
}
export function expenseRows(
  g,
  expenses = activeExpenses(g),
  includePayments = true,
) {
  const me = self(g),
    rows = [
      ...expenses.map((e) => ({ ...e, isPayment: false })),
      ...(includePayments
        ? activePayments(g).map((p) => ({ ...p, isPayment: true }))
        : []),
    ].sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        g.expenses.findIndex((e) => e.id === b.id) -
          g.expenses.findIndex((e) => e.id === a.id),
    );
  return `<table class="expense-table"><thead><tr><th>Date</th><th>Expense</th><th>Paid by</th><th class="right">Amount</th><th class="right">Your part</th></tr></thead><tbody>${rows
    .map((e) => {
      if (e.isPayment)
        return `<tr><td class="date">${displayDate(e.date)}</td><td><a href="/g/${g.id}/payments" class="expense-name"><span class="category-icon">${icon("check")}</span><span class="expense-title">${esc(e.from)} paid ${esc(e.to === me ? "you" : e.to)} back<small>Payment</small></span></a></td><td class="payer">${avatar(e.from)} ${esc(e.from)}</td><td class="right amount">${format(e.amount, g.currency)}</td><td class="right part muted">to ${esc(e.to === me ? "you" : e.to)}</td></tr>`;
      const effect = (e.payers[me] || 0) - (e.shares[me] || 0),
        part = effect
          ? `you ${effect < 0 ? "owe" : "lent"} ${format(Math.abs(effect), g.currency)}`
          : "not involved",
        payer = Object.keys(e.payers).join(" and ");
      return `<tr><td class="date">${displayDate(e.date)}</td><td><a href="/g/${g.id}/e/${e.id}" class="expense-name"><span class="category-icon">${icon(e.category)}</span><span><span class="expense-title">${esc(e.title)}</span><small class="desktop-sub">${esc(e.category)}</small><small class="mobile-part ${effect < 0 ? "negative" : effect > 0 ? "positive" : "muted"}" style="display:none">${esc(payer)} paid · ${part}</small></span></a></td><td class="payer"><span class="row">${avatar(
        Object.keys(e.payers)[0],
        g.members.findIndex((m) => m.name === Object.keys(e.payers)[0]),
      )}<span>${esc(payer)}</span></span></td><td class="right"><span class="amount">${e.rateEstimate ? "About " : ""}${format(e.settled, g.currency)}</span><small>${e.currency !== g.currency ? format(e.amount, e.currency) : "In " + g.currency}</small></td><td class="right part your-part ${effect < 0 ? "negative" : effect > 0 ? "positive" : "muted"}">${part}</td></tr>`;
    })
    .join("")}</tbody></table>`;
}
export function balanceList(g) {
  const { net } = balances(g),
    max = Math.max(...Object.values(net).map(Math.abs), 1);
  return `<div class="balance-list">${Object.entries(net)
    .sort((a, b) => b[1] - a[1])
    .map(
      ([name, v]) =>
        `<div class="balance-item"><div class="row">${avatar(
          name,
          g.members.findIndex((m) => m.name === name),
        )}<a href="/g/${g.id}/balances/${encodeURIComponent(name)}" class="grow">${esc(name)}</a><small>${v > 0 ? "gets back" : v < 0 ? "owes" : "settled"}</small><span class="amount">${format(Math.abs(v), g.currency)}</span></div><div class="balance-bar"><i class="${v < 0 ? "debt" : ""}" style="width:${Math.round((Math.abs(v) * 42) / max)}%"></i></div></div>`,
    )
    .join("")}</div>`;
}
export function balancePanel(g) {
  const sums = {};
  for (const e of activeExpenses(g))
    sums[e.category] = (sums[e.category] || 0) + e.settled;
  const plan = simplify(balances(g).net);
  return `<aside class="balance-panel"><h2>Balances</h2>${balanceList(g)}${link(`Settle up in ${plan.length} payment${plan.length === 1 ? "" : "s"}`, "/g/" + g.id + "/settle", "btn wide")}<div class="category-list"><h2>Spending by category</h2>${Object.entries(
    sums,
  )
    .sort((a, b) => b[1] - a[1])
    .map(
      ([k, v]) =>
        `<div class="category-row"><span>${esc(k)}</span><progress value="${v}" max="${Math.max(...Object.values(sums))}" aria-label="${esc(k)} spending"></progress><strong>${format(v, g.currency)}</strong></div>`,
    )
    .join("")}</div></aside>`;
}
export function groupPage(g, filter = {}) {
  let expenses = activeExpenses(g).filter(
    (e) =>
      (!filter.q ||
        `${e.title} ${Object.keys(e.payers)} ${format(e.amount, e.currency)}`
          .toLowerCase()
          .includes(filter.q.toLowerCase())) &&
      (!filter.category || e.category === filter.category) &&
      (!filter.payer || filter.payer in e.payers),
  );
  let rows = expenseRows(
    g,
    expenses,
    !filter.q && !filter.category && !filter.payer,
  );
  if (filter.sort === "oldest") {
    const parts = rows.match(/<tr>[\s\S]*?<\/tr>/g);
    if (parts?.length > 1)
      rows = rows.replace(
        /<tbody>[\s\S]*?<\/tbody>/,
        `<tbody>${parts.slice(1).reverse().join("")}</tbody>`,
      );
  }
  return `<div class="content group-content">${groupStats(g)}<div class="columns"><section>${g.kind === "home" ? `<div class="month-bar"><input type="month" id="month-select" aria-label="Month" value="${esc(filter.month || "2026-12")}">${button("Add monthly bills", "repeat-bills")}${button("Close month", "close-month")}</div>${g.closedMonths?.includes(filter.month || "2026-12") ? '<p class="muted">This month is closed. Its record is kept.</p>' : ""}` : ""}<div class="filters"><input type="search" id="expense-search" placeholder="Search ${activeExpenses(g).length} expenses" aria-label="Search expenses" value="${esc(filter.q || "")}"><select id="payer-filter" aria-label="Filter by payer"><option value="">Paid by anyone</option>${g.members.map((m) => `<option value="${esc(m.name)}" ${filter.payer === m.name ? "selected" : ""}>${esc(m.name)}</option>`).join("")}</select><select id="category-filter" aria-label="Filter by category"><option value="">All categories</option>${[...new Set(activeExpenses(g).map((e) => e.category))].map((c) => `<option ${filter.category === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select><select id="sort-filter" aria-label="Sort expenses"><option value="newest">Newest first</option><option value="oldest" ${filter.sort === "oldest" ? "selected" : ""}>Oldest first</option></select></div><div id="expense-results">${expenses.length ? rows + mobileExpenses(g, expenses) + `<div class="mobile-expense-action">${link("Add an expense", "/g/" + g.id + "/add", "btn primary")}</div>` : `<div class="empty"><h2>${activeExpenses(g).length ? "No matching expenses" : "No expenses yet"}</h2><p>${activeExpenses(g).length ? "Try another name or category." : "Add the flights, the villa, or the coffee at the airport."}</p>${link("Add an expense", "/g/" + g.id + "/add", "btn primary")}</div>`}</div>${
    g.kind === "home"
      ? `<div class="recent"><h2>Repeating bills</h2>${
          activeExpenses(g)
            .filter((e) => e.repeats)
            .map(
              (e) =>
                `<div class="settle-row"><span class="grow">${esc(e.title)}<small>Every month on the ${Number(e.date.slice(-2))}</small></span><span class="amount">${format(e.settled, g.currency)}</span></div>`,
            )
            .join("") ||
          '<p class="muted">Turn on “Repeat every month” when adding a bill.</p>'
        }</div>`
      : ""
  }</section>${balancePanel(g)}</div></div>`;
}
export function groupCards(groups, theme, selection = null) {
  return `<div class="group-grid">${groups
    .map((g) => {
      const n = balances(g).net[self(g)] || 0;
      return `<a class="group-card ${selection?.has(g.id) ? "selected-group" : ""}" href="/g/${g.id}" ${selection ? `data-select-group="${g.id}" role="checkbox" aria-checked="${selection.has(g.id)}" ${g.myRole && g.myRole !== "owner" ? 'aria-disabled="true"' : ""}` : ""}>${selection ? `<span class="group-checkbox" aria-hidden="true">${selection.has(g.id) ? icon("check") : ""}</span>` : ""}<img src="${picture(g, theme)}" width="200" height="132" loading="lazy" alt=""><div class="group-card-body"><h3>${esc(g.name)}</h3><p>${esc(g.dates || g.kind)}</p><div class="row between"><span class="muted">${activeExpenses(g).length ? (n < 0 ? "You owe" : n > 0 ? "You get" : "Settled") : "No expenses"}</span><span class="amount ${n < 0 ? "negative" : n > 0 ? "positive" : ""}">${format(Math.abs(n), g.currency)}</span></div></div></a>`;
    })
    .join("")}</div>`;
}
// Hidden mobile surfaces leave the original desktop hierarchy intact.
function mobileAppHeader() {
  return `<header class="mobile-app-header"><a class="mobile-brand" href="/" aria-label="TripSplit home"><span>TripSplit</span></a><div class="mobile-utilities"><a href="/search" aria-label="Search" class="icon-btn">${icon("search")}</a><a href="/activity" aria-label="Notifications and activity" class="icon-btn">${icon("activity")}</a></div></header>`;
}
function mobileNavigation(g, pathname) {
  return `<nav class="mobile-nav" aria-label="Mobile navigation">${[
    ["home", "Home", "/", pathname === "/"],
    ["groups", "Groups", "/groups", pathname.startsWith("/groups") || !!g],
    ["clock", "Activity", "/activity", pathname === "/activity"],
    ["menu", "More", "/settings", pathname === "/settings"],
  ].map(([i, label, href, active]) => `<a href="${href}" class="${active ? "active" : ""}" ${active ? 'aria-current="page"' : ""}>${icon(i)}<span>${label}</span></a>`).join("")}</nav>`;
}
function mobileHome(store, theme, greeting, groups) {
  const requested = new URLSearchParams(location.search).get("view") || "all";
  const index = Math.max(0, ["all", "trips", "flats", "settled"].indexOf(requested));
  const view = ["all", "trips", "flats", "settled"][index];
  const totals = {};
  for (const g of groups) totals[g.currency] = (totals[g.currency] || 0) + (balances(g).net[self(g)] || 0);
  const balance = Object.entries(totals).map(([currency, amount]) => `${amount < 0 ? "You owe" : "You’re owed"} ${format(Math.abs(amount), currency)}`).join(" · ");
  const visible = groups.filter(g => view === "trips" ? g.kind === "trip" : view === "flats" ? g.kind === "home" : view === "settled" ? !Object.values(balances(g).net).some(Boolean) : true);
  return `<section class="mobile-home" aria-label="Your overview"><header class="mobile-greeting"><p>${esc(greeting)}</p><time class="mobile-datetime" datetime="${new Date().toISOString()}">${esc(formatGreetingTime())}</time></header><nav class="mobile-view-switcher" aria-label="Filter groups" data-index="${index}" style="--mobile-tab-index:${index}"><span class="mobile-tab-indicator" aria-hidden="true"></span>${[["all", "All"], ["trips", "Trips"], ["flats", "Flats"], ["settled", "Settled"]].map(([value, label]) => `<a href="/?view=${value}" class="${view === value ? "active" : ""}" ${view === value ? 'aria-current="true"' : ""}>${label}</a>`).join("")}</nav>${groups.length ? `<section class="mobile-balance-card"><span class="mobile-eyebrow">YOUR BALANCE</span><h1>${esc(balance)}</h1><p>Across ${groups.length} open group${groups.length === 1 ? "" : "s"}.</p>${link("Create group", "/groups/new", "btn primary")}</section>` : ""}<div class="mobile-group-results"><div class="mobile-group-content">${!groups.length ? `<article class="mobile-onboarding"><img src="/images/jetty${theme === "light" ? "_day" : ""}.jpg" alt=""><div class="mobile-onboarding-body"><span class="mobile-eyebrow">GOOD COMPANY. CLEAR BALANCES.</span><h1>Create your first group</h1><p>Start with a name. People and dates can come later.</p><div class="mobile-onboarding-actions">${link("Create group", "/groups/new", "btn primary")}${button("Sample trip", "load-samples")}</div>${link("It’s for a flat", "/groups/new?kind=home", "mobile-flat-link")}</div></article>` : `<div class="mobile-groups-heading"><h2>${view === "all" ? "Your groups" : view === "trips" ? "Trips" : view === "flats" ? "Flats" : "Settled groups"}</h2><span>${visible.length}</span></div>${visible.length ? groupCards(visible, theme) : '<div class="mobile-filter-empty"><h2>No groups here yet</h2><p>Try another filter or create a new group.</p></div>'}`}</div></div></section>`;
}
export function homePage(store, theme) {
  const hour = new Date().getHours(),
    salutation =
      hour < 12
        ? "Good morning"
        : hour < 17
          ? "Good afternoon"
          : "Good evening";
  const name = (store.data.profile.name || "").trim().split(/\s+/)[0],
    greeting = salutation + (name ? ", " + name : "");
  const groups = store.groups.filter((g) => !g.archived);
  const mobile = mobileHome(store, theme, greeting, groups);
  if (!groups.length)
    return `${mobile}<header class="hero home-hero"><img class="hero-image" src="/images/jetty${theme === "light" ? "_day" : ""}.jpg" alt=""><p class="personal-greeting">${esc(greeting)}</p><time class="greeting-datetime" datetime="${new Date().toISOString()}">${esc(formatGreetingTime())}</time><h1>Create your first group</h1><p>Start with a name. People and dates can come later.</p></header><div class="content"><div class="empty">${link("Create group", "/groups/new", "btn primary")}<p style="margin-top:24px">${link("It’s for a flat", "/groups/new?kind=home", "link")}</p>${button("Look at a sample trip", "load-samples")}</div></div>`;
  const sums = {};
  for (const g of groups) {
    const n = balances(g).net[self(g)] || 0;
    sums[g.currency] = (sums[g.currency] || 0) + n;
  }
  const headline = Object.entries(sums)
    .map(
      ([c, n]) =>
        `${n < 0 ? "You owe" : "You’re owed"} ${format(Math.abs(n), c)}`,
    )
    .join(" · ");
  const cur = groups[0].currency,
    same = groups.filter((g) => g.currency === cur),
    back = same.reduce(
      (a, g) => a + Math.max(0, balances(g).net[self(g)] || 0),
      0,
    ),
    debt = same.reduce(
      (a, g) => a + Math.max(0, -(balances(g).net[self(g)] || 0)),
      0,
    ),
    share = same.reduce((a, g) => a + (balances(g).share[self(g)] || 0), 0);
  return `${mobile}<header class="hero home-hero"><div class="phone-header home-phone-header"><a class="logo grow" href="/">TripSplit</a><a class="icon-btn" href="/search" aria-label="Search">${icon("search")}</a><a class="icon-btn" href="/settings" aria-label="Your settings">${avatar("You")}</a></div><img class="hero-image" src="${picture(groups[0], theme)}" alt="" fetchpriority="high"><div class="hero-top"><div class="grow"><p class="personal-greeting">${esc(greeting)}</p><time class="greeting-datetime" datetime="${new Date().toISOString()}">${esc(formatGreetingTime())}</time><h1>${Object.entries(
    sums,
  )
    .map(
      ([c, n]) =>
        `<span class="headline-label">${n < 0 ? "You owe" : "You're owed"}</span> <span class="headline-amount">${format(Math.abs(n), c)}</span>`,
    )
    .join(
      " | ",
    )}</h1><p>Your balance across ${groups.length} open groups</p></div></div></header><div class="content home-content">${stats(
    [
      {
        label: "Coming to you",
        amount: back,
        currency: cur,
        note: "Across your groups",
        cls: "positive",
      },
      {
        label: "You owe",
        amount: debt,
        currency: cur,
        note: "Across your groups",
        cls: "negative",
      },
      {
        label: "Your share in December",
        amount: share,
        currency: cur,
        note: `Across ${same.length} groups`,
      },
      {
        label: "Next due",
        amount: groups.some((g) => g.kind === "home") ? 4800000 : 0,
        currency: cur,
        note: groups.some((g) => g.kind === "home")
          ? "Flat 402 rent, 1 January"
          : "Nothing due",
      },
    ],
  )}<div class="columns home-columns"><section><div class="section-head"><h2>Groups</h2></div>${groupCards(groups, theme)}</section><aside><h2 style="margin-bottom:20px">To settle</h2>${
    groups
      .flatMap((g) =>
        simplify(balances(g).net)
          .filter((p) => p.from === self(g) || p.to === self(g))
          .map(
            (p) =>
              `<div class="settle-row"><div class="grow">${p.from === self(g) ? "Pay " + esc(p.to) : esc(p.from) + " owes you"}<small>${esc(g.name)}</small></div><span class="amount">${format(p.amount, g.currency)}</span>${p.from === self(g) ? link("Pay", `/g/${g.id}/pay?from=${encodeURIComponent(p.from)}&to=${encodeURIComponent(p.to)}&amount=${p.amount}`, "btn " + (p.from === self(g) ? "primary" : "")) : button("Remind", "remind", false, `data-from="${esc(p.from)}" data-group="${g.id}"`)}</div>`,
          ),
      )
      .join("") || '<p class="muted">All settled. Nobody owes anything.</p>'
  }</aside></div></div>`;
}
export function balancePage(g, person = self(g)) {
  const b = balances(g),
    n = b.net[person] || 0;
  return `<div class="content"><div class="columns" style="grid-template-columns:280px minmax(0,1fr);margin-top:32px"><section>${balanceList(g)}</section><section><div class="section-head"><h2>${esc(person)} ${n < 0 ? "owe" : "get back"} ${format(Math.abs(n), g.currency)}</h2>${link("Settle up", "/g/" + g.id + "/settle", "btn primary")}</div><div class="balance-detail"><table class="expense-table"><thead><tr><th>Expense</th><th class="right">You paid</th><th class="right">Your share</th><th class="right">Difference</th></tr></thead><tbody>${activeExpenses(
    g,
  )
    .slice()
    .reverse()
    .map(
      (e) =>
        `<tr><td>${link(esc(e.title), "/g/" + g.id + "/e/" + e.id)}</td><td class="right">${e.payers[person] ? format(e.payers[person], g.currency) : ""}</td><td class="right">${e.shares[person] ? format(e.shares[person], g.currency) : ""}</td><td class="right ${(e.payers[person] || 0) - (e.shares[person] || 0) < 0 ? "negative" : "positive"}">${format((e.payers[person] || 0) - (e.shares[person] || 0), g.currency, true)}</td></tr>`,
    )
    .join("")}${activePayments(g)
    .filter((p) => p.from === person || p.to === person)
    .map(
      (p) =>
        `<tr><td>${esc(p.from)} paid ${esc(p.to)} back</td><td></td><td></td><td class="right">${format(p.from === person ? p.amount : -p.amount, g.currency, true)}</td></tr>`,
    )
    .join(
      "",
    )}<tr><td>Total</td><td class="right amount">${format(b.paid[person] || 0, g.currency)}</td><td class="right amount">${format(b.share[person] || 0, g.currency)}</td><td class="right amount">${format(n, g.currency, true)}</td></tr></tbody></table></div></section></div></div>`;
}
export function flow(g, plan) {
  const debt = [...new Set(plan.map((p) => p.from))],
    credit = [...new Set(plan.map((p) => p.to))];
  const pos = (arr, n) =>
    60 + (arr.indexOf(n) * 270) / Math.max(1, arr.length - 1);
  return `<div class="flow sweep" aria-hidden="true"><svg viewBox="0 0 620 390" role="presentation">${plan
    .map((p) => {
      const y1 = pos(debt, p.from),
        y2 = pos(credit, p.to),
        width = Math.max(
          2,
          Math.min(
            38,
            (p.amount * 38) / Math.max(...plan.map((x) => x.amount), 1),
          ),
        );
      return `<path class="${p.from === self(g) ? "mine" : ""}" d="M125 ${y1} C280 ${y1},340 ${y2},495 ${y2}" stroke-width="${width}"/>`;
    })
    .join("")}${debt
    .map(
      (n) =>
        `<text x="0" y="${pos(debt, n) - 10}">${esc(n)}</text><text class="flow-amount" x="0" y="${pos(debt, n) + 13}">${format(
          plan.filter((p) => p.from === n).reduce((a, p) => a + p.amount, 0),
          g.currency,
        )}</text>`,
    )
    .join("")}${credit
    .map(
      (n) =>
        `<text x="510" y="${pos(credit, n) - 10}">${esc(n)}</text><text class="flow-amount" x="510" y="${pos(credit, n) + 13}">${format(
          plan.filter((p) => p.to === n).reduce((a, p) => a + p.amount, 0),
          g.currency,
        )}</text>`,
    )
    .join("")}</svg></div>`;
}
export function settlePage(g, view = "simplified") {
  const net = balances(g).net,
    plan = view === "direct" ? direct(g) : simplify(net);
  if (!plan.length)
    return `<div class="content"><div class="empty settled"><h1>All settled</h1><p style="margin:20px 0 28px">Nobody owes anything in ${esc(g.name)}.</p><div class="row" style="justify-content:center">${link("Share the summary", "/g/" + g.id + "/share", "btn primary")}${button("Archive " + esc(g.name), "archive")}</div></div>${paymentsPage(g, true)}</div>`;
  return `<div class="content"><div class="section-head settle-head" style="margin-top:32px"><h2>${plan.length} ${view === "direct" ? "individual debts" : "payments to settle the group"}</h2><div class="segmented" aria-label="Settlement view"><a class="btn ${view !== "direct" ? "primary" : ""}" href="/g/${g.id}/settle">Simplified</a><a class="btn ${view === "direct" ? "primary" : ""}" href="/g/${g.id}/settle?view=direct">Direct</a></div></div><div class="settle-layout">${flow(g, plan)}<section aria-label="Payments to make">${plan
    .slice()
    .sort((a, b) => (b.from === self(g)) - (a.from === self(g)))
    .map(
      (p) =>
        `<div class="payment-row"><div class="grow">${esc(p.from)} ${p.from === self(g) ? "pay" : "pays"} ${esc(p.to)}<span class="amount">${format(p.amount, g.currency)}</span></div>${link(p.from === self(g) ? "Pay" : "Mark paid", `/g/${g.id}/pay?from=${encodeURIComponent(p.from)}&to=${encodeURIComponent(p.to)}&amount=${p.amount}`, `btn ${p.from === self(g) ? "primary" : ""}`)}</div>`,
    )
    .join(
      "",
    )}<p class="muted" style="margin:20px 0;font-size:14px">${view === "direct" ? "Each pair’s own debts, netted within the pair." : "Payments may go to someone you didn’t share a bill with."}${Object.values(net).filter(Boolean).length > 14 ? " A quick settlement plan." : " The fewest possible payments."}</p>${link("Past payments", "/g/" + g.id + "/payments", "link")}</section></div></div>`;
}
export function paymentsPage(g, embedded = false) {
  return `<section ${embedded ? "" : 'class="content" style="padding-top:32px"'}><div class="section-head"><h2>Past payments</h2>${link("Settle up", "/g/" + g.id + "/settle", "link")}</div>${
    activePayments(g).length
      ? `<table class="expense-table"><thead><tr><th>From</th><th>To</th><th>How</th><th>Date</th><th class="right">Amount</th><th></th></tr></thead><tbody>${activePayments(
          g,
        )
          .slice()
          .reverse()
          .map(
            (p) =>
              `<tr><td>${esc(p.from)}</td><td>${esc(p.to)}</td><td>${esc(p.method)}</td><td class="date">${displayDate(p.date)}</td><td class="right amount">${format(p.amount, g.currency)}</td><td class="right"><button class="link" data-action="undo-payment" data-id="${p.id}">Undo</button></td></tr>`,
          )
          .join("")}</tbody></table>`
      : '<p class="muted">No payments yet. Recorded payments will appear here.</p>'
  }</section>`;
}
export function peoplePage(g) {
  return `<div class="content" style="padding-top:32px"><section class="people-list"><div class="section-head"><h2>${g.members.length} people</h2>${button("Invite people", "invite", true)}</div>${g.members.map((m, i) => `<div class="person-row">${avatar(m.name, i)}<div class="grow">${esc(m.name)}<small>${m.role === "owner" ? "Owner" : m.claimed ? "Joined TripSplit" : "Added by name · no account needed"}${m.active === false ? " · Left out of new expenses" : ""}</small></div>${button(m.active === false ? "Include again" : "Leave out", "toggle-person", false, `data-name="${esc(m.name)}"`)}</div>`).join("")}<form id="add-person" class="row" style="margin-top:24px"><input class="grow" name="name" placeholder="Add someone by name" aria-label="Person’s name" maxlength="80" required><button class="btn primary">Add</button></form><p class="muted" style="margin-top:20px">People can pick their name when they open the invite. Their history stays with them.</p></section></div>`;
}
export function mobileExpenses(g, expenses) {
  let last = "";
  return `<div class="mobile-expenses">${expenses
    .slice()
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        g.expenses.indexOf(b) - g.expenses.indexOf(a),
    )
    .map((e) => {
      const date = e.date,
        day = new Date(date + "T12:00:00"),
        relative =
          date === "2026-12-24"
            ? "Today"
            : date === "2026-12-23"
              ? "Yesterday"
              : day.toLocaleDateString("en-GB", { weekday: "long" }),
        heading =
          date !== last
            ? `<div class="mobile-day"><span>${day.getDate()}</span><small>${relative}</small></div>`
            : "";
      last = date;
      const me = self(g),
        effect = (e.payers[me] || 0) - (e.shares[me] || 0);
      return (
        heading +
        `<a href="/g/${g.id}/e/${e.id}" class="mobile-expense"><span class="grow"><span class="expense-title">${esc(e.title)}</span><small>${esc(Object.keys(e.payers).join(" and "))} paid ${format(e.amount, e.currency)}</small></span><span class="mobile-amount"><strong>${format(e.settled, g.currency)}</strong><small class="${effect < 0 ? "negative" : effect > 0 ? "positive" : "muted"}">${effect ? `you ${effect < 0 ? "owe" : "lent"} ${format(Math.abs(effect), g.currency)}` : "not involved"}</small></span></a>`
      );
    })
    .join("")}</div>`;
}

export function formatGreetingTime(date=new Date()){return date.toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long',year:'numeric'})+' | '+date.toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'});}
export function recentExpensesPage(groups) {
  const entries = groups
    .flatMap((g) => activeExpenses(g).map((e) => ({ g, e })))
    .sort(
      (a, b) =>
        b.e.date.localeCompare(a.e.date) ||
        b.g.expenses.indexOf(b.e) - a.g.expenses.indexOf(a.e),
    );
  if (!entries.length)
    return '<div class="empty"><h2>No expenses yet</h2><p>Expenses you add to your groups will appear here.</p></div>';
  const first = expenseRows(entries[0].g, [], false).split("<tbody>")[0];
  return (
    '<div class="recent-expense-table">' +
    first +
    "<tbody>" +
    entries
      .map(
        ({ g, e }) =>
          expenseRows(g, [e], false).match(/<tbody>([\s\S]*?)<\/tbody>/)[1],
      )
      .join("") +
    "</tbody></table></div>" + mobileRecentExpenses(entries)
  );
}

function mobileRecentExpenses(entries) {
  if (!globalThis.matchMedia?.("(max-width: 768px)").matches) return "";
  return `<div class="mobile-activity-list">${entries.map(({g,e}) => {
    const me = self(g), effect = (e.payers[me] || 0) - (e.shares[me] || 0);
    const status = effect ? `You ${effect < 0 ? "owe" : "lent"} ${format(Math.abs(effect), g.currency)}` : "No balance change";
    return `<a class="mobile-activity-expense" href="/g/${g.id}/e/${e.id}"><span class="category-icon">${icon(e.category)}</span><span class="mobile-activity-title"><strong>${esc(e.title)}</strong><small>${esc(Object.keys(e.payers).join(" and "))} paid &middot; ${esc(g.name)}</small></span><span class="mobile-activity-amount"><strong>${format(e.settled, g.currency)}</strong><small class="${effect < 0 ? "negative" : effect > 0 ? "positive" : "muted"}">${status}</small></span></a>`;
  }).join("")}</div>`;
}
