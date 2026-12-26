import { readFile } from "node:fs/promises";
export async function loadLocalEnv(file, environment = process.env) {
  let text;
  try {
    text = await readFile(file, "utf8");
  } catch (e) {
    if (e.code === "ENOENT") return;
    throw e;
  }
  for (const line of text.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const match = line.match(
      /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/,
    );
    if (!match) continue;
    let [, key, value] = match;
    if (environment[key] !== undefined) continue;
    if (value.startsWith('"') || value.startsWith("'")) {
      const quote = value[0],
        end = value.lastIndexOf(quote);
      if (end < 1) continue;
      value = value.slice(1, end);
    } else value = value.replace(/\s+#.*$/, "").trim();
    environment[key] = value;
  }
}

export function cleanEnvValue(value) {
  let text = String(value ?? "").trim();
  if ((text.startsWith('"') && text.endsWith('"')) || (text.startsWith("'") && text.endsWith("'")))
    text = text.slice(1, -1).trim();
  return text;
}
export function normalizeServerEnv(environment = process.env) {
  for (const key of ["GOOGLE_CLIENT_ID", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"])
    if (environment[key] !== undefined) environment[key] = cleanEnvValue(environment[key]);
  if (environment.SUPABASE_URL)
    environment.SUPABASE_URL = environment.SUPABASE_URL.replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
}
