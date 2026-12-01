/**
 * Account deletion (required by Google Play).
 *  - <delete-account-section>: shown at the bottom of each settings page
 *  - <delete-account-page>: public page at /delete-account, works without the app
 */
function saathiClearLogin() {
  try {
    sessionStorage.removeItem("token"); // also clears the saved login
    sessionStorage.removeItem("role");
    ["access_token", "refresh_token", "token_expires_at", "saathi_role"].forEach(function (k) {
      localStorage.removeItem(k);
    });
  } catch (e) {}
}

var SAATHI_DELETION_INFO = `
  <p class="mb-2">This permanently deletes:</p>
  <ul class="mb-3">
    <li>your profile, login and settings</li>
    <li>your messages and voice assistant conversations</li>
    <li>your reminders, medicines and connections with family and caregivers</li>
  </ul>
  <p class="mb-3"><strong>This cannot be undone.</strong></p>
`;

Vue.component("delete-account-section", {
  data: function () {
    return { open: false, password: "", confirmed: false, busy: false, error: "" };
  },
  methods: {
    async deleteAccount() {
      this.error = "";
      if (!this.password || !this.confirmed) {
        this.error = "Enter your password and tick the box to confirm.";
        return;
      }
      this.busy = true;
      try {
        const res = await fetch("/api/v1/account", {
          method: "DELETE",
          headers: {
            Authorization: "Bearer " + sessionStorage.getItem("token"),
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ password: this.password }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          this.error = data.error || "Could not delete your account. Please try again.";
          return;
        }
        saathiClearLogin();
        alert("Your account has been deleted.");
        window.location.href = "/";
      } catch (e) {
        this.error = "Could not reach the server. Check your internet connection.";
      } finally {
        this.busy = false;
      }
    },
  },
  template: `
    <div class="container my-4">
      <div class="card border-danger">
        <div class="card-body">
          <h4 class="text-danger mb-2"><i class="fas fa-user-slash mr-2"></i>Delete account</h4>
          <p class="text-muted mb-3">Remove your Saathi account and all of your data.</p>
          <button v-if="!open" class="btn btn-outline-danger btn-lg" @click="open = true">Delete my account</button>
          <div v-else>
            <div v-html="info"></div>
            <div class="form-group">
              <label for="delete-password"><strong>Your password</strong></label>
              <input id="delete-password" v-model="password" type="password" class="form-control form-control-lg" autocomplete="current-password">
            </div>
            <div class="form-check mb-3">
              <input id="delete-confirm" v-model="confirmed" type="checkbox" class="form-check-input">
              <label for="delete-confirm" class="form-check-label">I understand my account and data will be permanently deleted</label>
            </div>
            <div v-if="error" class="alert alert-danger">{{ error }}</div>
            <button class="btn btn-danger btn-lg mr-2" :disabled="busy" @click="deleteAccount">
              {{ busy ? "Deleting..." : "Permanently delete" }}
            </button>
            <button class="btn btn-secondary btn-lg" :disabled="busy" @click="open = false; password = ''; error = ''">Cancel</button>
          </div>
        </div>
      </div>
    </div>
  `,
  computed: { info: function () { return SAATHI_DELETION_INFO; } },
});

Vue.component("delete-account-page", {
  data: function () {
    return { email: "", password: "", confirmed: false, busy: false, error: "", done: false };
  },
  computed: { info: function () { return SAATHI_DELETION_INFO; } },
  methods: {
    async deleteAccount() {
      this.error = "";
      if (!this.email || !this.password || !this.confirmed) {
        this.error = "Enter your email and password and tick the box to confirm.";
        return;
      }
      this.busy = true;
      try {
        const res = await fetch("/api/v1/account/delete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: this.email, password: this.password }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          this.error = data.error || "Could not delete the account. Please try again.";
          return;
        }
        saathiClearLogin();
        this.done = true;
      } catch (e) {
        this.error = "Could not reach the server. Check your internet connection.";
      } finally {
        this.busy = false;
      }
    },
  },
  template: `
    <div class="container my-5" style="max-width: 640px;">
      <h1 class="mb-3">Delete your Saathi account</h1>
      <div v-if="done" class="alert alert-success">
        Your account and its data have been deleted.
      </div>
      <div v-else class="card">
        <div class="card-body">
          <div v-html="info"></div>
          <div class="form-group">
            <label for="del-email"><strong>Email</strong></label>
            <input id="del-email" v-model="email" type="email" class="form-control form-control-lg" autocomplete="email">
          </div>
          <div class="form-group">
            <label for="del-password"><strong>Password</strong></label>
            <input id="del-password" v-model="password" type="password" class="form-control form-control-lg" autocomplete="current-password">
          </div>
          <div class="form-check mb-3">
            <input id="del-confirm" v-model="confirmed" type="checkbox" class="form-check-input">
            <label for="del-confirm" class="form-check-label">I understand my account and data will be permanently deleted</label>
          </div>
          <div v-if="error" class="alert alert-danger">{{ error }}</div>
          <button class="btn btn-danger btn-lg" :disabled="busy" @click="deleteAccount">
            {{ busy ? "Deleting..." : "Permanently delete my account" }}
          </button>
        </div>
      </div>
    </div>
  `,
});
