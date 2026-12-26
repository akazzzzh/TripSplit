import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir, writeFile, access } from "node:fs/promises";

test("Vercel builds only public assets, clears stale output and routes API/share requests to the handler", async () => {
  // The build output is generated, ignored content, never the source workspace.
  const script = new URL("../scripts/vercel-build.mjs", import.meta.url);
  await import(script.href + "?build=first");
  const output = new URL("../public/", import.meta.url);
  await writeFile(new URL("stale-private-file.txt", output), "must not deploy");
  await import(script.href + "?build=second");
  const names = await readdir(output);
  assert.deepEqual(names.sort(), ["app", "fonts", "images", "index.html", "logo", "manifest.webmanifest", "sw.js", "tokens.css"].sort());
  for (const forbidden of [".env", ".data", "server.mjs", "persistence.mjs", "stale-private-file.txt"])
    await assert.rejects(access(new URL(forbidden, output)), { code: "ENOENT" });
  const config = JSON.parse(await readFile(new URL("../vercel.json", import.meta.url), "utf8"));
  assert.equal(config.outputDirectory, "public");
  assert.equal(config.functions["api/index.mjs"].includeFiles, "index.html");
  for (const route of ["/api/bootstrap", "/api/auth/google", "/s/example", "/summary/example", "/invite/example", "/groups/new"])
    assert.equal(config.routes.find(rule => rule.src && new RegExp("^" + rule.src + "$").test(route) && rule.dest)?.dest, "/api/index.mjs");
  const packageJson = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  assert.equal(Object.keys(packageJson.dependencies || {}).length, 0);
});
