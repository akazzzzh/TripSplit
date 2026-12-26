import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { readFile, mkdir } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
const dataDir = path.resolve(".data/api-tests-" + randomUUID());
await mkdir(dataDir, { recursive: true });
process.env.DATA_DIR = dataDir;
const { server } = await import("../server.mjs");
let origin;
before(async () => {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  origin = "http://127.0.0.1:" + server.address().port;
});
after(async () => new Promise((resolve) => server.close(resolve)));
function client() {
  let cookie = "";
  return async (endpoint, value, method) => {
    const r = await fetch(origin + endpoint, {
      method: method || (value ? "POST" : "GET"),
      headers: {
        ...(cookie ? { Cookie: cookie } : {}),
        ...(value ? { "Content-Type": "application/json" } : {}),
      },
      body: value ? JSON.stringify(value) : undefined,
    });
    const set = r.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    return { status: r.status, body: await r.json(), headers: r.headers };
  };
}
const fixture = () =>
  readFile(new URL("../app/krabi.json", import.meta.url), "utf8")
    .then(JSON.parse)
    .then((g) => ({ ...g, id: randomUUID(), version: 1 }));
const change = (g, baseVersion, action = "Changed expense") => ({
  id: randomUUID(),
  group: g,
  baseVersion,
  action,
});
test("Server persists valid changes, ignores duplicate IDs, and detects conflicting versions", async () => {
  const request = client(),
    g = await fixture(),
    c = change(g, 0, "Created group");
  assert.equal((await request("/api/changes", c)).status, 200);
  assert.equal((await request("/api/changes", c)).body.duplicate, true);
  let result = await request("/api/bootstrap");
  assert.equal(result.body.groups.length, 1);
  assert.equal(result.body.groups[0].version, 1);
  assert.equal(result.body.activity.length, 1);
  g.name = "Krabi edited";
  assert.equal((await request("/api/changes", change(g, 1))).status, 200);
  g.name = "Second edit";
  result = await request("/api/changes", change(g, 1));
  assert.equal(result.status, 409);
  assert.equal(result.body.group.name, "Krabi edited");
});
test("Summary privacy is enforced on the server, options honoured, old links revoked", async () => {
  const owner = client(),
    viewer = client(),
    g = await fixture();
  g.members[1].upi = "asha-private@bank";
  g.members[1].email = "private@example.com";
  g.expenses[0].note = "PRIVATE NOTE";
  await owner("/api/changes", change(g, 0));
  const { code } = (
    await owner("/api/share", {
      groupId: g.id,
      type: "summary",
      expenses: false,
      people: false,
    })
  ).body;
  let r = await viewer("/api/links/" + code);
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.group.expenses, []);
  assert.deepEqual(r.body.group.members, []);
  assert.equal(r.body.balances.total, 21102000);
  assert.equal(r.body.plan.length, 4);
  const serialized = JSON.stringify(r.body);
  for (const secret of [
    "asha-private",
    "private@example.com",
    "PRIVATE NOTE",
    "Flights to Krabi",
    "3939100",
  ])
    assert.ok(!serialized.includes(secret));
  const second = await owner("/api/share", {
    groupId: g.id,
    type: "summary",
    expenses: true,
    people: true,
  });
  assert.equal((await viewer("/api/links/" + code)).status, 410);
  r = await viewer("/api/links/" + second.body.code);
  assert.equal(r.body.group.expenses.length, 11);
  assert.equal(r.body.group.members.length, 6);
  assert.ok(!JSON.stringify(r.body).includes("PRIVATE NOTE"));
  await owner("/api/share", { groupId: g.id, type: "summary", disable: true });
  assert.equal((await viewer("/api/links/" + second.body.code)).status, 410);
});
test("Invite claim takes over history; guests cannot delete groups or record another person’s payment", async () => {
  const owner = client(),
    guest = client(),
    g = await fixture();
  await owner("/api/changes", change(g, 0));
  const { code } = (
    await owner("/api/share", { groupId: g.id, type: "invite" })
  ).body;
  assert.equal((await guest("/api/join", { code, name: "Tara" })).status, 200);
  let joined = (await guest("/api/bootstrap")).body.groups[0];
  assert.equal(joined.myName, "Tara");
  assert.equal(joined.myRole, "link");
  assert.equal(joined.expenses.length, 11);
  const deleted = { ...joined, deleted: true };
  assert.equal(
    (await guest("/api/changes", change(deleted, joined.version))).status,
    403,
  );
  const pay = structuredClone(joined);
  pay.payments.push({
    id: randomUUID(),
    from: "You",
    to: "Asha",
    amount: 100,
    date: "2026-12-24",
    method: "Cash",
  });
  assert.equal(
    (await guest("/api/changes", change(pay, pay.version))).status,
    403,
  );
  const own = structuredClone(joined);
  own.payments.push({
    id: randomUUID(),
    from: "Tara",
    to: "Kabir",
    amount: 10000,
    date: "2026-12-24",
    method: "Cash",
  });
  assert.equal(
    (await guest("/api/changes", change(own, own.version))).status,
    200,
  );
  await owner("/api/share", { groupId: g.id, type: "invite", disable: true });
  assert.equal(
    (await client()("/api/join", { code, name: "Dev" })).status,
    410,
  );
});
test("Overpayments, broken totals, invalid rates, and unrelated visitors are rejected", async () => {
  const owner = client(),
    other = client(),
    g = await fixture();
  await owner("/api/changes", change(g, 0));
  let candidate = structuredClone(g);
  candidate.payments.push({
    id: randomUUID(),
    from: "You",
    to: "Asha",
    amount: 99999999,
    date: "2026-12-24",
    method: "Cash",
  });
  assert.equal((await owner("/api/changes", change(candidate, 1))).status, 400);
  candidate = structuredClone(g);
  candidate.expenses[0].shares.You++;
  assert.equal((await owner("/api/changes", change(candidate, 1))).status, 400);
  candidate = structuredClone(g);
  candidate.expenses[0].rate = { n: "2", d: "1" };
  assert.equal((await owner("/api/changes", change(candidate, 1))).status, 400);
  assert.equal((await other("/api/changes", change(g, 1))).status, 403);
  assert.equal(
    (await other("/api/share", { groupId: g.id, type: "invite" })).status,
    403,
  );
});
test("Closed month records cannot be silently edited", async () => {
  const owner = client(),
    g = await fixture();
  g.closedMonths = ["2026-12"];
  await owner("/api/changes", change(g, 0));
  const candidate = structuredClone(g);
  candidate.expenses[0].title = "Changed after close";
  assert.equal((await owner("/api/changes", change(candidate, 1))).status, 400);
});
test("Private files and cross-site writes are blocked; summary pages are noindex", async () => {
  for (const p of [
    "/.data/database.json",
    "/server.mjs",
    "/package.json",
    "/app/../server.mjs",
  ])
    assert.equal((await fetch(origin + p)).status, 404);
  const r = await fetch(origin + "/api/changes", {
    method: "POST",
    headers: {
      Origin: "https://attacker.invalid",
      "Content-Type": "application/json",
    },
    body: "{}",
  });
  assert.equal(r.status, 403);
  const summary = await fetch(origin + "/s/any-code");
  assert.equal(summary.headers.get("x-robots-tag"), "noindex, nofollow");
});

test("Configured exchange rates use rational values; absent email provider fails honestly", async () => {
  const request = client();
  process.env.EXCHANGE_RATES = '{"THB:INR":"2.75"}';
  let r = await request("/api/rates?from=THB&to=INR");
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.rate, { n: "275", d: "100" });
  r = await request("/api/rates?from=EUR&to=INR");
  assert.equal(r.status, 404);
  if (!process.env.EMAIL_WEBHOOK)
    assert.equal(
      (await request("/api/auth/request", { email: "test@example.com" }))
        .status,
      503,
    );
  delete process.env.EXCHANGE_RATES;
});

test("Google public config uses startup env and credentials/CSRF are validated; .env stays private", async () => {
  const request = client(),
    config = await request("/api/auth/config");
  assert.equal(config.status, 200);
  assert.equal(config.body.googleEnabled, !!process.env.GOOGLE_CLIENT_ID);
  assert.equal(
    config.body.googleClientId,
    process.env.GOOGLE_CLIENT_ID || null,
  );
  assert.equal((await fetch(origin + "/.env")).status, 404);
  const invalid = await fetch(origin + "/api/auth/google", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify({ credential: "not-an-id-token" }),
  });
  assert.equal(invalid.status, 401);
  assert.equal(
    (await request("/api/auth/google", { credential: "not-an-id-token" }))
      .status,
    403,
  );
});

test("Signed GIS credential rotates sessions and merges guest groups into the same Google account", async () => {
  const { generateKeyPairSync, sign } = await import("node:crypto");
  const { publicKey, privateKey } = generateKeyPairSync("rsa", {
      modulusLength: 2048,
    }),
    key = {
      ...publicKey.export({ format: "jwk" }),
      kid: "api-test-google",
      alg: "RS256",
      use: "sig",
    },
    claims = {
      sub: "api-google-account",
      email: "google-fixture@example.com",
      email_verified: true,
      aud: process.env.GOOGLE_CLIENT_ID,
      iss: "https://accounts.google.com",
      exp: Math.floor(Date.now() / 1000) + 600,
      name: "Google fixture",
    };
  const data = [{ alg: "RS256", kid: key.kid }, claims]
      .map((v) => Buffer.from(JSON.stringify(v)).toString("base64url"))
      .join("."),
    credential =
      data +
      "." +
      sign("RSA-SHA256", Buffer.from(data), privateKey).toString("base64url");
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) =>
    String(url) === "https://www.googleapis.com/oauth2/v3/certs"
      ? new Response(JSON.stringify({ keys: [key] }), {
          headers: { "cache-control": "public,max-age=3600" },
        })
      : realFetch(url, options);
  const guest = () => {
    let cookie = "";
    return async (endpoint, value) => {
      const r = await fetch(origin + endpoint, {
        method: value ? "POST" : "GET",
        headers: {
          Cookie: cookie,
          Origin: origin,
          ...(value ? { "Content-Type": "application/json" } : {}),
        },
        body: value ? JSON.stringify(value) : undefined,
      });
      const next = r.headers.get("set-cookie");
      if (next) cookie = next.split(";")[0];
      return { status: r.status, body: await r.json(), cookie };
    };
  };
  try {
    const first = guest(),
      one = await fixture();
    await first("/api/changes", change(one, 0));
    const logged = await first("/api/auth/google", { credential });
    assert.equal(logged.status, 200);
    assert.equal(logged.body.authenticated, true);
    assert.equal((await first("/api/auth/session")).body.authenticated, true);
    const second = guest(),
      two = await fixture();
    await second("/api/changes", change(two, 0));
    assert.equal(
      (await second("/api/auth/google", { credential })).status,
      200,
    );
    const groups = (await second("/api/bootstrap")).body.groups;
    assert.ok(groups.some((g) => g.id === one.id));
    assert.ok(groups.some((g) => g.id === two.id));
    assert.equal((await first("/api/bootstrap")).body.groups.length, 2);
  } finally {
    globalThis.fetch = realFetch;
  }
});
