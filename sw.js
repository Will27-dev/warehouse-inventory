/* Keeps a copy of the app on this device after the first visit, so later opens start at once,
   even on weak signal or offline.
   - Files with a ?v= tag (app, styles, item list, PDF and barcode readers) never change under the
     same tag: served from the copy, fetched once per new tag, older tags of the same file removed.
   - The page itself and untagged files: fresh from the network when it answers within 3 seconds,
     else the saved copy.
   Other sites (the Supabase cloud, Google Fonts) are left to the browser. */
var CACHE = "wh-app";

self.addEventListener("install", function () {
  self.skipWaiting();
});
self.addEventListener("activate", function (e) {
  e.waitUntil(self.clients.claim());
});

function keep(req, res) {
  if (!res || !res.ok || res.redirected) return; // a saved redirect can't answer a page load
  var copy = res.clone(),
    u = new URL(req.url);
  caches.open(CACHE).then(function (c) {
    // Drop older tags of this file so the copy doesn't grow with every update.
    if (u.searchParams.has("v"))
      c.keys().then(function (ks) {
        ks.forEach(function (k) {
          var ku = new URL(k.url);
          if (ku.pathname === u.pathname && ku.search !== u.search) c.delete(k);
        });
      });
    c.put(req, copy);
  });
}

self.addEventListener("fetch", function (e) {
  var req = e.request,
    u = new URL(req.url);
  if (req.method !== "GET" || u.origin !== location.origin) return;
  if (u.searchParams.has("v")) {
    e.respondWith(
      caches.match(req).then(function (hit) {
        return (
          hit ||
          fetch(req).then(function (res) {
            keep(req, res);
            return res;
          })
        );
      })
    );
    return;
  }
  // The page and untagged files: network first, saved copy when slow or offline.
  var key = req.mode === "navigate" ? new Request(u.origin + u.pathname) : req; // ignore ?query on the page
  e.respondWith(
    new Promise(function (done) {
      var settled = false;
      function give(r) {
        if (!settled && r) {
          settled = true;
          done(r);
        }
      }
      var net = fetch(req).then(function (res) {
        keep(key, res);
        give(res);
        return res;
      });
      setTimeout(function () {
        caches.match(key).then(give);
      }, 3000);
      net.catch(function () {
        caches.match(key).then(function (hit) {
          give(hit || Response.error());
        });
      });
    })
  );
});
