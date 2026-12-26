import { allocate, integer, convert } from "./money.mjs";
export function balances(group) {
  const net = Object.fromEntries(group.members.map((m) => [m.name, 0])),
    paid = { ...net },
    share = { ...net };
  for (const e of group.expenses.filter((e) => !e.deleted)) {
    for (const [k, v] of Object.entries(e.shares)) {
      integer(v);
      net[k] -= v;
      share[k] += v;
    }
    for (const [k, v] of Object.entries(e.payers)) {
      integer(v);
      net[k] += v;
      paid[k] += v;
    }
  }
  for (const p of group.payments.filter((p) => !p.deleted)) {
    net[p.from] += p.amount;
    net[p.to] -= p.amount;
  }
  if (
    Object.values(net).some((n) => !Number.isSafeInteger(n)) ||
    Object.values(net).reduce((a, b) => a + b, 0) !== 0
  )
    throw Error("Balances must add up to zero");
  return {
    net,
    paid,
    share,
    total: group.expenses
      .filter((e) => !e.deleted)
      .reduce((a, e) => a + e.settled, 0),
  };
}
export function greedy(net) {
  const b = Object.entries(net).map(([name, v], order) => ({ name, v, order })),
    out = [];
  for (;;) {
    const d = b
        .filter((x) => x.v < 0)
        .sort((a, c) => a.v - c.v || a.order - c.order)[0],
      c = b
        .filter((x) => x.v > 0)
        .sort((a, c) => c.v - a.v || a.order - c.order)[0];
    if (!d || !c) return out;
    const amount = Math.min(-d.v, c.v);
    d.v += amount;
    c.v -= amount;
    out.push({ from: d.name, to: c.name, amount });
  }
}
export function simplify(net) {
  if (Object.values(net).reduce((a, b) => a + b, 0) !== 0)
    throw Error("Balances must add up to zero");
  const n = Object.entries(net).filter((x) => x[1] !== 0),
    N = n.length;
  if (N > 14) return greedy(net);
  if (!N) return [];
  const F = 1 << N,
    sum = new Array(F).fill(0),
    dp = new Array(F).fill(0),
    pr = new Array(F).fill(-1);
  for (let m = 1; m < F; m++) {
    for (let i = 0; i < N; i++)
      if ((m >> i) & 1) {
        sum[m] = sum[m ^ (1 << i)] + n[i][1];
        break;
      }
    for (let i = 0; i < N; i++)
      if ((m >> i) & 1) {
        const q = dp[m ^ (1 << i)];
        if (q > dp[m] || pr[m] < 0) {
          dp[m] = q;
          pr[m] = i;
        }
      }
    if (sum[m] === 0) dp[m]++;
  }
  const groups = [];
  let m = F - 1,
    cur = [];
  while (m) {
    if (sum[m] === 0 && cur.length) {
      groups.push(cur);
      cur = [];
    }
    cur.push(pr[m]);
    m ^= 1 << pr[m];
  }
  if (cur.length) groups.push(cur);
  return groups.flatMap((g) =>
    greedy(Object.fromEntries(g.sort((a, b) => a - b).map((i) => n[i]))),
  );
}
// Allocate each debtor's share across actual payers in join order, keeping every unit.
export function direct(group) {
  const pair = {};
  for (const e of group.expenses.filter((e) => !e.deleted)) {
    const rows = group.members.map((m) => m.name).filter((n) => n in e.shares),
      cols = group.members.map((m) => m.name).filter((n) => n in e.payers),
      matrix = {};
    const rowLeft = { ...e.shares },
      colLeft = { ...e.payers };
    for (const a of rows) {
      matrix[a] = {};
      for (const b of cols) {
        const v = Number(
          (BigInt(e.shares[a]) * BigInt(e.payers[b])) / BigInt(e.settled),
        );
        matrix[a][b] = v;
        rowLeft[a] -= v;
        colLeft[b] -= v;
      }
    }
    for (const a of rows)
      for (const b of cols) {
        const v = Math.min(rowLeft[a], colLeft[b]);
        matrix[a][b] += v;
        rowLeft[a] -= v;
        colLeft[b] -= v;
      }
    for (const a of rows)
      for (const b of cols)
        if (a !== b)
          pair[a + ">" + b] = (pair[a + ">" + b] || 0) + matrix[a][b];
  }
  for (const p of group.payments.filter((p) => !p.deleted))
    pair[p.from + ">" + p.to] = (pair[p.from + ">" + p.to] || 0) - p.amount;
  const out = [],
    names = group.members.map((m) => m.name);
  for (let i = 0; i < names.length; i++)
    for (let j = i + 1; j < names.length; j++) {
      const a = names[i],
        b = names[j],
        v = (pair[a + ">" + b] || 0) - (pair[b + ">" + a] || 0);
      if (v)
        out.push({
          from: v > 0 ? a : b,
          to: v > 0 ? b : a,
          amount: Math.abs(v),
        });
    }
  return out;
}
export function validateGroup(g) {
  if (!g || typeof g.name !== "string" || !g.name.trim() || g.name.length > 140)
    throw Error("Enter a group name under 140 characters");
  if (!["trip", "home", "evening"].includes(g.kind))
    throw Error("Invalid group type");
  if (
    !Array.isArray(g.expenses) ||
    !Array.isArray(g.payments) ||
    g.expenses.length > 20000 ||
    g.payments.length > 20000
  )
    throw Error("Invalid group records");
  if (!Array.isArray(g.members) || !g.members.length || g.members.length > 100)
    throw Error("A group needs 1 to 100 people");
  const names = g.members.map((m) => m.name);
  if (
    new Set(names.map((n) => n.toLowerCase())).size !== names.length ||
    names.some(
      (n) =>
        typeof n !== "string" ||
        !n.trim() ||
        n.length > 80 ||
        ["__proto__", "constructor", "prototype"].includes(n),
    )
  )
    throw Error("Use a unique name for each person");
  if (
    new Set(g.expenses.map((e) => e.id)).size !== g.expenses.length ||
    new Set(g.payments.map((p) => p.id)).size !== g.payments.length
  )
    throw Error("Each record needs a unique ID");
  for (const e of g.expenses) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date))
      throw Error("Enter a valid expense date");
    if (e.note && e.note.length > 10000)
      throw Error("Keep notes under 10,000 characters");
    if (!e.title?.trim() || e.title.length > 300)
      throw Error("Enter an expense title");
    integer(e.amount);
    integer(e.settled);
    if (e.amount <= 0 || e.settled <= 0)
      throw Error("Enter an amount above zero");
    for (const obj of [e.payers, e.shares]) {
      if (
        !Object.keys(obj).length ||
        Object.keys(obj).some((k) => !names.includes(k)) ||
        Object.values(obj).some((v) => !Number.isSafeInteger(v) || v < 0) ||
        Object.values(obj).reduce((a, b) => a + b, 0) !== e.settled
      )
        throw Error("Payers and shares must add up exactly");
    }
  }
  for (const p of g.payments) {
    integer(p.amount);
    if (
      p.amount <= 0 ||
      p.from === p.to ||
      !names.includes(p.from) ||
      !names.includes(p.to)
    )
      throw Error("Invalid payment");
  }
  balances(g);
  return true;
}

export function repriceExpense(expense, rate, settlingCurrency) {
  const e = structuredClone(expense),
    settled = convert(e.amount, e.currency, settlingCurrency, rate);
  const weights =
    e.mode === "Equally"
      ? Object.fromEntries(Object.keys(e.shares).map((n) => [n, 1]))
      : e.mode !== "Amounts" && e.weights
        ? e.weights
        : e.sourceShares || e.shares;
  e.payers = allocate(settled, e.sourcePayers || e.payers);
  e.shares = allocate(settled, weights);
  e.settled = settled;
  e.rate = rate;
  e.rateEstimate = false;
  e.version = (e.version || 0) + 1;
  return e;
}
