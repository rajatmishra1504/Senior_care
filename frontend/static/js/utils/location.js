/**
 * Get the device location, or null if it isn't available in time.
 * Resolves (never rejects) so callers can always continue without it.
 */
window.saathiGetLocation = function (timeoutMs) {
  return new Promise(function (resolve) {
    if (!navigator.geolocation) return resolve(null);
    var done = false;
    var timer = setTimeout(function () { if (!done) { done = true; resolve(null); } }, (timeoutMs || 8000) + 500);
    navigator.geolocation.getCurrentPosition(
      function (pos) {
        if (done) return;
        done = true; clearTimeout(timer);
        resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude, accuracy: pos.coords.accuracy });
      },
      function () { if (!done) { done = true; clearTimeout(timer); resolve(null); } },
      { enableHighAccuracy: true, timeout: timeoutMs || 8000, maximumAge: 120000 }
    );
  });
};
