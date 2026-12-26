import { readFile, writeFile, mkdir, rename } from "node:fs/promises";
import path from "node:path";
import { cleanEnvValue } from "./auth-config.mjs";

export const emptyDatabase = () => ({ sessions: {}, groups: {}, changes: {}, links: {}, audit: [] });
const unavailable = (message, code = "CLOUD_DATABASE_ERROR") => Object.assign(new Error(message), { status: 503, code });

export function createPersistence({ root = process.cwd(), env = process.env, fetchImpl = fetch } = {}) {
  const projectURL = cleanEnvValue(env.SUPABASE_URL).replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
  const serviceKey = cleanEnvValue(env.SUPABASE_SERVICE_ROLE_KEY);
  const cloud = !!projectURL;
  if (cloud && !serviceKey)
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is required with SUPABASE_URL");
  if (serviceKey && !cloud)
    throw new Error("SUPABASE_URL is required with SUPABASE_SERVICE_ROLE_KEY");
  if (env.VERCEL && !cloud)
    throw new Error("Configure Supabase before deploying TripSplit on Vercel");
  const directory = env.DATA_DIR || path.join(root, ".data");
  const file = path.join(directory, "database.json");
  let writes = Promise.resolve();
  let endpoint;
  if (cloud) {
    let url;
    try { url = new URL(projectURL); }
    catch { throw new Error("SUPABASE_URL must be an HTTPS project URL"); }
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash || !["", "/"].includes(url.pathname))
      throw new Error("SUPABASE_URL must be an HTTPS project URL");
    endpoint = url.origin + "/rest/v1/tripsplit_state";
  }
  const headers = cloud ? {
    apikey: serviceKey,
    // New sb_secret_ keys authenticate through apikey; they are not JWTs.
    ...(!serviceKey.startsWith("sb_secret_") ? { Authorization: `Bearer ${serviceKey}` } : {}),
    "Content-Type": "application/json",
  } : {};
  async function request(url, options = {}) {
    let response;
    try {
      response = await fetchImpl(url, {
        ...options, headers: { ...headers, ...options.headers },
        signal: AbortSignal.timeout(15000),
      });
    } catch (error) {
      if (["TimeoutError", "AbortError"].includes(error.name))
        throw unavailable("Cloud database request timed out. Please retry.", "CLOUD_DATABASE_TIMEOUT");
      throw unavailable("Cloud database is unavailable. Please retry.", "CLOUD_DATABASE_UNAVAILABLE");
    }
    if (!response.ok) {
      // Do not expose database error bodies, project URLs or service credentials.
      if (response.status === 401 || response.status === 403)
        throw unavailable("Cloud database authentication failed. Check the server's Supabase service-role key and permissions.", "CLOUD_DATABASE_AUTH");
      if (response.status === 404)
        throw unavailable("Cloud database table is unavailable. Check SUPABASE_URL and run supabase/schema.sql.", "CLOUD_DATABASE_SCHEMA");
      if (response.status === 409)
        throw unavailable("Database changed on another server. Please retry your change.", "CLOUD_DATABASE_CONFLICT");
      throw unavailable("Cloud database request failed. Check server configuration and retry.");
    }
    return response;
  }
  return {
    cloud,
    async load() {
      if (!cloud) {
        await mkdir(directory, { recursive: true });
        try { return JSON.parse(await readFile(file, "utf8")); }
        catch (error) { if (error.code !== "ENOENT") throw error; return emptyDatabase(); }
      }
      const response = await request(endpoint + "?id=eq.main&select=data");
      let rows;
      try { rows = await response.json(); }
      catch { throw unavailable("Cloud database returned an invalid snapshot", "CLOUD_DATABASE_SNAPSHOT"); }
      if (!Array.isArray(rows) || rows.length > 1 || (rows[0] && (!rows[0].data || typeof rows[0].data !== "object" || Array.isArray(rows[0].data))))
        throw unavailable("Cloud database returned an invalid snapshot");
      const snapshot = rows[0]?.data || emptyDatabase();
      if (!["sessions", "groups", "changes", "links"].every(key =>
        snapshot[key] && typeof snapshot[key] === "object" && !Array.isArray(snapshot[key])) || !Array.isArray(snapshot.audit))
        throw unavailable("Cloud database returned an invalid snapshot");
      return snapshot;
    },
    save(snapshot) {
      // Capture the value now so later caller mutations cannot alter an enqueued write.
      const copy = structuredClone(snapshot);
      const operation = writes.catch(() => {}).then(async () => {
        if (!cloud) {
          await mkdir(directory, { recursive: true });
          await writeFile(file + ".tmp", JSON.stringify(copy));
          await rename(file + ".tmp", file);
          return;
        }
        const revision = copy._revision || 0;
        if (!Number.isSafeInteger(revision) || revision < 0 || revision === Number.MAX_SAFE_INTEGER)
          throw unavailable("Invalid cloud database revision");
        copy._revision = revision + 1;
        await request(endpoint, {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates" },
          body: JSON.stringify({ id: "main", data: copy, updated_at: new Date().toISOString() }),
        });
        snapshot._revision = copy._revision;
      });
      writes = operation.catch(() => {});
      return operation;
    },
  };
}
