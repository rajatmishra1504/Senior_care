Vue.component("loginpage-component", {
  data: function () {
    return {
      email: "",
      password: "",
      errorMessage: "",
    };
  },
  methods: {
    login: function () {
      var self = this;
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
              self.errorMessage = data.error || "Invalid credentials!";
            }
          });
        })
        .catch(function () {
          self.errorMessage = "An error occurred. Please try again.";
        });
    },
  },
  template: `
    <div style="min-height: 100vh; width: 100%; background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%); display: flex; align-items: center; justify-content: center;">
      <div class="p-5 shadow-lg text-center"
           style="background: rgba(255, 255, 255, 0.2); border-radius: 20px; backdrop-filter: blur(15px); border: 1px solid rgba(255, 255, 255, 0.3); box-shadow: 0 10px 30px rgba(0,0,0,0.15); max-width: 400px; width: 90%;">
        <h2 class="fw-bold text-dark mb-4">Login</h2>
        <form @submit.prevent="login">
          <div class="form-group text-left">
            <label for="email" class="fw-semibold">Email Address</label>
            <input v-model="email" type="email" class="form-control" id="email" required>
          </div>
          <div class="form-group text-left mt-3">
            <label for="password" class="fw-semibold">Password</label>
            <input v-model="password" type="password" class="form-control" id="password" required>
          </div>
          <p class="text-danger text-center mt-3">{{ errorMessage }}</p>
          <button type="submit" class="btn btn-lg fw-semibold w-100 mt-3"
                  style="background: linear-gradient(45deg, #6a11cb, #2575fc); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.1);">
            Login
          </button>
        </form>
      </div>
    </div>
  `,
});
