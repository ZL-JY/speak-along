'use strict';

// 1.25: iOS Safari synchronous speech path.
const CACHE = 'speak-along-1.25';
const absolute = path => new URL(path, self.registration.scope).href;

// All lesson MP3s are small enough to precache (about 2.4 MB). This makes
// audio work offline even on WebKit, where <audio> sends Range requests and
// the previous worker skipped every Range request.
const AUDIO = [
  './audio/s01-full.mp3',
  './audio/s01-part-1.mp3',
  './audio/s01-part-2.mp3',
  './audio/s02-full.mp3',
  './audio/s02-part-1.mp3',
  './audio/s02-part-2.mp3',
  './audio/s03-full.mp3',
  './audio/s03-part-1.mp3',
  './audio/s03-part-2.mp3',
  './audio/s04-full.mp3',
  './audio/s04-part-1.mp3',
  './audio/s04-part-2.mp3',
  './audio/s05-full.mp3',
  './audio/s05-part-1.mp3',
  './audio/s05-part-2.mp3',
  './audio/s06-full.mp3',
  './audio/s06-part-1.mp3',
  './audio/s06-part-2.mp3',
  './audio/s07-full.mp3',
  './audio/s07-part-1.mp3',
  './audio/s07-part-2.mp3',
  './audio/s08-full.mp3',
  './audio/s08-part-1.mp3',
  './audio/s08-part-2.mp3',
  './audio/s09-full.mp3',
  './audio/s09-part-1.mp3',
  './audio/s09-part-2.mp3',
  './audio/s10-full.mp3',
  './audio/s10-part-1.mp3',
  './audio/s10-part-2.mp3',
  './audio/s11-full.mp3',
  './audio/s11-part-1.mp3',
  './audio/s11-part-2.mp3',
  './audio/s12-full.mp3',
  './audio/s12-part-1.mp3',
  './audio/s12-part-2.mp3',
  './audio/s13-full.mp3',
  './audio/s13-part-1.mp3',
  './audio/s13-part-2.mp3',
  './audio/s14-full.mp3',
  './audio/s14-part-1.mp3',
  './audio/s14-part-2.mp3',
  './audio/s15-full.mp3',
  './audio/s15-part-1.mp3',
  './audio/s15-part-2.mp3',
  './audio/s16-full.mp3',
  './audio/s16-part-1.mp3',
  './audio/s16-part-2.mp3',
  './audio/s17-full.mp3',
  './audio/s17-part-1.mp3',
  './audio/s17-part-2.mp3',
  './audio/s18-full.mp3',
  './audio/s18-part-1.mp3',
  './audio/s18-part-2.mp3',
  './audio/s19-full.mp3',
  './audio/s19-part-1.mp3',
  './audio/s19-part-2.mp3',
  './audio/s20-full.mp3',
  './audio/s20-part-1.mp3',
  './audio/s20-part-2.mp3',
  './audio/s21-full.mp3',
  './audio/s21-part-1.mp3',
  './audio/s21-part-2.mp3',
  './audio/s22-full.mp3',
  './audio/s22-part-1.mp3',
  './audio/s22-part-2.mp3',
  './audio/s23-full.mp3',
  './audio/s23-part-1.mp3',
  './audio/s23-part-2.mp3',
  './audio/s24-full.mp3',
  './audio/s24-part-1.mp3',
  './audio/s24-part-2.mp3',
  './audio/s25-full.mp3',
  './audio/s25-part-1.mp3',
  './audio/s25-part-2.mp3',
  './audio/s26-full.mp3',
  './audio/s26-part-1.mp3',
  './audio/s26-part-2.mp3',
  './audio/s27-full.mp3',
  './audio/s27-part-1.mp3',
  './audio/s27-part-2.mp3',
  './audio/s28-full.mp3',
  './audio/s28-part-1.mp3',
  './audio/s28-part-2.mp3',
  './audio/s29-full.mp3',
  './audio/s29-part-1.mp3',
  './audio/s29-part-2.mp3',
  './audio/s30-full.mp3',
  './audio/s30-part-1.mp3',
  './audio/s30-part-2.mp3',
  './audio/s31-full.mp3',
  './audio/s31-part-1.mp3',
  './audio/s31-part-2.mp3',
  './audio/s32-full.mp3',
  './audio/s32-part-1.mp3',
  './audio/s32-part-2.mp3',
  './audio/s33-full.mp3',
  './audio/s33-part-1.mp3',
  './audio/s33-part-2.mp3',
  './audio/s34-full.mp3',
  './audio/s34-part-1.mp3',
  './audio/s34-part-2.mp3',
  './audio/s35-full.mp3',
  './audio/s35-part-1.mp3',
  './audio/s35-part-2.mp3',
  './audio/s36-full.mp3',
  './audio/s36-part-1.mp3',
  './audio/s36-part-2.mp3',
  './audio/s37-full.mp3',
  './audio/s37-part-1.mp3',
  './audio/s37-part-2.mp3',
  './audio/s38-full.mp3',
  './audio/s38-part-1.mp3',
  './audio/s38-part-2.mp3',
  './audio/s39-full.mp3',
  './audio/s39-part-1.mp3',
  './audio/s39-part-2.mp3',
  './audio/s40-full.mp3',
  './audio/s40-part-1.mp3',
  './audio/s40-part-2.mp3',
  './audio/s41-full.mp3',
  './audio/s41-part-1.mp3',
  './audio/s41-part-2.mp3',
  './audio/s42-full.mp3',
  './audio/s42-part-1.mp3',
  './audio/s42-part-2.mp3',
  './audio/s43-full.mp3',
  './audio/s43-part-1.mp3',
  './audio/s43-part-2.mp3',
  './audio/s44-full.mp3',
  './audio/s44-part-1.mp3',
  './audio/s44-part-2.mp3',
  './audio/s45-full.mp3',
  './audio/s45-part-1.mp3',
  './audio/s45-part-2.mp3',
  './audio/s46-full.mp3',
  './audio/s46-part-1.mp3',
  './audio/s46-part-2.mp3',
  './audio/s47-full.mp3',
  './audio/s47-part-1.mp3',
  './audio/s47-part-2.mp3',
  './audio/s48-full.mp3',
  './audio/s48-part-1.mp3',
  './audio/s48-part-2.mp3',
  './audio/s49-full.mp3',
  './audio/s49-part-1.mp3',
  './audio/s49-part-2.mp3',
  './audio/s50-full.mp3',
  './audio/s50-part-1.mp3',
  './audio/s50-part-2.mp3',
  './audio/s51-full.mp3',
  './audio/s51-part-1.mp3',
  './audio/s51-part-2.mp3',
  './audio/s52-full.mp3',
  './audio/s52-part-1.mp3',
  './audio/s52-part-2.mp3',
  './audio/s53-full.mp3',
  './audio/s53-part-1.mp3',
  './audio/s53-part-2.mp3',
  './audio/s54-full.mp3',
  './audio/s54-part-1.mp3',
  './audio/s54-part-2.mp3',
  './audio/s55-full.mp3',
  './audio/s55-part-1.mp3',
  './audio/s55-part-2.mp3',
  './audio/s56-full.mp3',
  './audio/s56-part-1.mp3',
  './audio/s56-part-2.mp3',
  './audio/s57-full.mp3',
  './audio/s57-part-1.mp3',
  './audio/s57-part-2.mp3',
  './audio/s58-full.mp3',
  './audio/s58-part-1.mp3',
  './audio/s58-part-2.mp3',
  './audio/s59-full.mp3',
  './audio/s59-part-1.mp3',
  './audio/s59-part-2.mp3',
  './audio/s60-full.mp3',
  './audio/s60-part-1.mp3',
  './audio/s60-part-2.mp3',
  './audio/s61-full.mp3',
  './audio/s61-part-1.mp3',
  './audio/s61-part-2.mp3',
  './audio/s62-full.mp3',
  './audio/s62-part-1.mp3',
  './audio/s62-part-2.mp3',
  './audio/s63-full.mp3',
  './audio/s63-part-1.mp3',
  './audio/s63-part-2.mp3',
  './audio/s64-full.mp3',
  './audio/s64-part-1.mp3',
  './audio/s64-part-2.mp3',
  './audio/s65-full.mp3',
  './audio/s65-part-1.mp3',
  './audio/s65-part-2.mp3',
  './audio/s66-full.mp3',
  './audio/s66-part-1.mp3',
  './audio/s66-part-2.mp3',
  './audio/s67-full.mp3',
  './audio/s67-part-1.mp3',
  './audio/s67-part-2.mp3',
  './audio/s68-full.mp3',
  './audio/s68-part-1.mp3',
  './audio/s68-part-2.mp3',
  './audio/s69-full.mp3',
  './audio/s69-part-1.mp3',
  './audio/s69-part-2.mp3',
  './audio/s70-full.mp3',
  './audio/s70-part-1.mp3',
  './audio/s70-part-2.mp3',
  './audio/s71-full.mp3',
  './audio/s71-part-1.mp3',
  './audio/s71-part-2.mp3',
  './audio/s72-full.mp3',
  './audio/s72-part-1.mp3',
  './audio/s72-part-2.mp3',
];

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
  ...AUDIO,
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

// Cache worker/module responses too. WebKit marks these requests as CORS;
// the old `response.type === 'basic'` check silently skipped the translation
// worker's vendor and ONNX model files, which broke offline translation.
function cacheResponse(event, request, response) {
  if (!response.ok || response.type === 'opaque') return;
  const copy = response.clone();
  event.waitUntil(caches.open(CACHE).then(cache => cache.put(request, copy)).catch(() => {}));
}

function parseRange(value, total) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(String(value || '').trim());
  if (!match || (!match[1] && !match[2])) return null;
  let start;
  let end;
  if (!match[1]) {
    const suffix = Number(match[2]);
    if (!Number.isFinite(suffix) || suffix <= 0) return null;
    start = Math.max(0, total - suffix);
    end = total - 1;
  } else {
    start = Number(match[1]);
    end = match[2] ? Number(match[2]) : total - 1;
  }
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= total || end < start) return null;
  return [start, Math.min(end, total - 1)];
}

async function cachedRange(request) {
  const cached = await caches.match(request.url, { ignoreSearch: true });
  if (!cached) return null;
  const range = request.headers.get('range');
  if (!range) return cached;
  const buffer = await cached.arrayBuffer();
  const total = buffer.byteLength;
  const parsed = parseRange(range, total);
  if (!parsed) {
    return new Response('', { status: 416, headers: { 'Content-Range': `bytes */${total}` } });
  }
  const [start, end] = parsed;
  const body = buffer.slice(start, end + 1);
  return new Response(body, {
    status: 206,
    statusText: 'Partial Content',
    headers: {
      'Content-Type': cached.headers.get('Content-Type') || 'audio/mpeg',
      'Content-Length': String(body.byteLength),
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Accept-Ranges': 'bytes',
    },
  });
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/local-voice')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          cacheResponse(event, request, response);
          return response;
        })
        .catch(async () => (await caches.match(request))
          || caches.match(absolute('./reader.html'))
          || caches.match(absolute('./index.html'))),
    );
    return;
  }

  if (request.headers.has('range')) {
    event.respondWith(
      cachedRange(request).then(cached => cached || fetch(request)),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => cached || fetch(request).then(response => {
      cacheResponse(event, request, response);
      return response;
    })),
  );
});
