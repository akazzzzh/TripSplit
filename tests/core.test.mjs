import { createUpiLink } from "../app/payments.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import {
  allocate,
  parseUnits,
  format,
  decimal,
  ratio,
  convert,
  split,
} from "../app/money.mjs";
import {
  balances,
  simplify,
  greedy,
  direct,
  validateGroup,
} from "../app/engine.mjs";
import { parseExpense } from "../app/parser.mjs";
import { pictureFor, groupPicture } from "../app/pictures.mjs";
import { seedGroups } from "../app/seed.mjs";
const require = createRequire(import.meta.url),
  ref = require("../reference/settle.js");
const krabi = JSON.parse(
  await readFile(new URL("../app/krabi.json", import.meta.url), "utf8"),
);
const clear = (net, plan) => {
  const result = { ...net };
  for (const p of plan) {
    assert.ok(Number.isSafeInteger(p.amount) && p.amount > 0);
    assert.notEqual(p.from, p.to);
    result[p.from] += p.amount;
    result[p.to] -= p.amount;
  }
  assert.ok(Object.values(result).every((v) => v === 0));
};
test("Krabi: exact six balances, paid, shares, total, and reference payment plan", () => {
  const b = balances(krabi);
  assert.deepEqual(b.net, {
    You: -375800,
    Asha: 2272900,
    Kabir: 3417900,
    Meera: -1215400,
    Dev: -1897100,
    Tara: -2202500,
  });
  assert.deepEqual(b.paid, ref.spent);
  assert.deepEqual(b.share, ref.share);
  assert.equal(b.total, 21102000);
  assert.equal(direct(krabi).length, 15);
  assert.deepEqual(
    simplify(b.net),
    ref.plan.map(({ amt, ...p }) => ({ ...p, amount: amt })),
  );
  assert.equal(simplify(b.net).length, 4);
  clear(b.net, simplify(b.net));
  clear(b.net, direct(krabi));
  validateGroup(krabi);
});
test("₹100 split three ways is 33.34, 33.33, 33.33", () =>
  assert.deepEqual(
    Object.values(allocate(10000, { a: 1, b: 1, c: 1 })),
    [3334, 3333, 3333],
  ));
test("1,000 deterministic randomized zero-sum groups clear; exact is never worse than greedy", () => {
  let state = 0x12345678;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state;
  };
  for (let k = 0; k < 1000; k++) {
    const size = 2 + (random() % 10),
      net = {};
    let total = 0;
    for (let i = 0; i < size - 1; i++) {
      const amount = (random() % 200001) - 100000;
      net["p" + i] = amount;
      total += amount;
    }
    net["p" + (size - 1)] = -total;
    const plan = simplify(net);
    assert.equal(
      Object.values(net).reduce((a, b) => a + b, 0),
      0,
    );
    clear(net, plan);
    assert.ok(plan.length <= greedy(net).length);
    assert.deepEqual(simplify(net), plan);
  }
});
test("Exact solver identifies disjoint zero-sum subsets and uses greedy above 14", () => {
  assert.equal(simplify({ A: -50000, B: 0, C: 50000 }).length, 1);
  assert.equal(simplify({ A: -100, B: 100, C: -70, D: 70 }).length, 2);
  const net = Object.fromEntries(
    Array.from({ length: 16 }, (_, i) => ["p" + i, i % 2 ? i * 37 : -i * 37]),
  );
  net.p15 -= Object.values(net).reduce((a, b) => a + b, 0);
  assert.deepEqual(simplify(net), greedy(net));
  clear(net, simplify(net));
});
test("Randomized splits conserve every smallest unit", () => {
  for (let n = 1; n <= 100; n++)
    for (let k = 1; k <= 20; k++) {
      const weights = Object.fromEntries(
          Array.from({ length: k }, (_, i) => ["p" + i, i + 1]),
        ),
        total = n * 7919,
        result = allocate(total, weights);
      assert.equal(
        Object.values(result).reduce((a, b) => a + b, 0),
        total,
      );
      assert.ok(Object.values(result).every(Number.isSafeInteger));
    }
});
test("Currency decimals, Indian/international grouping, true minus and rational conversion", () => {
  assert.equal(format(21102000), "₹2,11,020");
  assert.equal(format(21102000, "USD"), "$211,020");
  assert.equal(format(-375800), "−₹3,758");
  assert.equal(parseUnits("100.01"), 10001);
  assert.equal(parseUnits("100", "JPY"), 100);
  assert.equal(parseUnits("1.234", "KWD"), 1234);
  assert.equal(format(1234, "KWD"), "KD 1.234");
  assert.throws(() => parseUnits("1.1", "JPY"));
  assert.throws(() => parseUnits("0.001", "INR"));
  assert.equal(convert(240000, "THB", "INR", ratio("2.70")), 648000);
  assert.equal(convert(100, "JPY", "KWD", ratio("0.002")), 200);
  assert.equal(decimal(7, "INR"), "0.07");
  assert.throws(() => parseUnits("999999999999999999"));
});
test("Invalid amount and percent splits are blocked", () => {
  assert.throws(() => split(10000, "Amounts", { a: 5000, b: 4999 }));
  assert.throws(() => split(10000, "Percent", { a: 5000, b: 4900 }));
  assert.throws(() => allocate(100, {}));
  assert.deepEqual(split(10000, "Percent", { a: 3334, b: 3333, c: 3333 }), {
    a: 3334,
    b: 3333,
    c: 3333,
  });
});
test("Live parser handles all requested examples and exclusions", () => {
  let p = parseExpense("Dinner 2400, Asha paid", krabi);
  assert.equal(p.title, "Dinner");
  assert.equal(p.amount, 240000);
  assert.equal(p.payer, "Asha");
  assert.equal(p.currency, "THB");
  p = parseExpense("taxi 900 by kabir without tara", krabi);
  assert.equal(p.title, "taxi");
  assert.equal(p.payer, "Kabir");
  assert.deepEqual(p.excluded, ["Tara"]);
  p = parseExpense("lunch ₹1500", krabi);
  assert.equal(p.currency, "INR");
  assert.equal(p.amount, 150000);
  assert.equal(p.payer, "You");
  assert.equal(p.category, "Food");
});
test("Picture keywords, precedence, fallback, and manual lock", () => {
  assert.equal(pictureFor("Kabir's birthday", "trip").id, "birthday");
  assert.equal(pictureFor("Goa, March", "trip").id, "beach");
  assert.equal(pictureFor("Flat 402", "home").id, "home");
  assert.equal(pictureFor("Kabir’s birthday in Goa", "trip").id, "birthday");
  assert.equal(pictureFor("New York dinner", "trip").id, "city");
  assert.equal(pictureFor("Unknown place", "trip").id, "jetty");
  assert.equal(pictureFor("Unknown", "home").id, "home");
  assert.equal(pictureFor("Unknown", "evening").id, "dinner");
  assert.equal(pictureFor("Unknown", "trip").matched, false);
  assert.equal(
    groupPicture(
      { name: "Goa", kind: "trip", picture: "snow", pictureChosen: true },
      "Kabir's birthday",
    ),
    "snow",
  );
  assert.equal(
    groupPicture({
      name: "Goa",
      kind: "trip",
      picture: "snow",
      pictureChosen: false,
    }),
    "beach",
  );
});
test("Sample home and evening balances match designs; all sample groups validate", () => {
  const groups = seedGroups(structuredClone(krabi));
  for (const g of groups) validateGroup(g);
  assert.deepEqual(balances(groups[1]).net, {
    You: 1663300,
    Nikhil: 0,
    Sana: -1663300,
  });
  assert.equal(balances(groups[2]).net.You, -30000);
  assert.equal(balances(groups[3]).total, 0);
});
test("Partial payment leaves the rest, full payment clears, undo restores", () => {
  const g = structuredClone(krabi),
    before = balances(g).net;
  g.payments.push({ id: "part", from: "You", to: "Asha", amount: 100000 });
  assert.equal(balances(g).net.You, -275800);
  g.payments.push({ id: "rest", from: "You", to: "Asha", amount: 275800 });
  assert.equal(balances(g).net.You, 0);
  g.payments.find((p) => p.id === "part").deleted = true;
  g.payments.find((p) => p.id === "rest").deleted = true;
  assert.deepEqual(balances(g).net, before);
});

test("Zero-weight people get no remainder and unsafe rates are rejected", () => {
  assert.deepEqual(allocate(1, { a: 0, b: 1, c: 1 }), { a: 0, b: 1, c: 0 });
  assert.throws(() => convert(100, "INR", "USD", { n: "1", d: "0" }));
  assert.throws(() => split(100, "Amounts", { a: 50.5, b: 49.5 }));
});

test("Ambiguous first names require a payer choice", () => {
  const group = {
    currency: "INR",
    members: [{ name: "You" }, { name: "Asha Kapoor" }, { name: "Asha Iyer" }],
  };
  const p = parseExpense("Dinner 2400, Asha paid", group);
  assert.match(p.error, /Which Asha/);
  assert.equal(
    parseExpense("Dinner 2400, Asha Kapoor paid", group).payer,
    "Asha Kapoor",
  );
});

test("UPI links encode payee, exact decimal amount, currency and note", () => {
  const url = new URL(
    createUpiLink(
      { name: "Asha Rao", upi: "asha@bank" },
      100001,
      "INR",
      "TripSplit: Krabi & friends",
    ),
  );
  assert.equal(url.protocol, "upi:");
  assert.equal(url.hostname, "pay");
  assert.equal(url.searchParams.get("pa"), "asha@bank");
  assert.equal(url.searchParams.get("pn"), "Asha Rao");
  assert.equal(url.searchParams.get("am"), "1000.01");
  assert.equal(url.searchParams.get("cu"), "INR");
  assert.equal(url.searchParams.get("tn"), "TripSplit: Krabi & friends");
  assert.throws(() => createUpiLink({ name: "Asha", upi: "" }, 100, "INR", ""));
});
