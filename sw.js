const CACHE = "tripsplit-v21";
const CORE = [
  "/",
  "/tokens.css",
  "/app/styles.css",
  "/app/app.mjs",
  "/app/mobile-home.mjs",
  "/app/google-signin.mjs",
  "/app/calendar.mjs",
  "/app/group-form.mjs",
  "/app/store.mjs",
  "/app/payments.mjs",
  "/app/storage.mjs",
  "/app/engine.mjs",
  "/app/money.mjs",
  "/app/parser.mjs",
  "/app/pictures.mjs",
  "/app/seed.mjs",
  "/app/krabi.json",
  "/app/expense.mjs",
  "/app/ui.mjs",
  "/app/views.mjs",
  "/app/panels.mjs",
  "/app/media.mjs",
  "/fonts/figtree-latin-300-normal.woff2",
  "/fonts/figtree-latin-400-normal.woff2",
  "/fonts/figtree-latin-500-normal.woff2",
  "/fonts/figtree-latin-600-normal.woff2",
  "/fonts/cormorant-garamond-latin-wght-normal.woff2",
  "/logo/favicon.svg",
  "/logo/home-icon-192.png",
  "/logo/home-icon-512.png",
  "/logo/home-icon-maskable-512.png",
  "/logo/apple-touch-icon.png",
  "/manifest.webmanifest",
];
CORE.push(
  ...[
    "/images/beach-480.webp",
    "/images/beach_day-480.webp",
    "/images/birthday-480.webp",
    "/images/birthday_day-480.webp",
    "/images/camp-480.webp",
    "/images/camp_day-480.webp",
    "/images/cinema-480.webp",
    "/images/cinema_day-480.webp",
    "/images/city-480.webp",
    "/images/city_day-480.webp",
    "/images/coffee-480.webp",
    "/images/coffee_day-480.webp",
    "/images/coorg-480.webp",
    "/images/coorg_day-480.webp",
    "/images/cricket-480.webp",
    "/images/cricket_day-480.webp",
    "/images/dawn-480.webp",
    "/images/dawn_day-480.webp",
    "/images/desert-480.webp",
    "/images/desert_day-480.webp",
    "/images/dinner-480.webp",
    "/images/dinner_day-480.webp",
    "/images/festival-480.webp",
    "/images/festival_day-480.webp",
    "/images/flight-480.webp",
    "/images/flight_day-480.webp",
    "/images/football-480.webp",
    "/images/football_day-480.webp",
    "/images/forest-480.webp",
    "/images/forest_day-480.webp",
    "/images/gift-480.webp",
    "/images/gift_day-480.webp",
    "/images/groceries-480.webp",
    "/images/groceries_day-480.webp",
    "/images/home-480.webp",
    "/images/home_day-480.webp",
    "/images/houseboat-480.webp",
    "/images/houseboat_day-480.webp",
    "/images/jetty-480.webp",
    "/images/jetty_day-480.webp",
    "/images/krabi-480.webp",
    "/images/krabi_day-480.webp",
    "/images/ladakh-480.webp",
    "/images/ladakh_day-480.webp",
    "/images/letter-480.webp",
    "/images/letter_day-480.webp",
    "/images/oldcity-480.webp",
    "/images/oldcity_day-480.webp",
    "/images/party-480.webp",
    "/images/party_day-480.webp",
    "/images/road-480.webp",
    "/images/road_day-480.webp",
    "/images/snow-480.webp",
    "/images/snow_day-480.webp",
    "/images/train-480.webp",
    "/images/train_day-480.webp",
    "/images/wedding-480.webp",
    "/images/wedding_day-480.webp",
  ],
);
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        cache.addAll(CORE.map((url) => new Request(url, { cache: "reload" }))),
      )
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      const keys = await caches.keys(),
        old = keys.filter((k) => k.startsWith("tripsplit-") && k !== CACHE);
      await Promise.all(old.map((k) => caches.delete(k)));
      await self.clients.claim();
      if (old.length) {
        const clients = await self.clients.matchAll({ type: "window" });
        await Promise.all(clients.map((client) => client.navigate(client.url)));
      }
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const req = event.request,
    url = new URL(req.url);
  if (
    req.method !== "GET" ||
    url.origin !== location.origin ||
    url.pathname.startsWith("/api/")
  )
    return;
  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => caches.match("/")));
    return;
  }
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const code =
        url.pathname.startsWith("/app/") || url.pathname.endsWith(".css");
      if (!code) {
        const cached = await cache.match(req);
        if (cached) return cached;
      }
      try {
        const response = await fetch(req, { cache: "no-cache" });
        if (response.ok) await cache.put(req, response.clone());
        return response;
      } catch (error) {
        const cached =
          (await cache.match(req)) ||
          (await cache.match(url.pathname)) ||
          (await cache.match(
            url.pathname.replace(/-(960|1600)\.webp$/, "-480.webp"),
          ));
        if (cached) return cached;
        throw error;
      }
    })(),
  );
});
