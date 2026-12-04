(() => {
  if (!('serviceWorker' in navigator)) return;
  if (!/^https?:$/.test(location.protocol)) return;
  // The Android app serves the reader from appassets and already works offline.
  if (location.hostname === 'appassets.androidplatform.net') return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
})();
