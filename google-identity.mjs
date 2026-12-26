import { createPublicKey, verify } from "node:crypto";
let cached = [],
  expires = 0,
  lastFetch = 0;
export async function verifyGoogleCredential(
  credential,
  clientId,
  { fetchKeys = fetch, now = Date.now() } = {},
) {
  const invalid = () =>
    Object.assign(Error("Invalid Google ID token"), { status: 401 });
  if (!clientId)
    throw Object.assign(Error("Google sign-in is not configured"), {
      status: 503,
    });
  if (typeof credential !== "string" || credential.length > 20000)
    throw invalid();
  const parts = credential.split(".");
  if (parts.length !== 3 || parts.some((p) => !/^[A-Za-z0-9_-]+$/.test(p)))
    throw invalid();
  let header, payload;
  try {
    header = JSON.parse(Buffer.from(parts[0], "base64url"));
    payload = JSON.parse(Buffer.from(parts[1], "base64url"));
  } catch {
    throw invalid();
  }
  if (header.alg !== "RS256" || typeof header.kid !== "string" || header.crit)
    throw invalid();
  if (
    payload.aud !== clientId ||
    !["accounts.google.com", "https://accounts.google.com"].includes(
      payload.iss,
    ) ||
    payload.email_verified !== true ||
    !Number.isSafeInteger(payload.exp) ||
    payload.exp <= Math.floor(now / 1000) ||
    typeof payload.sub !== "string" ||
    !payload.sub ||
    payload.sub.length > 255 ||
    typeof payload.email !== "string" ||
    (payload.nbf && payload.nbf > now / 1000) ||
    (payload.iat && payload.iat > now / 1000 + 300)
  )
    throw invalid();
  if (
    now >= expires ||
    (!cached.some((k) => k.kid === header.kid) && now - lastFetch > 30000)
  ) {
    let response;
    try {
      response = await fetchKeys("https://www.googleapis.com/oauth2/v3/certs", {
        signal: AbortSignal.timeout(10000),
      });
    } catch {
      throw Object.assign(
        Error("Google verification is temporarily unavailable"),
        { status: 503 },
      );
    }
    if (!response.ok)
      throw Object.assign(
        Error("Google verification is temporarily unavailable"),
        { status: 503 },
      );
    const data = await response.json();
    if (!Array.isArray(data.keys)) throw invalid();
    cached = data.keys;
    lastFetch = now;
    expires =
      now +
      Math.min(
        Number(
          response.headers.get("cache-control")?.match(/max-age=(\d+)/)?.[1] ||
            300,
        ),
        86400,
      ) *
        1000;
  }
  const key = cached.find(
    (k) =>
      k.kid === header.kid &&
      k.kty === "RSA" &&
      (!k.use || k.use === "sig") &&
      (!k.alg || k.alg === "RS256"),
  );
  if (!key) throw invalid();
  let valid = false;
  try {
    valid = verify(
      "RSA-SHA256",
      Buffer.from(parts[0] + "." + parts[1]),
      createPublicKey({ key, format: "jwk" }),
      Buffer.from(parts[2], "base64url"),
    );
  } catch {}
  if (!valid) throw invalid();
  return payload;
}
