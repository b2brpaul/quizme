/* Keepla service worker — Web Push (VAPID) and a light offline mode, no build step required. */
/* eslint-disable no-restricted-globals */
const PAGES = "qm-pages-v1"
const ASSETS = "qm-assets-v1"

self.addEventListener("install", (event) => {
  self.skipWaiting()
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("qm-") && k !== PAGES && k !== ASSETS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

// Offline: pages of the app are fetched from the network first and kept,
// so a Keep or a text opened once still opens without a connection.
// Hashed build assets never change: served from the cache once seen.
self.addEventListener("fetch", (event) => {
  const req = event.request
  if (req.method !== "GET") return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.open(ASSETS).then((cache) =>
        cache.match(req).then(
          (hit) =>
            hit ||
            fetch(req).then((res) => {
              if (res.ok) cache.put(req, res.clone())
              return res
            }),
        ),
      ),
    )
    return
  }

  if (req.mode === "navigate" && url.pathname.startsWith("/dashboard")) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && !res.redirected) {
            const copy = res.clone()
            caches.open(PAGES).then((cache) => cache.put(url.pathname, copy))
          }
          return res
        })
        .catch(() =>
          caches
            .open(PAGES)
            .then((cache) => cache.match(url.pathname).then((hit) => hit || cache.match("/dashboard")))
            .then((hit) => hit || Response.error()),
        ),
    )
  }
})

// Sign-out: forget the pages kept for offline use.
self.addEventListener("message", (event) => {
  if (event.data === "qm-clear") event.waitUntil(caches.delete(PAGES))
})

self.addEventListener("push", (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch (e) {
    data = {}
  }

  const title = data.title || "Keepla"
  const url = (data.url || "/dashboard") + "?via=push"

  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: "qm-reminder",
      data: { url },
    })
  )
})

self.addEventListener("notificationclick", (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || "/dashboard"
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          client.navigate(url)
          return client.focus()
        }
      }
      return self.clients.openWindow(url)
    })
  )
})
