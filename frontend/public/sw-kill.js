/* Hone kill-switch service worker. EMERGENCY USE ONLY.
 *
 * If a bad service worker ships and users are stuck on broken cached
 * behaviour, deploy this in its place: copy its contents over `public/sw.js`.
 * It must live at the same URL as the current worker so browsers pick it up
 * through their normal update check (a new file name would never be fetched).
 *
 * What it does: takes over immediately, deletes this app's caches, unregisters
 * itself and reloads every open tab so pages load straight from the network.
 *
 * labs.borderlesscoding.com is shared with other apps, so it only deletes
 * caches whose name starts with "hone-" and never touches anything else.
 * There is deliberately no fetch handler.
 */
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name.startsWith("hone-"))
          .map((name) => caches.delete(name)),
      );
      await self.registration.unregister();
      const clients = await self.clients.matchAll({ type: "window" });
      for (const client of clients) {
        client.navigate(client.url);
      }
    })(),
  );
});
