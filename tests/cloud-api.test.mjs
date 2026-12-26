import test, { after } from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";

const nativeFetch = globalThis.fetch;
process.env.SUPABASE_URL = ' "https://mock.supabase.co/rest/v1/" ';
process.env.GOOGLE_CLIENT_ID = ' "test-google-client-id" ';
process.env.SUPABASE_SERVICE_ROLE_KEY = ' "mock-cloud-key" ';
process.env.DATA_DIR = path.resolve(".data/cloud-must-not-exist-" + randomUUID());
let state, failSave = false, cloudCalls = 0, holdLoad, onLoad, failRead;
globalThis.fetch = async (url, options) => {
  if (!String(url).startsWith(process.env.SUPABASE_URL)) return nativeFetch(url, options);
  cloudCalls++;
  assert.equal(new URL(url).pathname, "/rest/v1/tripsplit_state");
  assert.equal(options.headers.apikey, "mock-cloud-key");
  if (!options.method) {
    if (failRead) throw new DOMException("mock delay", "TimeoutError");
    onLoad?.();
    if (holdLoad) await holdLoad;
    return Response.json(state ? [{ data: structuredClone(state) }] : []);
  }
  if (failSave) return new Response(null, { status: 503 });
  const next = JSON.parse(options.body).data;
  if (next._revision !== (state?._revision || 0) + 1) return new Response(null, { status: 409 });
  state = next;
  return new Response(null, { status: 201 });
};
const { server, handler } = await import("../server.mjs");
const { default: entry } = await import("../api/index.mjs");
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const origin = "http://127.0.0.1:" + server.address().port;
after(async () => { globalThis.fetch = nativeFetch; await new Promise(resolve => server.close(resolve)); });
test("Public Google config bypasses cold database initialization and never creates sessions", async () => {
  const response = await nativeFetch(origin + "/api/auth/config");
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {googleEnabled: true, googleClientId: "test-google-client-id"});
  assert.equal(response.headers.get("set-cookie"), null);
  assert.equal(cloudCalls, 0);
  assert.equal(state, undefined);
});
test("Vercel handler uses cloud snapshots, persists sessions and concurrent changes without local writes", async () => {
  assert.equal(entry, handler);
  const bootstrap = await nativeFetch(origin + "/api/bootstrap");
  assert.equal(bootstrap.status, 200);
  const cookie = bootstrap.headers.get("set-cookie").split(";")[0];
  await bootstrap.json();
  assert.equal(Object.keys(state.sessions).length, 1);
  const g = JSON.parse(await readFile(new URL("../app/krabi.json", import.meta.url), "utf8"));
  const groups = ["cloud-a", "cloud-b"].map(id => ({ ...structuredClone(g), id, version: 1 }));
  const results = await Promise.all(groups.map(group => nativeFetch(origin + "/api/changes", {
    method: "POST", headers: { Cookie: cookie, "Content-Type": "application/json" },
    body: JSON.stringify({ id: randomUUID(), group, baseVersion: 0, action: "Created group" }),
  })));
  for (const response of results) assert.equal(response.status, 200, await response.text());
  assert.deepEqual(Object.keys(state.groups).sort(), ["cloud-a", "cloud-b"]);
  state.groups["cloud-a"].group.name = "Changed by another instance";
  state._revision++;
  const reload = await nativeFetch(origin + "/api/bootstrap", { headers: { Cookie: cookie } });
  assert.equal((await reload.json()).groups.find(g => g.id === "cloud-a").name, "Changed by another instance");
  assert.equal(reload.headers.get("set-cookie"), null);
  await assert.rejects(access(process.env.DATA_DIR), { code: "ENOENT" });
});
test("Failed cloud commits return retryable errors without leaking cookies or acknowledging mutations", async () => {
  const previous = structuredClone(state);
  failSave = true;
  const failed = await nativeFetch(origin + "/api/bootstrap");
  assert.equal(failed.status, 503);
  assert.equal(failed.headers.get("set-cookie"), null);
  assert.equal((await failed.json()).retryable, true);
  assert.deepEqual(state, previous);
  failSave = false;
  const recovered = await nativeFetch(origin + "/api/bootstrap");
  assert.equal(recovered.status, 200);
  await recovered.json();
  assert.ok(cloudCalls > 0);
});

test("Slow bootstrap cannot block public config; timeout is retryable and the next request recovers", async () => {
  let release;
  holdLoad = new Promise(resolve => { release = resolve; });
  const started = new Promise(resolve => { onLoad = resolve; });
  const bootstrap = nativeFetch(origin + "/api/bootstrap");
  await started;
  try {
    const response = await nativeFetch(origin + "/api/auth/config", {signal: AbortSignal.timeout(2000)});
    assert.equal(response.status, 200);
    await response.json();
  } finally { release(); holdLoad = null; onLoad = null; }
  assert.equal((await bootstrap).status, 200);
  failRead = true;
  const failed = await nativeFetch(origin + "/api/bootstrap");
  assert.equal(failed.status, 503);
  assert.equal((await failed.json()).code, "CLOUD_DATABASE_TIMEOUT");
  const config = await nativeFetch(origin + "/api/auth/config");
  assert.equal(config.status, 200);
  await config.json();
  failRead = false;
  const recovered = await nativeFetch(origin + "/api/bootstrap");
  assert.equal(recovered.status, 200);
  await recovered.json();
});
