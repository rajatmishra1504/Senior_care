/** Forgot password (/forgot-password) and choose a new password (/reset-password?token=...). */
Vue.component("forgot-password-page", {
  data: function () { return { email: "", busy: false, sent: "", error: "" }; },
  methods: {
    async submit() {
      this.error = "";
      if (!this.email.trim()) { this.error = "Please enter the email you signed up with."; return; }
      this.busy = true;
      try {
        const res = await fetch("/api/v1/auth/forgot-password", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: this.email.trim() }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Please try again in a few minutes.");
        this.sent = data.message;
      } catch (e) {
        this.error = e.message || "Couldn't reach Saathi. Check your internet connection.";
      } finally { this.busy = false; }
    },
  },
  template: `
    <main class="s-auth">
      <div class="s-auth-card">
        <img src="/static/logo.png" alt="" class="s-auth-logo">
        <h1>Forgot your password?</h1>
        <p class="s-sub">Enter your email and we'll send you a link to choose a new one.</p>
        <div v-if="sent" class="alert alert-success" role="status">{{ sent }}</div>
        <form v-else @submit.prevent="submit" novalidate>
          <div class="form-group">
            <label for="fp-email">Email</label>
            <div class="s-input-icon"><i class="fas fa-envelope"></i>
              <input id="fp-email" v-model="email" type="email" class="form-control form-control-lg" autocomplete="email" required>
            </div>
          </div>
          <div v-if="error" class="alert alert-danger" role="alert">{{ error }}</div>
          <button class="btn btn-primary btn-lg btn-block" :disabled="busy">{{ busy ? "Sending..." : "Send reset link" }}</button>
        </form>
        <p class="text-center mt-4 mb-0"><router-link to="/login"><i class="fas fa-arrow-left"></i> Back to log in</router-link></p>
      </div>
    </main>
  `,
});

Vue.component("reset-password-page", {
  data: function () { return { password: "", confirm: "", show: false, busy: false, done: "", error: "" }; },
  computed: { token: function () { return this.$route.query.token || ""; } },
  methods: {
    async submit() {
      this.error = "";
      if (this.password.length < 6) { this.error = "Please use at least 6 characters."; return; }
      if (this.password !== this.confirm) { this.error = "The two passwords don't match."; return; }
      this.busy = true;
      try {
        const res = await fetch("/api/v1/auth/reset-password", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: this.token, password: this.password }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Couldn't change the password.");
        this.done = data.message;
      } catch (e) {
        this.error = e.message;
      } finally { this.busy = false; }
    },
  },
  template: `
    <main class="s-auth">
      <div class="s-auth-card">
        <img src="/static/logo.png" alt="" class="s-auth-logo">
        <h1>Choose a new password</h1>
        <p class="s-sub">Use something you'll remember but others won't guess.</p>
        <div v-if="!token" class="alert alert-warning">This link is incomplete. Please open the link from your email again.</div>
        <template v-else-if="done">
          <div class="alert alert-success" role="status">{{ done }}</div>
          <router-link to="/login" class="btn btn-primary btn-lg btn-block">Log in</router-link>
        </template>
        <form v-else @submit.prevent="submit" novalidate>
          <div class="form-group">
            <label for="rp-pass">New password</label>
            <input id="rp-pass" v-model="password" :type="show ? 'text' : 'password'" class="form-control form-control-lg" autocomplete="new-password">
          </div>
          <div class="form-group">
            <label for="rp-pass2">Type it again</label>
            <input id="rp-pass2" v-model="confirm" :type="show ? 'text' : 'password'" class="form-control form-control-lg" autocomplete="new-password">
          </div>
          <div class="form-check mb-3">
            <input id="rp-show" v-model="show" type="checkbox" class="form-check-input">
            <label for="rp-show" class="form-check-label">Show passwords</label>
          </div>
          <div v-if="error" class="alert alert-danger" role="alert">{{ error }}
            <router-link v-if="/expired|used|valid/.test(error)" to="/forgot-password" class="d-block mt-1">Ask for a new link</router-link>
          </div>
          <button class="btn btn-primary btn-lg btn-block" :disabled="busy">{{ busy ? "Saving..." : "Save new password" }}</button>
        </form>
      </div>
    </main>
  `,
});
