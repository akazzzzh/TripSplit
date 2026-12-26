import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { normalizeServerEnv } from "../auth-config.mjs";
import { createPersistence } from "../persistence.mjs";

test("Vercel environment values normalize quotes, whitespace and REST URL suffixes", async () => {
  const env = {
    GOOGLE_CLIENT_ID: ' "google-id"\n ',
    SUPABASE_URL: " 'https://project.supabase.co/rest/v1/' ",
    SUPABASE_SERVICE_ROLE_KEY: ' "service-key" ',
  };
  normalizeServerEnv(env);
  assert.equal(env.GOOGLE_CLIENT_ID, "google-id");
  assert.equal(env.SUPABASE_URL, "https://project.supabase.co");
  assert.equal(env.SUPABASE_SERVICE_ROLE_KEY, "service-key");
  for (const suffix of ["", "/", "/rest/v1", "/rest/v1/"]) {
    let requested;
    const persistence = createPersistence({ env: {
      SUPABASE_URL: ` https://project.supabase.co${suffix} `,
      SUPABASE_SERVICE_ROLE_KEY: " 'service-key' ",
    }, fetchImpl: async (url, options) => {
      requested = url;
      assert.equal(options.headers.Authorization, "Bearer service-key");
      return Response.json([]);
    }});
    assert.deepEqual(await persistence.load(), {sessions: {}, groups: {}, changes: {}, links: {}, audit: []});
    assert.equal(requested, "https://project.supabase.co/rest/v1/tripsplit_state?id=eq.main&select=data");
  }
});

test("Supabase failures provide safe auth/schema codes without exposing upstream responses", async () => {
  for (const [status, code] of [[401, "CLOUD_DATABASE_AUTH"], [403, "CLOUD_DATABASE_AUTH"], [404, "CLOUD_DATABASE_SCHEMA"]]) {
    const persistence = createPersistence({env: {
      SUPABASE_URL: "https://project.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "private-key",
    }, fetchImpl: async () => Response.json({message: "sensitive upstream response"}, {status})});
    await assert.rejects(persistence.load(), error => error.status === 503 && error.code === code && !error.message.includes("sensitive"));
  }
});

test("Invalid cloud environment cannot crash Vercel import or the public Google config endpoint", async () => {
  const source = `
    import assert from 'node:assert/strict';
    const {default: handler} = await import('./api/index.mjs');
    const {server} = await import('./server.mjs');
    assert.equal(server.listening, false);
    async function request(url) {
      let status, content;
      const headers = {};
      await handler({url, method:'GET', headers:{}}, {
        setHeader(name,value){headers[name]=value;},
        writeHead(value){status=value;},
        end(value){content=JSON.parse(value);},
      });
      return {status, content, headers};
    }
    assert.deepEqual((await request('/api/auth/config')).content, {googleEnabled:true,googleClientId:'test-client'});
    const bootstrap=await request('/api/bootstrap');
    assert.equal(bootstrap.status,503);
    assert.equal(bootstrap.content.code,'SUPABASE_CONFIGURATION_INVALID');
    console.log('cold-start config handled');
  `;
  const { stdout } = await promisify(execFile)(process.execPath, ["--input-type=module", "-e", source], {
    cwd: new URL("..", import.meta.url),
    env: {...process.env, VERCEL:"1", GOOGLE_CLIENT_ID:' "test-client" ', SUPABASE_URL:"not-a-url", SUPABASE_SERVICE_ROLE_KEY:"test-key"},
    timeout: 10000,
  });
  assert.match(stdout, /cold-start config handled/);
});

test("New Supabase secret keys use apikey without an invalid JWT Authorization header", async () => {
  const persistence=createPersistence({env:{SUPABASE_URL:"https://project.supabase.co",SUPABASE_SERVICE_ROLE_KEY:"sb_secret_test-only"},fetchImpl:async (url,options)=>{
    assert.equal(options.headers.apikey,"sb_secret_test-only");
    assert.equal(options.headers.Authorization,undefined);
    return Response.json([]);
  }});
  await persistence.load();
});
