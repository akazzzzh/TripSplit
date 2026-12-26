import { readFile, writeFile, mkdir, rename } from "node:fs/promises";
import path from "node:path";

export const emptyDatabase = () => ({ sessions: {}, groups: {}, changes: {}, links: {}, audit: [] });
const unavailable = (message) => Object.assign(new Error(message), { status: 503 });

export function createPersistence({ root = process.cwd(), env = process.env, fetchImpl = fetch } = {}) {
  const cloud = !!env.SUPABASE_URL;
  if (cloud && !env.SUPABASE_SERVICE_ROLE_KEY)
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is required with SUPABASE_URL");
  if (env.SUPABASE_SERVICE_ROLE_KEY && !cloud)
    throw new Error("SUPABASE_URL is required with SUPABASE_SERVICE_ROLE_KEY");
  if (env.VERCEL && !cloud)
    throw new Error("Configure Supabase before deploying TripSplit on Vercel");
  const directory = env.DATA_DIR || path.join(root, ".data");
  const file = path.join(directory, "database.json");
  let writes = Promise.resolve();
  let endpoint;
  if (cloud) {
    const url = new URL(env.SUPABASE_URL);
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash)
      throw new Error("SUPABASE_URL must be an HTTPS project URL");
    endpoint = url.href.replace(/\/$/, "") + "/rest/v1/tripsplit_state";
  }
  const headers = cloud ? {
    apikey: env.SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
    "Content-Type": "application/json",
  } : {};
  async function request(url, options = {}) {
    let response;
    try {
      response = await fetchImpl(url, {
        ...options, headers: { ...headers, ...options.headers },
        signal: AbortSignal.timeout(15000),
      });
    } catch {
      throw unavailable("Cloud database is unavailable. Please retry.");
    }
    if (!response.ok) {
      // Do not expose database error bodies, project URLs or service credentials.
      if (response.status === 409)
        throw unavailable("Database changed on another server. Please retry your change.");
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
      catch { throw unavailable("Cloud database returned an invalid snapshot"); }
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
