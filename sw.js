/* sw.js
   Makes Tenketsu Learn installable and usable offline after the first successful visit.
   The study model (Tenketsu-Learn-125M) is not cached here: Transformers.js keeps it in its own browser cache.
   Change CACHE when you ship new files so phones drop the old copy.
*/

var CACHE = "tenketsu-static-v10";
var LOCAL = [
  "./",
  "./index.html",
  "./css/app.css",
  "./js/stats.js",
  "./js/storage.js",
  "./js/i18n.js",
  "./js/coach.js",
  "./js/smart.js",
  "./js/ai.js",
  "./js/year.js",
  "./js/syllabus-data.js",
  "./js/onboard.js",
  "./js/app.js",
  "./manifest.webmanifest",
  "./icons/favicon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];
var CHART = "https://cdn.jsdelivr.net/npm/chart.js@4.4.6/dist/chart.umd.min.js";

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(
        LOCAL.concat([CHART]).map(function (url) {
          return cache.add(url).catch(function () {
            return null;
          });
        })
      );
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (key) { return key !== CACHE; }).map(function (key) {
          return caches.delete(key);
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  var url = new URL(event.request.url);
  var isChart = url.href.indexOf("chart.umd.min.js") !== -1;
  var isApp = url.origin === self.location.origin;
  if (!isApp && !isChart) return;
  if (url.pathname.indexOf("/models/") !== -1) return;   // local model copy: let it stream straight through

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).then(function (response) {
        var copy = response.clone();
        caches.open(CACHE).then(function (cache) {
          cache.put("./index.html", copy);
        });
        return response;
      }).catch(function () {
        return caches.match("./index.html");
      })
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(function (cached) {
      if (cached) return cached;
      return fetch(event.request).then(function (response) {
        if (response && response.status === 200) {
          var copy = response.clone();
          caches.open(CACHE).then(function (cache) {
            cache.put(event.request, copy);
          });
        }
        return response;
      });
    })
  );
});
