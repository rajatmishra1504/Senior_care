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
      var self = this; // Capture `this` for use inside fetch
      fetch("/auth/login", {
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
              sessionStorage.setItem("token", data.access_token); // Store JWT token
              sessionStorage.setItem("role", data.role); // Store user role for redirection

              // Redirect user based on role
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
    <!-- Simple Login Page with Basic Gradient -->
    <div style="min-height: 100vh; background: linear-gradient(135deg, #4A90E2,rgb(166, 239, 22)); display: flex; align-items: center; justify-content: center;">
      <div class="container">
        <div class="row justify-content-center">
          <div class="col-md-6 col-lg-4">
            <div class="card shadow" style="border-radius: 10px;">
              <div class="card-body p-4">
                
                <!-- Header -->
                <div class="text-center mb-4">
                  <h2 class="text-dark mb-2">Login</h2>
                  <p class="text-muted">Sign in to your account</p>
                </div>

                <!-- Login Form -->
                <form @submit.prevent="login">
                  <!-- Email Field -->
                  <div class="form-group mb-3">
                    <label for="email" class="form-label">Email Address</label>
                    <input 
                      v-model="email" 
                      type="email" 
                      class="form-control" 
                      id="email" 
                      placeholder="Enter your email"
                      required
                      style="border-radius: 5px;"
                    >
                  </div>

                  <!-- Password Field -->
                  <div class="form-group mb-3">
                    <label for="password" class="form-label">Password</label>
                    <input 
                      v-model="password" 
                      type="password" 
                      class="form-control" 
                      id="password" 
                      placeholder="Enter your password"
                      required
                      style="border-radius: 5px;"
                    >
                  </div>

                  <!-- Error Message -->
                  <div v-if="errorMessage" class="alert alert-danger text-center" style="border-radius: 5px;">
                    {{ errorMessage }}
                  </div>

                  <!-- Login Button -->
                  <button 
                    type="submit" 
                    class="btn btn-primary btn-lg w-100 mb-3" 
                    style="background: linear-gradient(45deg, #4A90E2, #7B68EE); border: none; border-radius: 5px;"
                  >
                    Sign In
                  </button>
                </form>

                <!-- Register Link -->
                <div class="text-center">
                  <p class="text-muted mb-0">Don't have an account?</p>
                  <router-link to="/register" class="text-primary">Create Account</router-link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
});

