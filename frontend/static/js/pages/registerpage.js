Vue.component("registerpage-component", {
  data: function () {
    return {
      username: "",
      email: "",
      password: "",
      confirmPassword: "",
      role: "", // Added role field
      contactNumber: "",
      profilePicture: null,
      profilePicturePreview: null,
      errorMessage: "",
      successMessage: "",
    };
  },
  methods: {
    // Handle profile picture upload
    handleProfilePictureUpload: function(event) {
      const file = event.target.files[0];
      if (file) {
        this.profilePicture = file;
        
        // Create preview
        const reader = new FileReader();
        reader.onload = (e) => {
          this.profilePicturePreview = e.target.result;
        };
        reader.readAsDataURL(file);
      }
    },

    register: function () {
      var self = this; // Capture `this` for use inside fetch

      if (this.password !== this.confirmPassword) {
        this.errorMessage = "Passwords do not match!";
        return;
      }

      let formData = new FormData();
      formData.append("username", this.username);
      formData.append("email", this.email);
      formData.append("password", this.password);
      formData.append("role", this.role);
      formData.append("contact_number", this.contactNumber);
      
      // Add profile picture if uploaded
      if (this.profilePicture) {
        formData.append("profile_picture", this.profilePicture);
      }

      fetch("/auth/register", {
        method: "POST",
        body: formData,
      })
      .then(response => {
        if (!response.ok) throw response;
        return response.json();
      })
      .then(data => {
        if (data.message) {
          self.successMessage = "Registration successful! Redirecting to login...";
          setTimeout(() => {
            if (self.$router) {
              self.$router.push("/login");
            } else {
              window.location.href = "/static/js/pages/loginpage.js";
            }
          }, 2000);
        } else {
          self.errorMessage = data.error || "Registration failed!";
        }
      })
      .catch(async (errorResponse) => {
        try {
          const errorData = await errorResponse.json();
          self.errorMessage = errorData.error || "An error occurred.";
        } catch {
          self.errorMessage = "An error occurred. Please try again.";
        }
      });
    },
  },
  template: `
    <!-- Simple Register Page with Basic Gradient -->
    <div style="min-height: 100vh; background: linear-gradient(135deg, #FF6B6B,rgb(246, 178, 21)); display: flex; align-items: center; justify-content: center;">
      <div class="container">
        <div class="row justify-content-center">
          <div class="col-md-8 col-lg-6">
            <div class="card shadow" style="border-radius: 10px;">
              <div class="card-body p-4">
                
                <!-- Header -->
                <div class="text-center mb-4">
                  <h2 class="text-dark mb-2">Register</h2>
                  <p class="text-muted">Create your account</p>
                </div>

                <!-- Register Form -->
                <form @submit.prevent="register" enctype="multipart/form-data">
                  <div class="row">
                    <!-- Username Field -->
                    <div class="col-md-6 mb-3">
                      <label for="username" class="form-label">Username</label>
                      <input 
                        v-model="username" 
                        type="text" 
                        class="form-control" 
                        id="username" 
                        placeholder="Choose username"
                        required
                        style="border-radius: 5px;"
                      >
                    </div>

                    <!-- Email Field -->
                    <div class="col-md-6 mb-3">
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
                  </div>

                  <div class="row">
                    <!-- Password Field -->
                    <div class="col-md-6 mb-3">
                      <label for="password" class="form-label">Password</label>
                      <input 
                        v-model="password" 
                        type="password" 
                        class="form-control" 
                        id="password" 
                        placeholder="Create password"
                        required
                        style="border-radius: 5px;"
                      >
                    </div>

                    <!-- Confirm Password Field -->
                    <div class="col-md-6 mb-3">
                      <label for="confirmPassword" class="form-label">Confirm Password</label>
                      <input 
                        v-model="confirmPassword" 
                        type="password" 
                        class="form-control" 
                        id="confirmPassword" 
                        placeholder="Confirm password"
                        required
                        style="border-radius: 5px;"
                      >
                    </div>
                  </div>

                  <div class="row">
                    <!-- Role Selection -->
                    <div class="col-md-6 mb-3">
                      <label for="role" class="form-label">Select Role</label>
                      <select 
                        v-model="role" 
                        class="form-control" 
                        id="role" 
                        required
                        style="border-radius: 5px;"
                      >
                        <option value="">Choose your role...</option>
                        <option value="caregiver">Caregiver</option>
                        <option value="senior">Senior</option>
                        <option value="family">Family Member</option>
                      </select>
                    </div>

                    <!-- Contact Number Field -->
                    <div class="col-md-6 mb-3">
                      <label for="contactNumber" class="form-label">Contact Number</label>
                      <input 
                        v-model="contactNumber" 
                        type="text" 
                        class="form-control" 
                        id="contactNumber" 
                        placeholder="Enter phone number"
                        required
                        style="border-radius: 5px;"
                      >
                    </div>
                  </div>

                  <!-- Profile Picture Upload -->
                  <div class="mb-3">
                    <label for="profilePicture" class="form-label">Profile Picture (Optional)</label>
                    <input 
                      @change="handleProfilePictureUpload" 
                      type="file" 
                      class="form-control" 
                      id="profilePicture" 
                      accept="image/*"
                      style="border-radius: 5px;"
                    >
                  </div>

                  <!-- Error/Success Messages -->
                  <div v-if="errorMessage" class="alert alert-danger text-center mb-3" style="border-radius: 5px;">
                    {{ errorMessage }}
                  </div>
                  
                  <div v-if="successMessage" class="alert alert-success text-center mb-3" style="border-radius: 5px;">
                    {{ successMessage }}
                  </div>

                  <!-- Register Button -->
                  <button 
                    type="submit" 
                    class="btn btn-primary btn-lg w-100 mb-3" 
                    style="background: linear-gradient(45deg, #FF6B6B, #FF8E8E); border: none; border-radius: 5px;"
                  >
                    Create Account
                  </button>
                </form>

                <!-- Login Link -->
                <div class="text-center">
                  <p class="text-muted mb-0">Already have an account?</p>
                  <router-link to="/login" class="text-primary">Sign In</router-link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
});