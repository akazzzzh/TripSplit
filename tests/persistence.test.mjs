import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createPersistence, emptyDatabase } from "../persistence.mjs";

const env = { SUPABASE_URL: "https://example.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "test-server-only-key" };
function mockDatabase() {
  let state, active = 0, maximum = 0;
  const calls = [];
  return {
    calls,
    get state() { return structuredClone(state); },
    get maximum() { return maximum; },
    async fetch(url, options) {
      calls.push({ url, ...options });
      if (!options.method) return Response.json(state ? [{ data: structuredClone(state) }] : []);
      active++; maximum = Math.max(maximum, active);
      await new Promise(resolve => setTimeout(resolve, 5));
      const { id, data, updated_at } = JSON.parse(options.body);
      assert.equal(id, "main");
      assert.ok(Number.isFinite(Date.parse(updated_at)));
      active--;
      if (data._revision !== (state?._revision || 0) + 1) return Response.json({ code: "PT409" }, { status: 409 });
      state = data;
      return new Response(null, { status: 201 });
    },
  };
}
test("Supabase REST loads and upserts snapshots with server-only headers and revision", async () => {
  const mock = mockDatabase();
  const adapter = createPersistence({ env, fetchImpl: mock.fetch.bind(mock) });
  const db = await adapter.load();
  assert.deepEqual(db, emptyDatabase());
  db.sessions.test = { created: "today" };
  await adapter.save(db);
  assert.deepEqual(await adapter.load(), db);
  assert.equal(db._revision, 1);
  assert.equal(mock.calls[0].url, env.SUPABASE_URL + "/rest/v1/tripsplit_state?id=eq.main&select=data");
  assert.equal(mock.calls[1].method, "POST");
  assert.equal(mock.calls[1].headers.Prefer, "resolution=merge-duplicates");
  for (const call of mock.calls) {
    assert.equal(call.headers.apikey, env.SUPABASE_SERVICE_ROLE_KEY);
    assert.equal(call.headers.Authorization, `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`);
  }
});
test("Independent cloud writers reject stale state; reload and retry retain both changes", async () => {
  const mock = mockDatabase();
  const a = createPersistence({ env, fetchImpl: mock.fetch.bind(mock) });
  const b = createPersistence({ env, fetchImpl: mock.fetch.bind(mock) });
  const first = await a.load(), stale = await b.load();
  first.groups.a = { name: "First" };
  await a.save(first);
  stale.groups.b = { name: "Second" };
  await assert.rejects(b.save(stale), error => error.status === 503);
  const fresh = await b.load();
  fresh.groups.b = stale.groups.b;
  await b.save(fresh);
  assert.deepEqual(Object.keys((await a.load()).groups).sort(), ["a", "b"]);
});
test("Cloud writes serialize, capture snapshots and recover after a failed save", async () => {
  const mock = mockDatabase();
  const a = createPersistence({ env, fetchImpl: mock.fetch.bind(mock) });
  const first = emptyDatabase(), second = { ...emptyDatabase(), _revision: 1 };
  const one = a.save(first);
  first.groups.uncommitted = {};
  const two = a.save(second);
  await Promise.all([one, two]);
  assert.equal(mock.maximum, 1);
  assert.equal(mock.state.groups.uncommitted, undefined);
  await assert.rejects(a.save(emptyDatabase()), /another server/);
  const fresh = await a.load();
  fresh.groups.recovered = {};
  await a.save(fresh);
  assert.ok(mock.state.groups.recovered);
});
test("Local adapter keeps atomic database.json persistence and serialized write ordering", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "tripsplit-local-"));
  const adapter = createPersistence({ root: dir, env: {} });
  assert.equal(adapter.cloud, false);
  const first = await adapter.load(), second = { ...emptyDatabase(), groups: { last: {} } };
  await Promise.all([adapter.save(first), adapter.save(second)]);
  assert.deepEqual(JSON.parse(await readFile(path.join(dir, ".data/database.json"), "utf8")), second);
  assert.equal(second._revision, undefined);
});
test("Cloud configuration fails closed; unavailable database never falls back to disk", async () => {
  assert.throws(() => createPersistence({ env: { SUPABASE_URL: env.SUPABASE_URL } }), /SERVICE_ROLE_KEY/);
  assert.throws(() => createPersistence({ env: { SUPABASE_SERVICE_ROLE_KEY: "key" } }), /SUPABASE_URL/);
  assert.throws(() => createPersistence({ env: { VERCEL: "1" } }), /Configure Supabase/);
  const failed = createPersistence({ env, fetchImpl: async () => { throw Error("secret credential"); } });
  await assert.rejects(failed.load(), error => error.status === 503 && !error.message.includes("secret"));
  const invalid = createPersistence({ env, fetchImpl: async () => Response.json({ error: "bad data" }) });
  await assert.rejects(invalid.load(), /invalid snapshot/);
});
