/* ============================================================
 * 南开义工之家 · Service Worker
 * 作用：缓存应用外壳（HTML/CSS/JS/图标），实现秒开与离线可用。
 * 策略：静态资源缓存优先 + 后台更新；Supabase API 始终走网络。
 * 数据本身由原站的 localStorage 双写负责，SW 不碰数据。
 * ============================================================ */
var CACHE = 'yigong-shell-v3';
var SHELL = [
  './',
  './index.html',
  './config.js',
  './manifest.webmanifest',
  './css/style.css',
  './favicon.svg',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './og-cover.png',
  './js/emblem-data.js',
  './js/core.js',
  './js/permission.js',
  './js/ui.js',
  './js/shell.js',
  './js/notices.js',
  './js/members.js',
  './js/records.js',
  './js/talk.js',
  './js/home.js',
  './js/materials.js',
  './js/main.js',
  './js/enhance.js'
];

self.addEventListener('install', function(e){
  e.waitUntil(
    caches.open(CACHE).then(function(c){
      return Promise.all(SHELL.map(function(u){
        return c.add(u).catch(function(){});   // 单个失败不影响整体安装
      }));
    }).then(function(){ return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.map(function(k){
        return k !== CACHE ? caches.delete(k) : null;
      }));
    }).then(function(){ return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function(e){
  var req = e.request;
  var url = new URL(req.url);

  // 跨域请求（Supabase 等）不缓存，直接走网络
  if(url.origin !== self.location.origin){ return; }
  // 非 GET 不处理
  if(req.method !== 'GET'){ return; }

  // 页面导航：网络优先，保证发新版后用户能立即拿到新 HTML；断网时回退缓存
  if(req.mode === 'navigate' || req.destination === 'document'){
    e.respondWith(
      fetch(req).then(function(res){
        if(res && res.status === 200){
          var copy = res.clone();
          caches.open(CACHE).then(function(c){ c.put(req, copy); });
        }
        return res;
      }).catch(function(){
        return caches.match(req).then(function(hit){
          return hit || caches.match('./index.html');
        });
      })
    );
    return;
  }

  // 静态资源：缓存优先 + 后台更新
  e.respondWith(
    caches.match(req).then(function(hit){
      var network = fetch(req).then(function(res){
        if(res && res.status === 200){
          var copy = res.clone();
          caches.open(CACHE).then(function(c){ c.put(req, copy); });
        }
        return res;
      }).catch(function(){ return hit; });
      return hit || network;
    })
  );
});
