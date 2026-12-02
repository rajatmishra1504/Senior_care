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
      roles: [
        { value: "senior", label: "Senior", icon: "fa-person-walking-with-cane" },
        { value: "family", label: "Family", icon: "fa-house-user" },
        { value: "caregiver", label: "Caregiver", icon: "fa-user-nurse" },
      ],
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

      this.errorMessage = "";
      if (!this.role) {
        this.errorMessage = "Please choose whether you are a senior, family member or caregiver.";
        return;
      }
      if (!this.username || !this.email || !this.password || !this.contactNumber) {
        this.errorMessage = "Please fill in your name, phone, email and password.";
        return;
      }
      if (this.password.length < 6) {
        this.errorMessage = "Please use a password of at least 6 characters.";
        return;
      }
      if (this.password !== this.confirmPassword) {
        this.errorMessage = "The two passwords don't match.";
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
              window.location.href = "/login";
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
    <main class="s-auth">
      <div class="s-auth-card s-wide">
        <img src="/static/logo.png" alt="" class="s-auth-logo">
        <h1>Create your account</h1>
        <p class="s-sub">It takes a minute. You can change these details later.</p>
        <form @submit.prevent="register" enctype="multipart/form-data" novalidate>
          <label class="d-block">I am a</label>
          <div class="s-role-picker mb-4" role="radiogroup" aria-label="Account type">
            <button v-for="r in roles" :key="r.value" type="button" class="s-role" role="radio"
                    :aria-checked="role === r.value" :class="{ 's-selected': role === r.value }" @click="role = r.value">
              <i class="fas" :class="r.icon"></i>{{ r.label }}
            </button>
          </div>

          <div class="row">
            <div class="col-md-6 form-group">
              <label for="reg-name">Your name</label>
              <input id="reg-name" v-model="username" type="text" class="form-control" autocomplete="name" required>
            </div>
            <div class="col-md-6 form-group">
              <label for="reg-phone">Phone number</label>
              <input id="reg-phone" v-model="contactNumber" type="tel" class="form-control" autocomplete="tel" required>
            </div>
            <div class="col-md-6 form-group">
              <label for="reg-email">Email</label>
              <input id="reg-email" v-model="email" type="email" class="form-control" autocomplete="email" required>
            </div>
            <div class="col-md-6 form-group">
              <label for="reg-dob">Date of birth <span class="text-muted font-weight-normal">(optional)</span></label>
              <input id="reg-dob" v-model="dateOfBirth" type="date" class="form-control">
            </div>
            <div class="col-md-6 form-group">
              <label for="reg-pass">Password</label>
              <input id="reg-pass" v-model="password" type="password" class="form-control" autocomplete="new-password" required>
            </div>
            <div class="col-md-6 form-group">
              <label for="reg-pass2">Confirm password</label>
              <input id="reg-pass2" v-model="confirmPassword" type="password" class="form-control" autocomplete="new-password" required>
            </div>
          </div>

          <h2 class="s-section-title" style="margin-top: 8px;"><i class="fas fa-location-dot text-muted"></i>Where you live</h2>
          <p class="small text-muted" style="margin-top: -6px;">Used to find hospitals and doctors near you.</p>
          <div class="row">
            <div class="col-md-4 form-group">
              <label for="reg-city">City</label>
              <input id="reg-city" v-model="city" type="text" class="form-control" autocomplete="address-level2">
            </div>
            <div class="col-md-4 form-group">
              <label for="reg-state">State</label>
              <input id="reg-state" v-model="state" type="text" class="form-control" autocomplete="address-level1">
            </div>
            <div class="col-md-4 form-group">
              <label for="reg-country">Country</label>
              <input id="reg-country" v-model="country" type="text" class="form-control" autocomplete="country-name">
            </div>
          </div>

          <div class="form-group">
            <label for="reg-photo">Profile photo <span class="text-muted font-weight-normal">(optional)</span></label>
            <div class="d-flex align-items-center" style="gap: 14px;">
              <img :src="profilePicturePreview || '/static/profile-placeholder.png'" alt="" class="s-avatar">
              <input id="reg-photo" type="file" class="form-control-file" accept="image/*" @change="handleProfilePictureUpload">
            </div>
          </div>

          <div v-if="errorMessage" class="alert alert-danger" role="alert">{{ errorMessage }}</div>
          <div v-if="successMessage" class="alert alert-success" role="status">{{ successMessage }}</div>
          <button type="submit" class="btn btn-primary btn-lg btn-block">Create account</button>
          <p class="small text-muted text-center mt-3 mb-0">
            By creating an account you agree to the <router-link to="/terms">terms</router-link>
            and <router-link to="/privacy">privacy policy</router-link>.
          </p>
        </form>
        <p class="text-center mt-4 mb-0">Already have an account? <router-link to="/login">Log in</router-link></p>
      </div>
    </main>
  `,
});
