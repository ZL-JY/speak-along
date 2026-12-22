(() => {
  if (!('serviceWorker' in navigator)) return;
  if (!/^https?:$/.test(location.protocol)) return;
  // The Android app serves the reader from appassets and already works offline.
  if (location.hostname === 'appassets.androidplatform.net') return;
  // The Windows desktop app ships all assets; a service worker would only
  // add a second, hidden cache that could go stale across app updates.
  if (window.__TAURI__) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
})();
