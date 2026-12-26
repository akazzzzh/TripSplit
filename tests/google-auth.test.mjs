import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { loadLocalEnv } from "../auth-config.mjs";
import { verifyGoogleCredential } from "../google-identity.mjs";
test("env loader preserves environment and parses quotes/comments", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "tripsplit-env-")),
    file = path.join(dir, ".env");
  await writeFile(
    file,
    "# comment\nA=\"quoted value\"\nB=plain # comment\nC='single'\nA=replaced\n",
  );
  const env = { B: "existing" };
  await loadLocalEnv(file, env);
  assert.deepEqual(env, { A: "quoted value", B: "existing", C: "single" });
  await loadLocalEnv(path.join(dir, "missing"), env);
});
const { privateKey, publicKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
  }),
  key = {
    ...publicKey.export({ format: "jwk" }),
    kid: "fixture-key",
    alg: "RS256",
    use: "sig",
  },
  client = "test.apps.googleusercontent.com",
  now = Date.now();
const claims = {
  aud: client,
  iss: "https://accounts.google.com",
  email_verified: true,
  email: "test@example.com",
  sub: "test-sub",
  exp: Math.floor(now / 1000) + 600,
};
function jwt(payload = claims) {
  const encoded = [{ alg: "RS256", kid: key.kid }, payload]
    .map((x) => Buffer.from(JSON.stringify(x)).toString("base64url"))
    .join(".");
  return (
    encoded +
    "." +
    sign("RSA-SHA256", Buffer.from(encoded), privateKey).toString("base64url")
  );
}
const fetchKeys = async () =>
  new Response(JSON.stringify({ keys: [key] }), {
    headers: { "cache-control": "public, max-age=3600" },
  });
test("Google verification accepts signed valid claims and rejects audience, issuer, email, expiry and tampering", async () => {
  assert.equal(
    (await verifyGoogleCredential(jwt(), client, { fetchKeys, now })).sub,
    "test-sub",
  );
  for (const patch of [
    { aud: "wrong" },
    { iss: "wrong" },
    { email_verified: false },
    { email_verified: "true" },
    { exp: 1 },
  ])
    await assert.rejects(
      verifyGoogleCredential(jwt({ ...claims, ...patch }), client, {
        fetchKeys,
        now,
      }),
    );
  const parts = jwt().split(".");
  parts[1] = Buffer.from(
    JSON.stringify({ ...claims, name: "tampered" }),
  ).toString("base64url");
  await assert.rejects(
    verifyGoogleCredential(parts.join("."), client, { fetchKeys, now }),
  );
});
