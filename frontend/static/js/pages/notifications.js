(function () {
  const STORAGE = "saathi_push_token";
  const native = () => window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.SaathiPush;
  async function deviceRequest(method, token) {
    const res = await fetch("/api/v1/push/device", {
      method, headers: { Authorization: "Bearer " + sessionStorage.getItem("token"), "Content-Type": "application/json" },
      body: JSON.stringify({ token, consent: true })
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || "Could not update device registration.");
    }
  }
  async function enable() {
    if (!native()) throw new Error("Android notifications are available only in the installed app.");
    const old = localStorage.getItem(STORAGE);
    const result = await native().enable();
    try {
      await deviceRequest("POST", result.token);
      if (old && old !== result.token) await deviceRequest("DELETE", old);
      localStorage.setItem(STORAGE, result.token);
    } catch (e) {
      try { await native().disable(); } catch (_) {}
      localStorage.removeItem(STORAGE);
      throw e;
    }
  }
  async function disable() {
    const token = localStorage.getItem(STORAGE);
    let failed = false;
    if (token) {
      try { await deviceRequest("DELETE", token); } catch (_) { failed = true; }
    }
    if (native()) {
      try { await native().disable(); } catch (_) { failed = true; }
    }
    localStorage.removeItem(STORAGE);
    if (failed) throw new Error("Could not confirm all notification settings were removed. You can also disable Saathi notifications in Android settings.");
  }
  window.SaathiNotifications = { enable, disable, available: () => !!native(), enabled: () => !!localStorage.getItem(STORAGE) };
  Vue.component("notification-settings-page", {
    data() { return { available: !!native(), enabled: !!localStorage.getItem(STORAGE), busy: false, status: "" }; },
    methods: {
      async change(on) {
        if (this.busy) return;
        this.busy = true; this.status = "";
        try {
          if (on) await enable(); else await disable();
          this.status = on ? "Device registered. Notifications are best effort; check your inbox regularly." : "Device notifications disabled.";
        } catch (e) { this.status = e.message; }
        finally { this.enabled = window.SaathiNotifications.enabled(); this.busy = false; }
      }
    },
    template: `
      <main class="s-page s-page-narrow">
        <h1>Device notifications</h1>
        <p>Receive a generic update when a new message arrives. No medical details appear in the notification.</p>
        <div class="alert alert-warning" role="note">Notifications may be delayed, disabled or unavailable. Do not rely on them for an emergency or a time-critical medicine reminder.</div>
        <section class="s-card p-3">
          <p v-if="!available">Install Saathi for Android to use device notifications.</p>
          <template v-else>
            <p>{{ enabled ? 'This device is registered for notifications.' : 'This device is not registered.' }}</p>
            <button v-if="!enabled" @click="change(true)" class="btn btn-primary btn-lg btn-block" :disabled="busy">Enable notifications</button>
            <template v-else>
              <button @click="change(true)" class="btn btn-outline-primary btn-lg btn-block" :disabled="busy">Refresh registration</button>
              <button @click="change(false)" class="btn btn-outline-danger btn-lg btn-block mt-2" :disabled="busy">Disable notifications</button>
            </template>
          </template>
          <p v-if="status" role="status" class="mt-3">{{ status }}</p>
        </section>
      </main>
    `
  });
})();
