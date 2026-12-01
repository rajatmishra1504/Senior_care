/**
 * Keeps people logged in after the app or browser is closed.
 *
 * The app reads the login token from sessionStorage, which Android clears
 * whenever the app is closed. This script, loaded before everything else:
 *  - remembers the role in localStorage when it is set at login
 *  - on start-up, restores the login from localStorage, using the 30-day
 *    refresh token to get a new access token when needed
 *  - refreshes the access token in the background before it expires
 *  - forgets everything when the token is removed (logout)
 */
(function () {
  var ACCESS = "access_token";
  var REFRESH = "refresh_token";
  var EXPIRES = "token_expires_at";
  var ROLE = "saathi_role";
  var MARGIN_MS = 10 * 60 * 1000; // refresh 10 minutes before expiry

  var ls, ss;
  try {
    ls = window.localStorage;
    ss = window.sessionStorage;
    if (!ls || !ss) return;
  } catch (e) {
    return; // storage blocked: behave exactly as before
  }

  var originalSet = Storage.prototype.setItem;
  var originalRemove = Storage.prototype.removeItem;

  function clearSavedLogin() {
    [ACCESS, REFRESH, EXPIRES, ROLE].forEach(function (k) {
      originalRemove.call(ls, k);
    });
  }

  // Mirror login changes made by the rest of the app.
  Storage.prototype.setItem = function (key, value) {
    originalSet.call(this, key, value);
    if (this === ss && key === "role") originalSet.call(ls, ROLE, value);
  };
  Storage.prototype.removeItem = function (key) {
    originalRemove.call(this, key);
    if (this === ss && key === "token") clearSavedLogin();
  };

  function saveTokens(data) {
    originalSet.call(ss, "token", data.access_token);
    originalSet.call(ls, ACCESS, data.access_token);
    var seconds = data.expires_in || 14400;
    originalSet.call(ls, EXPIRES, String(Date.now() + seconds * 1000));
    if (data.role) {
      originalSet.call(ss, "role", data.role);
      originalSet.call(ls, ROLE, data.role);
    }
  }

  // Returns true on success, false if the refresh token is no longer valid,
  // null if the server could not be reached.
  function refreshNow(async, done) {
    var refreshToken = ls.getItem(REFRESH);
    if (!refreshToken) return done ? done(false) : false;
    var xhr = new XMLHttpRequest();
    var result = null;
    function handle() {
      if (xhr.status === 200) {
        try {
          saveTokens(JSON.parse(xhr.responseText));
          result = true;
        } catch (e) {
          result = null;
        }
      } else if (xhr.status === 401 || xhr.status === 403 || xhr.status === 404 || xhr.status === 422) {
        clearSavedLogin();
        originalRemove.call(ss, "token");
        originalRemove.call(ss, "role");
        result = false;
      }
      if (done) done(result);
    }
    try {
      xhr.open("POST", "/api/v1/auth/refresh", async);
      xhr.setRequestHeader("Authorization", "Bearer " + refreshToken);
      if (async) xhr.onloadend = handle;
      xhr.send();
      if (!async) handle();
    } catch (e) {
      if (done) done(null);
    }
    return result;
  }

  function expiresSoon() {
    var at = parseInt(ls.getItem(EXPIRES) || "0", 10);
    return !at || Date.now() >= at - MARGIN_MS;
  }

  // Restore the login on start-up. This runs synchronously so that the
  // router and pages see the token on their first read.
  if (!ss.getItem("token") && ls.getItem(REFRESH)) {
    var savedAccess = ls.getItem(ACCESS);
    var savedRole = ls.getItem(ROLE);
    if (savedAccess && savedRole && !expiresSoon()) {
      originalSet.call(ss, "token", savedAccess);
      originalSet.call(ss, "role", savedRole);
    } else {
      refreshNow(false);
    }
  }

  // Keep the token fresh while the app stays open.
  setInterval(function () {
    if (ss.getItem("token") && ls.getItem(REFRESH) && expiresSoon()) {
      refreshNow(true);
    }
  }, 5 * 60 * 1000);
})();
