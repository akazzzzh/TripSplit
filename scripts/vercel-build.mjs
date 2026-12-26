import { cp, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = path.join(root, "public");
// public/ is generated output. Validate its exact target before clearing it.
if (path.dirname(output) !== root || path.basename(output) !== "public")
  throw new Error("Invalid build output directory");
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
// Explicit allowlist: never copy .env, .data, tests, server code or references.
for (const name of ["index.html", "tokens.css", "manifest.webmanifest", "sw.js", "app", "fonts", "images", "logo"])
  await cp(path.join(root, name), path.join(output, name), { recursive: true });
console.log("TripSplit public assets prepared for Vercel");
