Vue.component("registerpage-component", {
  data: function () {
    return {
      username: "",
      email: "",
      password: "",
      confirmPassword: "",
      role: "",
      contactNumber: "",
      profilePicture: null,
      profilePicturePreview: null,
      dateOfBirth: "",
      city: "",
      state: "",
      country: "",
      errorMessage: "",
      successMessage: "",
    };
  },
  methods: {
    handleProfilePictureUpload: function(event) {
      const file = event.target.files[0];
      if (file) {
        this.profilePicture = file;
        const reader = new FileReader();
        reader.onload = (e) => {
          this.profilePicturePreview = e.target.result;
        };
        reader.readAsDataURL(file);
      }
    },
    register: function () {
      var self = this;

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
      if (this.profilePicture) {
        formData.append("profile_picture", this.profilePicture);
      }
      
      // Add new personal information fields
      if (this.dateOfBirth) {
        formData.append("date_of_birth", this.dateOfBirth);
      }
      if (this.city) {
        formData.append("city", this.city);
      }
      if (this.state) {
        formData.append("state", this.state);
      }
      if (this.country) {
        formData.append("country", this.country);
      }

      fetch("/api/v1/auth/register", {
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
    <div style="min-height: 100vh; width: 100%; background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%); display: flex; align-items: center; justify-content: center;">
      <div class="p-5 shadow-lg text-center"
          style="background: rgba(255, 255, 255, 0.2); border-radius: 20px; backdrop-filter: blur(15px); border: 1px solid rgba(255, 255, 255, 0.3); box-shadow: 0 10px 30px rgba(0,0,0,0.15); max-width: 900px; width: 95%;">
        <h2 class="fw-bold text-dark mb-4">Register</h2>
        <form @submit.prevent="register" enctype="multipart/form-data">
          <div class="row">
            <div class="col-md-6 text-left">
              <label class="fw-semibold">Username</label>
              <input v-model="username" type="text" class="form-control" required>
            </div>
            <div class="col-md-6 text-left mt-3 mt-md-0">
              <label class="fw-semibold">Email Address</label>
              <input v-model="email" type="email" class="form-control" required>
            </div>

            <div class="col-md-6 text-left mt-3">
              <label class="fw-semibold">Password</label>
              <input v-model="password" type="password" class="form-control" required>
            </div>
            <div class="col-md-6 text-left mt-3">
              <label class="fw-semibold">Confirm Password</label>
              <input v-model="confirmPassword" type="password" class="form-control" required>
            </div>

            <div class="col-md-6 text-left mt-3">
              <label class="fw-semibold">Select Role</label>
              <select v-model="role" class="form-control" required>
                <option value="">Choose...</option>
                <option value="caregiver">Caregiver</option>
                <option value="senior">Senior</option>
                <option value="family">Family Member</option>
              </select>
            </div>
            <div class="col-md-6 text-left mt-3">
              <label class="fw-semibold">Contact Number</label>
              <input v-model="contactNumber" type="text" class="form-control" required>
            </div>
            <div class="col-md-6 text-left mt-3">
              <label class="fw-semibold">Date of Birth</label>
              <input v-model="dateOfBirth" type="date" class="form-control">
              <small class="text-muted">Optional</small>
            </div>
          </div>

          <!-- Address Information Section -->
          <div class="row mt-3">
            <div class="col-12">
              <h5 class="fw-bold text-dark mb-3">Address Information (Optional)</h5>
            </div>
            <div class="col-md-4 text-left">
              <label class="fw-semibold">City</label>
              <input v-model="city" type="text" class="form-control" placeholder="Enter your city">
            </div>
            <div class="col-md-4 text-left">
              <label class="fw-semibold">State/Province</label>
              <input v-model="state" type="text" class="form-control" placeholder="Enter your state">
            </div>
            <div class="col-md-4 text-left">
              <label class="fw-semibold">Country</label>
              <input v-model="country" type="text" class="form-control" placeholder="Enter your country">
            </div>
          </div>

          <div class="form-group text-left mt-4">
            <label class="fw-semibold">Profile Picture</label>
            <input @change="handleProfilePictureUpload" type="file" class="form-control" accept="image/*">
            <small class="text-muted">Upload your profile picture (optional)</small>

            <div v-if="profilePicturePreview" class="mt-3 text-center">
              <img :src="profilePicturePreview" width="100" height="100" class="rounded-circle border" alt="Profile Preview">
              <p class="small text-muted mt-1">Preview</p>
            </div>
          </div>

          <p class="text-danger text-center mt-3">{{ errorMessage }}</p>
          <p class="text-success text-center mt-1">{{ successMessage }}</p>

          <button type="submit" class="btn btn-lg fw-semibold w-100 mt-3"
                  style="background: linear-gradient(45deg, #ff6a00, #ee0979); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.1);">
            Register
          </button>
        </form>
      </div>
    </div>
  `,
});
