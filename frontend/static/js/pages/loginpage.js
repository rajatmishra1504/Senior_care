Vue.component("loginpage-component", {
  data: function () {
    return {
      email: "",
      password: "",
      errorMessage: "",
      showPassword: false,
      busy: false,
    };
  },
  methods: {
    login: function () {
      var self = this;
      if (!this.email || !this.password) {
        this.errorMessage = "Please enter your email and password.";
        return;
      }
      this.errorMessage = "";
      this.busy = true;
      fetch("/api/v1/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: this.email,
          password: this.password,
        }),
      })
        .then(function (response) {
          return response.json().then(function (data) {
            if (response.ok) {
              // Store both access and refresh tokens
              sessionStorage.setItem("token", data.access_token);
              sessionStorage.setItem("role", data.role);
              
              // Store in localStorage for persistence
              localStorage.setItem("access_token", data.access_token);
              if (data.refresh_token) {
                localStorage.setItem("refresh_token", data.refresh_token);
              }
              
              // Store token expiration time for automatic refresh
              if (data.expires_in) {
                const expirationTime = Date.now() + (data.expires_in * 1000);
                localStorage.setItem("token_expires_at", expirationTime);
              }

              if (data.role === "family") {
                window.location.href = "/family/dashboard";
              } else if (data.role === "caregiver") {
                window.location.href = "/caregiver/dashboard";
              } else {
                window.location.href = "/senior/dashboard";
              }
            } else {
              self.busy = false;
              self.errorMessage = data.error === "Invalid credentials" ? "That email and password don't match. Please try again." : (data.error || "Couldn't log in.");
            }
          });
        })
        .catch(function () {
          self.busy = false;
          self.errorMessage = "Couldn't reach Saathi. Check your internet connection and try again.";
        });
    },
  },
  template: `
    <main class="s-auth">
      <div class="s-auth-card">
        <img src="/static/logo.png" alt="" class="s-auth-logo">
        <h1>Welcome back</h1>
        <p class="s-sub">Log in to Saathi to see your day, your family and your reminders.</p>
        <form @submit.prevent="login" novalidate>
          <div class="form-group">
            <label for="email">Email</label>
            <div class="s-input-icon">
              <i class="fas fa-envelope"></i>
              <input v-model="email" type="email" class="form-control form-control-lg" id="email" autocomplete="email" required>
            </div>
          </div>
          <div class="form-group">
            <label for="password">Password</label>
            <div class="s-input-icon">
              <i class="fas fa-lock"></i>
              <input v-model="password" :type="showPassword ? 'text' : 'password'" class="form-control form-control-lg"
                     id="password" autocomplete="current-password" required style="padding-right: 3rem;">
              <button type="button" class="btn btn-link" @click="showPassword = !showPassword"
                      :aria-label="showPassword ? 'Hide password' : 'Show password'"
                      style="position: absolute; right: 8px; top: 50%; transform: translateY(-50%);">
                <i class="fas" :class="showPassword ? 'fa-eye-slash' : 'fa-eye'"></i>
              </button>
            </div>
          </div>
          <div class="text-right" style="margin-top: -6px; margin-bottom: 14px;">
            <router-link to="/forgot-password" class="small font-weight-bold">Forgot password?</router-link>
          </div>
          <div v-if="errorMessage" class="alert alert-danger" role="alert">{{ errorMessage }}</div>
          <button type="submit" class="btn btn-primary btn-lg btn-block" :disabled="busy">
            {{ busy ? "Logging in..." : "Log in" }}
          </button>
        </form>
        <p class="text-center mt-4 mb-0">
          New to Saathi? <router-link to="/register">Create an account</router-link>
        </p>
      </div>
    </main>
  `,
});
