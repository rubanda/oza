const STATIC_CACHE = "oza-static-v2"
const STATIC_PATHS = [
  "/manifest.webmanifest",
  "/icon-192.png",
  "/icon-512.png",
  "/icon-192-maskable.png",
  "/icon-512-maskable.png",
]

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(STATIC_PATHS))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== STATIC_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  )
})

function isStaticAsset(url) {
  return STATIC_PATHS.includes(url.pathname)
}

function shouldBypassServiceWorker(request) {
  if (request.method !== "GET") return true

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return true
  if (isStaticAsset(url)) return false
  if (request.mode === "navigate") return true
  if (request.headers.get("RSC") === "1") return true
  if (request.headers.get("Next-Router-Prefetch")) return true
  if (request.headers.get("Next-Router-State-Tree")) return true
  if (url.searchParams.has("_rsc")) return true
  if (url.pathname.startsWith("/dashboard")) return true
  if (url.pathname.startsWith("/api")) return true
  if (url.pathname.startsWith("/_next")) return true
  return false
}

self.addEventListener("fetch", (event) => {
  if (shouldBypassServiceWorker(event.request)) return

  const url = new URL(event.request.url)
  if (isStaticAsset(url)) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached
        return fetch(event.request).then((response) => {
          const copy = response.clone()
          caches.open(STATIC_CACHE).then((cache) => {
            cache.put(event.request, copy)
          })
          return response
        })
      })
    )
    return
  }

  event.respondWith(
    fetch(event.request).catch(async () => {
      const cached = await caches.match(event.request)
      return cached ?? Response.error()
    })
  )
})
