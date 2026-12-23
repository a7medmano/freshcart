// A service worker from an older build could serve a stale shell, so clear any of them once.
(function () {
  try {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then(function (regs) {
        regs.forEach(function (reg) { reg.unregister(); });
      });
    }
    if (window.caches && caches.keys) {
      caches.keys().then(function (keys) {
        keys.forEach(function (key) { caches.delete(key); });
      });
    }
  } catch (e) {
    /* nothing to clean up */
  }
})();

// The splash goes away after the minimum display time even if the app never boots.
setTimeout(function () {
  var splash = document.getElementById('app-splash');
  if (!splash) return;
  splash.classList.add('app-splash--hide');
  setTimeout(function () { splash.remove(); }, 300);
}, 2000);
