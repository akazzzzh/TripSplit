import { loadLocalEnv, normalizeServerEnv } from "./auth-config.mjs";
import { verifyGoogleCredential } from "./google-identity.mjs";
import http from "node:http";
import { readFile } from "node:fs/promises";
import { createPersistence, emptyDatabase } from "./persistence.mjs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { validateGroup, balances, simplify, direct } from "./app/engine.mjs";
import { currencies, convert, ratio } from "./app/money.mjs";
const root = path.dirname(fileURLToPath(import.meta.url));
await loadLocalEnv(path.join(root, ".env"));
normalizeServerEnv();
let persistence, persistenceError;
try { persistence = createPersistence({ root }); }
catch (error) { persistenceError = error; }
let db = persistence && !persistence.cloud ? await persistence.load() : emptyDatabase();
function normalizeDatabase() {
  db.auth ||= {};
  db.googleAccounts ||= {};
  db.profiles ||= {};
  db.accounts ||= {};
}
const token = () => randomBytes(32).toString("base64url");
normalizeDatabase();
const emailRequests = new Map();
let serial = Promise.resolve();
async function persist() {
  // Cloud requests commit once, before their buffered response is released.
  if (persistence && !persistence.cloud) await persistence.save(db);
}
function fail(status, error, extra = {}) {
  return Object.assign(new Error(error), { status, extra });
}
function send(res, status, value) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(value));
}
async function body(req) {
  // Vercel can provide a parsed body instead of an unread Node stream.
  if (req.body !== undefined) {
    const value = Buffer.isBuffer(req.body) ? req.body.toString("utf8") : req.body;
    if (Buffer.byteLength(typeof value === "string" ? value : JSON.stringify(value)) > 12 * 1024 * 1024)
      throw fail(413, "Photo or change is too large");
    try { return typeof value === "string" ? JSON.parse(value) : value; }
    catch { throw fail(400, "Invalid JSON"); }
  }
  let s = "";
  for await (const chunk of req) {
    s += chunk;
    if (Buffer.byteLength(s) > 12 * 1024 * 1024)
      throw fail(413, "Photo or change is too large");
  }
  try {
    return JSON.parse(s);
  } catch {
    throw fail(400, "Invalid JSON");
  }
}
function access(gid, sid) {
  const item = db.groups[gid];
  if (!item) throw fail(404, "Group not found");
  const role = item.owner === sid ? "owner" : item.access?.[sid];
  if (!role) throw fail(403, "Open an invite to access this group");
  return { item, role };
}
function publicGroup(g, options = {}) {
  return {
    id: g.id,
    name: g.name,
    kind: g.kind,
    currency: g.currency,
    dates: g.dates,
    picture: g.picture,
    photo: g.photo,
    memberCount: g.members.length,
    members: options.people
      ? g.members.map((m) => ({ name: m.name, role: m.role }))
      : [],
    expenses: (options.expenses ? g.expenses : [])
      .filter((e) => !e.deleted)
      .map((e) => ({
        id: e.id,
        title: e.title,
        category: e.category,
        date: e.date,
        amount: e.amount,
        settled: e.settled,
        currency: e.currency,
        payers: e.payers,
        shares: e.shares,
      })),
    payments: [],
  };
}
function validateChange(old, g, role, identity) {
  validateGroup(g);
  if (!currencies[g.currency]) throw fail(400, "Unsupported settling currency");
  for (const e of g.expenses) {
    if (!currencies[e.currency])
      throw fail(400, "Unsupported expense currency");
    if (e.settled !== convert(e.amount, e.currency, g.currency, e.rate))
      throw fail(400, "The saved rate does not match the converted amount");
  }
  if (g.photo && !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(g.photo))
    throw fail(400, "Upload a processed JPEG photo");
  if (!old) return;
  const ownerFields = [
    "deleted",
    "name",
    "currency",
    "kind",
    "dates",
    "membersCanEdit",
    "archived",
    "closedMonths",
    "reminders",
  ];
  if (
    role !== "owner" &&
    (ownerFields.some((k) => JSON.stringify(g[k]) !== JSON.stringify(old[k])) ||
      JSON.stringify(g.members.map((m) => [m.name, m.role])) !==
        JSON.stringify(old.members.map((m) => [m.name, m.role])))
  )
    throw fail(403, "Only the owner can change group options or people");
  if (
    role !== "owner" &&
    old.membersCanEdit === false &&
    (JSON.stringify(g.expenses) !== JSON.stringify(old.expenses) ||
      g.picture !== old.picture ||
      g.photo !== old.photo)
  )
    throw fail(403, "Editing is turned off for members");
  for (const e of old.expenses)
    if (
      old.closedMonths?.includes(e.date.slice(0, 7)) &&
      JSON.stringify(e) !==
        JSON.stringify(g.expenses.find((n) => n.id === e.id))
    )
      throw fail(400, "This month is closed");
  for (const e of g.expenses.filter(
    (e) => !old.expenses.some((o) => o.id === e.id),
  ))
    if (old.closedMonths?.includes(e.date.slice(0, 7)))
      throw fail(400, "This month is closed");
  for (const m of old.members)
    if (
      !g.members.some((n) => n.name === m.name) &&
      (old.expenses.some((e) => m.name in e.payers || m.name in e.shares) ||
        old.payments.some((p) => p.from === m.name || p.to === m.name))
    )
      throw fail(
        400,
        "This person has history. Leave them out of new expenses instead.",
      );
  if (role === "link")
    for (const p of old.payments.filter((p) => p.from !== identity))
      if (
        JSON.stringify(p) !==
        JSON.stringify(g.payments.find((n) => n.id === p.id))
      )
        throw fail(403, "You can only change your own payments");
  const unchanged = (p) =>
    old.payments.some(
      (o) =>
        o.id === p.id &&
        !o.deleted &&
        (JSON.stringify(o) === JSON.stringify(p) ||
          (old.currency !== g.currency &&
            o.from === p.from &&
            o.to === p.to &&
            p.amount ===
              convert(
                o.amount,
                old.currency,
                g.currency,
                g.paymentConversionRate,
              ))),
    );
  const staged = {
    ...g,
    payments: g.payments.filter((p) => !p.deleted && unchanged(p)),
  };
  for (const p of g.payments.filter((p) => !p.deleted && !unchanged(p))) {
    if (role === "link" && p.from !== identity)
      throw fail(403, "You can only record your own payments");
    const plan = [...simplify(balances(staged).net), ...direct(staged)],
      owed = Math.max(
        0,
        ...plan
          .filter((x) => x.from === p.from && x.to === p.to)
          .map((x) => x.amount),
      );
    if (p.amount > owed) throw fail(400, "Payment is above the amount owed");
    staged.payments.push(p);
  }
}
const mime = {
  ".html": "text/html; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
  ".webp": "image/webp",
};
async function handleRequest(req, res) {
  try {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "same-origin");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' https://accounts.google.com; frame-src https://accounts.google.com; font-src 'self'; connect-src 'self' https://accounts.google.com; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
    );
    const url = new URL(req.url, "http://localhost");
    if (
      req.method === "POST" &&
      req.headers.origin &&
      req.headers.origin !== `http://${req.headers.host}` &&
      req.headers.origin !== `https://${req.headers.host}`
    )
      throw fail(403, "Cross-site changes are blocked");
    if (req.method === "GET" && url.pathname === "/api/auth/config")
      return send(res, 200, {
        googleEnabled: !!process.env.GOOGLE_CLIENT_ID,
        googleClientId: process.env.GOOGLE_CLIENT_ID || null,
      });
    if (url.pathname.startsWith("/api/")) {
      let sid = req.headers.cookie?.match(
        /(?:^|; )tripsplit=([A-Za-z0-9_-]+)/,
      )?.[1];
      if (!sid || !db.sessions[sid]) {
        sid = token();
        db.sessions[sid] = { created: new Date().toISOString() };
        res.setHeader(
          "Set-Cookie",
          `tripsplit=${sid}; HttpOnly; SameSite=Strict; Path=/; Max-Age=31536000${process.env.SECURE_COOKIES === "1" ? "; Secure" : ""}`,
        );
      }

      const sessionId = sid;
      sid = db.sessions[sid].principal || sid;

      if (url.pathname === "/api/auth/session")
        return send(res, 200, {
          authenticated: !!db.sessions[sessionId].authenticated,
          profile: db.profiles[sid] || null,
        });
      if (req.method === "POST" && url.pathname === "/api/auth/google") {
        const input = await body(req),
          csrf = req.headers.cookie?.match(/(?:^|; )g_csrf_token=([^;]+)/)?.[1];
        if (!req.headers.origin && (!csrf || csrf !== input.g_csrf_token))
          throw fail(
            403,
            "Google sign-in requires same-origin or matching CSRF tokens",
          );
        const identity = await verifyGoogleCredential(
          input.credential,
          process.env.GOOGLE_CLIENT_ID,
        );
        await (serial = serial
          .catch(() => {})
          .then(async () => {
            const principal = db.googleAccounts[identity.sub] || sid;
            if (principal !== sid) {
              for (const item of Object.values(db.groups)) {
                if (item.owner === sid) item.owner = principal;
                if (item.access?.[sid]) {
                  item.access[principal] = item.access[sid];
                  item.identities ||= {};
                  item.identities[principal] = item.identities[sid];
                  delete item.access[sid];
                  delete item.identities[sid];
                }
              }
            }
            db.googleAccounts[identity.sub] = principal;
            db.profiles[principal] ||= {
              name: identity.name || "You",
              email: identity.email,
              theme: "dark",
              tourCompleted: false,
              nameConfirmed: false,
            };
            const newSession = token();
            db.sessions[newSession] = {
              created: new Date().toISOString(),
              principal,
              authenticated: true,
              email: identity.email,
            };
            delete db.sessions[sessionId];
            await persist();
            res.setHeader(
              "Set-Cookie",
              `tripsplit=${newSession}; HttpOnly; SameSite=Lax; Path=/; Max-Age=31536000${process.env.SECURE_COOKIES === "1" ? "; Secure" : ""}`,
            );
            send(res, 200, {
              authenticated: true,
              profile: db.profiles[principal],
            });
          }));
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/auth/google") {
        if (
          !process.env.GOOGLE_CLIENT_ID ||
          !process.env.GOOGLE_CLIENT_SECRET ||
          !process.env.PUBLIC_URL
        ) {
          res.writeHead(303, {
            Location: "/signin?error=google_not_configured",
          });
          return res.end();
        }
        const state = token();
        db.sessions[sessionId].oauth = { state, expires: Date.now() + 600000 };
        await persist();
        res.setHeader(
          "Set-Cookie",
          `tripsplit=${sessionId}; HttpOnly; SameSite=Lax; Path=/; Max-Age=31536000${process.env.SECURE_COOKIES === "1" ? "; Secure" : ""}`,
        );
        const params = new URLSearchParams({
          client_id: process.env.GOOGLE_CLIENT_ID,
          redirect_uri: process.env.PUBLIC_URL + "/api/auth/google/callback",
          response_type: "code",
          scope: "openid email profile",
          state,
          prompt: "select_account",
        });
        res.writeHead(303, {
          Location: "https://accounts.google.com/o/oauth2/v2/auth?" + params,
        });
        return res.end();
      }
      if (url.pathname === "/api/auth/google/callback") {
        const pending = db.sessions[sessionId].oauth;
        delete db.sessions[sessionId].oauth;
        if (
          !pending ||
          pending.expires < Date.now() ||
          pending.state !== url.searchParams.get("state") ||
          !url.searchParams.get("code")
        ) {
          res.writeHead(303, { Location: "/signin?error=google_failed" });
          return res.end();
        }
        const response = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            code: url.searchParams.get("code"),
            client_id: process.env.GOOGLE_CLIENT_ID,
            client_secret: process.env.GOOGLE_CLIENT_SECRET,
            redirect_uri: process.env.PUBLIC_URL + "/api/auth/google/callback",
            grant_type: "authorization_code",
          }),
          signal: AbortSignal.timeout(15000),
        });
        const credentials = await response.json();
        if (!response.ok || !credentials.access_token)
          throw fail(401, "Google sign-in failed");
        const identityResponse = await fetch(
          "https://openidconnect.googleapis.com/v1/userinfo",
          {
            headers: { Authorization: "Bearer " + credentials.access_token },
            signal: AbortSignal.timeout(15000),
          },
        );
        const identity = await identityResponse.json();
        if (!identityResponse.ok || !identity.sub || !identity.email_verified)
          throw fail(401, "Google identity could not be verified");
        const principal = db.googleAccounts[identity.sub] || sid;
        db.googleAccounts[identity.sub] = principal;
        db.sessions[sessionId].principal = principal;
        db.sessions[sessionId].authenticated = true;
        db.profiles[principal] ||= {
          name: identity.name || "You",
          email: identity.email,
          theme: "dark",
          tourCompleted: false,
        };
        await persist();
        res.writeHead(303, { Location: "/" });
        return res.end();
      }
      if (req.method === "POST" && url.pathname === "/api/auth/profile") {
        if (!db.sessions[sessionId].authenticated)
          throw fail(401, "Sign in first");
        const input = await body(req);
        db.profiles[sid] = {
          ...db.profiles[sid],
          name: String(input.name || db.profiles[sid].name).slice(0, 80),
          upi: String(input.upi || "").slice(0, 100),
          theme: ["light", "dark", "system"].includes(input.theme)
            ? input.theme
            : "dark",
          tourCompleted: !!input.tourCompleted,
          nameConfirmed: !!input.nameConfirmed,
          photo:
            typeof input.photo === "string" &&
            input.photo.length < 300000 &&
            /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(input.photo)
              ? input.photo
              : db.profiles[sid]?.photo,
        };
        await persist();
        return send(res, 200, { saved: true });
      }
      if (
        req.method === "POST" &&
        ["/api/auth/logout", "/api/auth/delete"].includes(url.pathname)
      ) {
        if (url.pathname.endsWith("/delete")) {
          for (const [key, value] of Object.entries(db.groups)) {
            if (value.owner === sid) {
              delete db.groups[key];
              for (const l of Object.values(db.links))
                if (l.groupId === key) l.disabled = true;
            } else if (value.access?.[sid]) {
              const name = value.identities?.[sid];
              delete value.access[sid];
              delete value.identities?.[sid];
              if (name) {
                const member = value.group.members.find((m) => m.name === name);
                if (member) {
                  member.upi = "";
                  delete member.email;
                  member.claimed = false;
                }
              }
            }
          }
          db.audit = db.audit.filter(
            (a) => a.actor !== sid && db.groups[a.groupId],
          );
          for (const map of [db.googleAccounts, db.accounts])
            for (const [k, v] of Object.entries(map))
              if (v === sid) delete map[k];
          delete db.profiles[sid];
          for (const [k, v] of Object.entries(db.auth))
            if (v.email === db.sessions[sessionId].email) delete db.auth[k];
          for (const k of Object.keys(db.changes))
            if (k.startsWith(sid + ":")) delete db.changes[k];
          for (const [k, v] of Object.entries(db.sessions))
            if (k === sid || v.principal === sid) delete db.sessions[k];
        } else delete db.sessions[sessionId];
        await persist();
        res.setHeader(
          "Set-Cookie",
          "tripsplit=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0",
        );
        return send(res, 200, { done: true });
      }
      if (req.method === "GET" && url.pathname === "/api/auth/verify") {
        const entry = db.auth[url.searchParams.get("code")];
        if (!entry || entry.expires < Date.now() || entry.used)
          throw fail(410, "This sign-in link expired. Request another one.");
        entry.used = true;
        const principal = db.accounts[entry.email] || sid;
        if (principal !== sid)
          for (const item of Object.values(db.groups)) {
            if (item.owner === sid) item.owner = principal;
            if (item.access?.[sid]) {
              item.access[principal] = item.access[sid];
              item.identities ||= {};
              item.identities[principal] = item.identities[sid];
              delete item.access[sid];
            }
          }
        db.accounts[entry.email] = principal;
        db.sessions[sessionId].principal = principal;
        db.sessions[sessionId].email = entry.email;
        await persist();
        res.writeHead(303, { Location: "/" });
        res.end();
        return;
      }
      if (req.method === "GET" && url.pathname === "/api/bootstrap") {
        const allowed = Object.entries(db.groups).filter(
          ([, i]) => i.owner === sid || i.access?.[sid],
        );
        return send(res, 200, {
          groups: allowed
            .filter(([, i]) => !i.group.deleted)
            .map(([, i]) => ({
              ...i.group,
              myRole: i.owner === sid ? "owner" : i.access[sid],
              myName: i.identities?.[sid] || "You",
            })),
          activity: db.audit
            .filter(
              (a) =>
                allowed.some(([id]) => a.groupId === id) &&
                Date.now() - Date.parse(a.at) < 30 * 86400000,
            )
            .map((a) => ({
              ...a,
              actor: db.groups[a.groupId]?.identities?.[a.actor] || "You",
            })),
        });
      }
      if (req.method === "GET" && url.pathname === "/api/rates") {
        const from = url.searchParams.get("from"),
          to = url.searchParams.get("to");
        if (!currencies[from] || !currencies[to])
          throw fail(400, "Unknown currency");
        let configured = {};
        try {
          configured = JSON.parse(process.env.EXCHANGE_RATES || "{}");
        } catch {}
        const value = from === to ? "1" : configured[from + ":" + to];
        if (!value)
          throw fail(404, "No live rate source is configured. Type a rate.");
        return send(res, 200, {
          rate: ratio(value),
          date: new Date().toISOString().slice(0, 10),
          source: "Configured rate",
        });
      }
      if (req.method === "GET" && /^\/api\/links\//.test(url.pathname)) {
        const code = url.pathname.split("/").pop(),
          link = db.links[code];
        if (!link || link.disabled) throw fail(410, "This link is off");
        const g = db.groups[link.groupId]?.group;
        if (!g || g.deleted) throw fail(410, "This link is off");
        return send(res, 200, {
          type: link.type,
          group:
            link.type === "summary"
              ? publicGroup(g, link.options)
              : {
                  id: g.id,
                  name: g.name,
                  dates: g.dates,
                  picture: g.picture,
                  currency: g.currency,
                  members: g.members.map((m) => ({
                    name: m.name,
                    claimed: !!m.claimed,
                  })),
                },
          options: link.options,
          plan: link.type === "summary" ? simplify(balances(g).net) : undefined,
          balances:
            link.type === "summary"
              ? link.options.people
                ? balances(g)
                : { total: balances(g).total }
              : undefined,
        });
      }
      if (req.method !== "POST") throw fail(404, "Not found");
      const input = await body(req);
      await (serial = serial
        .catch(() => {})
        .then(async () => {
          if (url.pathname === "/api/auth/request") {
            if (!process.env.EMAIL_WEBHOOK || !process.env.PUBLIC_URL)
              throw fail(
                503,
                "Email sign-in is not configured on this server. You can keep using TripSplit without an account.",
              );
            const email = String(input.email || "")
              .trim()
              .toLowerCase();
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
              throw fail(400, "Enter a valid email address");
            if (Date.now() - (emailRequests.get(email) || 0) < 60000)
              throw fail(429, "Wait a minute before requesting another link");
            emailRequests.set(email, Date.now());
            const code = token();
            db.auth[code] = {
              email,
              expires: Date.now() + 15 * 60000,
              used: false,
            };
            await persist();
            const response = await fetch(process.env.EMAIL_WEBHOOK, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                ...(process.env.EMAIL_WEBHOOK_TOKEN
                  ? {
                      Authorization:
                        "Bearer " + process.env.EMAIL_WEBHOOK_TOKEN,
                    }
                  : {}),
              },
              body: JSON.stringify({
                to: email,
                subject: "Sign in to TripSplit",
                text:
                  "Use this link within 15 minutes: " +
                  process.env.PUBLIC_URL +
                  "/api/auth/verify?code=" +
                  code,
              }),
              signal: AbortSignal.timeout(10000),
            });
            if (!response.ok) {
              delete db.auth[code];
              await persist();
              throw fail(
                502,
                "Email could not be delivered. Your local groups are safe.",
              );
            }
            return send(res, 200, { sent: true });
          }
          if (url.pathname === "/api/changes") {
            const c = input;
            if (
              typeof c.id !== "string" ||
              !c.id ||
              c.id.length > 100 ||
              typeof c.group?.id !== "string" ||
              !/^[a-zA-Z0-9_-]{1,100}$/.test(c.group.id) ||
              ["__proto__", "constructor", "prototype"].includes(c.group.id)
            )
              throw fail(400, "Invalid change");
            const key = sid + ":" + c.id;
            if (db.changes[key]) return send(res, 200, { duplicate: true });
            const gid = c.group.id,
              existing = db.groups[gid];
            let role = "owner";
            if (existing) role = access(gid, sid).role;
            if (existing && c.baseVersion !== existing.group.version)
              throw fail(409, "Two versions of this group", {
                group: existing.group,
              });
            validateChange(
              existing?.group,
              c.group,
              role,
              existing?.identities?.[sid],
            );
            const next = structuredClone(c.group);
            delete next.myRole;
            delete next.myName;
            if (existing)
              for (const m of next.members) {
                const previous = existing.group.members.find(
                  (n) => n.name === m.name,
                );
                if (previous?.claimed) m.claimed = true;
              }
            next.version = (existing?.group.version || 0) + 1;
            db.groups[gid] = existing
              ? { ...existing, group: next }
              : { owner: sid, access: {}, group: next };
            db.changes[key] = Date.now();
            db.audit.unshift({
              id: c.id,
              groupId: gid,
              actor: sid,
              before: existing?.group || null,
              after: next,
              action: c.action,
              at: new Date().toISOString(),
            });
            db.audit = db.audit.filter(
              (a) => Date.now() - Date.parse(a.at) < 30 * 86400000,
            );
            await persist();
            return send(res, 200, { version: next.version });
          }
          if (url.pathname === "/api/share") {
            const { item, role } = access(input.groupId, sid);
            if (role !== "owner")
              throw fail(403, "Only the owner can change links");
            if (!["invite", "summary"].includes(input.type))
              throw fail(400, "Invalid link type");
            for (const l of Object.values(db.links))
              if (l.groupId === input.groupId && l.type === input.type)
                l.disabled = true;
            const code = token();
            if (!input.disable)
              db.links[code] = {
                groupId: input.groupId,
                type: input.type,
                options: {
                  expenses: !!input.expenses,
                  people: input.people !== false,
                  notes: false,
                },
                disabled: false,
              };
            await persist();
            return send(res, 200, { code: input.disable ? null : code });
          }
          if (url.pathname === "/api/join") {
            const link = db.links[input.code];
            if (!link || link.disabled || link.type !== "invite")
              throw fail(410, "This link is off");
            const item = db.groups[link.groupId],
              member = item.group.members.find((m) => m.name === input.name);
            if (!member || member.claimed)
              throw fail(400, "Pick an unclaimed name");
            if (member.role === "owner")
              throw fail(403, "The owner?s name is already taken");
            member.claimed = true;
            item.access[sid] = "link";
            item.identities ||= {};
            item.identities[sid] = member.name;
            await persist();
            return send(res, 200, { group: item.group });
          }
          throw fail(404, "Not found");
        }));
      return;
    }
    if (!["GET", "HEAD"].includes(req.method))
      throw fail(405, "Method not allowed");
    let pathname = decodeURIComponent(url.pathname);
    let relative = pathname.replace(/^\/+/, "");
    if (relative.split("/").some((part) => part.startsWith(".")))
      throw fail(404, "Not found");
    const allowed =
      /^(app\/[\w.-]+\.(mjs|json|css)|fonts\/[\w.-]+\.woff2|images\/[\w.-]+\.(jpg|webp|avif)|logo\/[\w.-]+\.(svg|png)|tokens\.css|manifest\.webmanifest|sw\.js)$/;
    if (!allowed.test(relative)) {
      if (path.extname(relative)) throw fail(404, "Not found");
      relative = "index.html";
    }
    const file = path.resolve(root, relative);
    if (!file.startsWith(root + path.sep)) throw fail(403, "Forbidden");
    let data;
    try {
      data = await readFile(file);
    } catch {
      throw fail(404, "Not found");
    }
    res.setHeader(
      "Content-Type",
      mime[path.extname(file)] || "application/octet-stream",
    );
    res.setHeader(
      "Cache-Control",
      relative === "index.html" ||
        relative === "sw.js" ||
        relative.startsWith("app/") ||
        relative.endsWith(".css")
        ? "no-cache"
        : "public, max-age=3600",
    );
    if (pathname.startsWith("/s/"))
      res.setHeader("X-Robots-Tag", "noindex, nofollow");
    res.writeHead(200);
    res.end(req.method === "HEAD" ? undefined : data);
  } catch (e) {
    if (!res.headersSent)
      send(res, e.status || 400, { error: e.message, ...e.extra });
    else res.end();
  }
}
// Serialize the entire read/modify/commit cycle, including sessions and profiles.
let requests = Promise.resolve();
export async function handler(req, res) {
  const pathname = new URL(req.url, "http://localhost").pathname;
  // Public sign-in configuration must not depend on database health or its queue.
  if ((req.method === "GET" && pathname === "/api/auth/config") || !pathname.startsWith("/api/"))
    return handleRequest(req, res);
  if (persistenceError) {
    return send(res, 503, {
      error: "Cloud database configuration is invalid. Check the Supabase environment variables.",
      code: "SUPABASE_CONFIGURATION_INVALID", retryable: false,
    });
  }
  if (!persistence.cloud) return handleRequest(req, res);
  const operation = requests.catch(() => {}).then(async () => {
    const headers = new Map();
    let status = 200, content;
    const buffered = {
      headersSent: false,
      setHeader(name, value) { headers.set(name.toLowerCase(), value); },
      writeHead(code, values = {}) {
        status = code;
        for (const [name, value] of Object.entries(values)) this.setHeader(name, value);
        this.headersSent = true;
        return this;
      },
      end(value) { content = value; },
    };
    try {
      db = await persistence.load();
      normalizeDatabase();
      const before = JSON.stringify(db);
      await handleRequest(req, buffered);
      if (status < 400 && JSON.stringify(db) !== before) await persistence.save(db);
      for (const [name, value] of headers) res.setHeader(name, value);
      res.writeHead(status);
      res.end(content);
    } catch (error) {
      // Never release a success response or session cookie for an uncommitted write.
      res.setHeader("Retry-After", "1");
      send(res, error.status || 503, { error: error.message, code: error.code || "CLOUD_DATABASE_ERROR", retryable: true });
    }
  });
  requests = operation.catch(() => {});
  return operation;
}
export const server = http.createServer(handler);
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || (process.env.PORT ? "0.0.0.0" : "127.0.0.1");
if (process.argv[1] === fileURLToPath(import.meta.url))
  server.listen(port, host, () =>
    console.log(
      `TripSplit is running at http://${host}:${port}`,
    ),
  );
