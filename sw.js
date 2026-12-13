/* مواقيت الصلاة والقبلة — service worker */
var CACHE = "pt-qibla-v1";
var SHELL = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./apple-touch-icon.png", "./favicon-32.png"];

self.addEventListener("install", function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(SHELL); }).then(function(){ return self.skipWaiting(); }));
});

self.addEventListener("activate", function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.map(function(k){ return k === CACHE ? null : caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});

self.addEventListener("fetch", function(e){
  var req = e.request;
  if (req.method !== "GET") return;
  var url;
  try { url = new URL(req.url); } catch(err){ return; }

  if (url.origin === self.location.origin){
    // app shell: serve from cache, refresh in the background
    e.respondWith(caches.match(req).then(function(hit){
      var net = fetch(req).then(function(res){
        if (res && res.ok){
          var copy = res.clone();
          caches.open(CACHE).then(function(c){ c.put(req, copy); });
        }
        return res;
      }).catch(function(){ return hit || caches.match("./index.html"); });
      return hit || net;
    }));
    return;
  }

  if (url.hostname === "api.aladhan.com"){
    // prayer times: network first, last saved copy offline
    var key = new Request(req.url, { method: "GET" });
    e.respondWith(fetch(req).then(function(res){
      if (res && res.ok){
        var copy = res.clone();
        caches.open(CACHE).then(function(c){ c.put(key, copy); });
      }
      return res;
    }).catch(function(){
      return caches.match(key).then(function(hit){
        return hit || new Response(JSON.stringify({ code: 503, status: "OFFLINE" }), { headers: { "Content-Type": "application/json" } });
      });
    }));
  }
});
