'use strict';

const CACHE = 'speak-along-1.24';
const absolute = path => new URL(path, self.registration.scope).href;
const SHELL = [
  './index.html', './reader.html',
  './style.css', './reader.css',
  './app.js', './reader.js', './lessons.js',
  './reading-core.js', './reading-news.js', './reading-translation.mjs',
  './medical-lexicon.js', './bio-lexicon.js', './domain-lexicon.js', './tech-lexicon.js', './openepd-general.js', './reader-translate.mjs', './pronunciation-mnemonics.js', './my-words.js',
  './chinese-near-sound.js', './phonetic-guide.js',
  './pronunciation-readings.json', './mandarin-syllables.json', './cmudict.dict',
  './manifest.webmanifest', './pwa.js',
  './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
].map(absolute);

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/local-voice') || request.headers.has('range')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) caches.open(CACHE).then(cache => cache.put(request, response.clone()));
          return response;
        })
        .catch(async () => (await caches.match(request))
          || caches.match(absolute('./reader.html'))
          || caches.match(absolute('./index.html'))),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => cached || fetch(request).then(response => {
      if (response.ok && response.type === 'basic') {
        caches.open(CACHE).then(cache => cache.put(request, response.clone()));
      }
      return response;
    })),
  );
});
