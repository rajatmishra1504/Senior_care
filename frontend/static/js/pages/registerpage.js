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
    <div class="container mt-5 text-center fade-in">
      <div class="row justify-content-center mt-4">
        <div class="col-md-5">
          <div class="card shadow-lg p-4 rounded border-0 bg-white">
            <h2 class="text-center text-dark mb-4">Register</h2>
            <form @submit.prevent="register" enctype="multipart/form-data">
              
              <div class="form-group text-left">
                <label for="username" class="font-weight-bold">Username</label>
                <input v-model="username" type="text" class="form-control" id="username" required>
              </div>

              <div class="form-group text-left">
                <label for="email" class="font-weight-bold">Email Address</label>
                <input v-model="email" type="email" class="form-control" id="email" required>
              </div>

              <div class="form-group text-left">
                <label for="password" class="font-weight-bold">Password</label>
                <input v-model="password" type="password" class="form-control" id="password" required>
              </div>

              <div class="form-group text-left">
                <label for="confirmPassword" class="font-weight-bold">Confirm Password</label>
                <input v-model="confirmPassword" type="password" class="form-control" id="confirmPassword" required>
              </div>

              <div class="form-group text-left">
                <label for="role" class="font-weight-bold">Select Role</label>
                <select v-model="role" class="form-control" id="role" required>
                  <option value="">Choose...</option>
                  <option value="caregiver">Caregiver</option>
                  <option value="senior">Senior</option>
                  <option value="family">Family Member</option>
                </select>
              </div>
              
              <div class="form-group text-left">
                <label for="contactNumber" class="font-weight-bold">Contact Number</label>
                <input v-model="contactNumber" type="text" class="form-control" id="contactNumber" required>
              </div>

              <!-- Profile Picture Upload Section -->
              <div class="form-group text-left">
                <label for="profilePicture" class="font-weight-bold">Profile Picture</label>
                <input @change="handleProfilePictureUpload" type="file" class="form-control" id="profilePicture" accept="image/*">
                <small class="text-muted">Upload your profile picture (optional)</small>
                
                <!-- Profile Picture Preview -->
                <div v-if="profilePicturePreview" class="mt-3 text-center">
                  <img :src="profilePicturePreview" width="100" height="100" class="rounded-circle border" alt="Profile Preview">
                  <p class="small text-muted mt-1">Preview</p>
                </div>
              </div>

              <p class="text-danger text-center">{{ errorMessage }}</p>
              <p class="text-success text-center">{{ successMessage }}</p>

              <button type="submit" class="btn btn-outline-secondary btn-block animate-hover">Register</button>
            </form>
          </div>
        </div>
      </div>

      <!-- Footer Section -->
      <div class="text-center mt-5 pb-3 text-dark">
        &copy; 2025 Saathi. All rights reserved.
      </div>
    </div>
  `,
});