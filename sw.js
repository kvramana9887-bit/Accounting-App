const CACHE_NAME = "accounting-app-v1";
const CDN_CACHE_NAME = "accounting-app-cdn-v1";

const APP_SHELL_FILES = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-192.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png"
];

// External export libraries (cached best-effort so Excel/PDF work offline too)
const CDN_FILES = [
  "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const appCache = await caches.open(CACHE_NAME);
    await appCache.addAll(APP_SHELL_FILES);

    // Best-effort CDN caching so install never fails if offline or blocked
    const cdnCache = await caches.open(CDN_CACHE_NAME);
    await Promise.allSettled(
      CDN_FILES.map(async (url) => {
        try {
          const response = await fetch(url, { mode: "cors" });
          if (response.ok) {
            await cdnCache.put(url, response.clone());
          }
        } catch (_err) {
          // Will be cached opportunistically on first online fetch
        }
      })
    );

    self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  const validCaches = new Set([CACHE_NAME, CDN_CACHE_NAME]);
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((key) => !validCaches.has(key))
        .map((key) => caches.delete(key))
    );
    await self.clients.claim();
  })());
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Versioned CDN libraries: cache-first for fast offline Excel/PDF export
  if (
    url.origin === "https://cdn.jsdelivr.net" ||
    url.origin === "https://cdnjs.cloudflare.com"
  ) {
    event.respondWith((async () => {
      const cdnCache = await caches.open(CDN_CACHE_NAME);
      const cached = await cdnCache.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response && (response.ok || response.type === "opaque")) {
          cdnCache.put(request, response.clone());
        }
        return response;
      } catch (err) {
        return cached || Response.error();
      }
    })());
    return;
  }

  // Only handle same-origin requests from here on
  if (url.origin !== self.location.origin) return;

  // Navigation requests (HTML): network-first, fallback to cached index.html
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          cache.put("./index.html", response.clone());
        }
        return response;
      } catch (_err) {
        // Ignore query strings (e.g., ?tab=pnlTab from Android shortcuts)
        return (
          (await cache.match(request, { ignoreSearch: true })) ||
          (await cache.match("./index.html")) ||
          Response.error()
        );
      }
    })());
    return;
  }

  // Same-origin static assets: stale-while-revalidate
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request, { ignoreSearch: true });
    const networkPromise = fetch(request)
      .then((response) => {
        if (response && response.ok) {
          cache.put(request, response.clone());
        }
        return response;
      })
      .catch(() => null);

    return cached || (await networkPromise) || Response.error();
  })());
});
