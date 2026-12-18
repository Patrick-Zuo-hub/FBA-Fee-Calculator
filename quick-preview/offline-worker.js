// The build injects hashes for the standalone calculator and its icons only.
const files = __OFFLINE_FILES__;
const prefix = 'global-fees-home-';
const cacheName = prefix + '__RELEASE__';

async function verified(path) {
  const response = await fetch(path, {cache:'no-store',redirect:'error'});
  if (!response.ok) throw Error('Download failed: '+path);
  const digest = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
  const hex = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2,'0')).join('');
  if (hex !== files[path]) throw Error('Release mismatch: '+path);
  return response;
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const paths = Object.keys(files);
    const responses = await Promise.all(paths.map(verified));
    const cache = await caches.open(cacheName);
    await Promise.all(paths.map((path,i) => cache.put(path,responses[i])));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(n=>n.startsWith(prefix)&&n!==cacheName).map(n=>caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data === 'APPLY_UPDATE') event.waitUntil(self.skipWaiting());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  const path = url.pathname === '/index.html' ? '/' : url.pathname;
  if (!Object.hasOwn(files,path) || (path==='/' && request.mode!=='navigate')) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const hit = await cache.match(path,{ignoreVary:true});
    if (hit) return hit;
    const response = await verified(path);
    await cache.put(path,response.clone());
    return response;
  })().catch(()=>fetch(request)));
});
