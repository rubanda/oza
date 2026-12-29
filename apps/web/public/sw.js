self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting())
})

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim())
})

function shouldBypassServiceWorker(request) {
  if (request.method !== "GET") return true

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return true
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

  event.respondWith(
    fetch(event.request).catch(async () => {
      const cached = await caches.match(event.request)
      return cached ?? Response.error()
    })
  )
})
