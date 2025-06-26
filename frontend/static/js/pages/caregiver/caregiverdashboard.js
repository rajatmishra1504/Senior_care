  Vue.component("caregiver-dashboard", {
    data() {
    return {
      user: { username: "", email: "" }, // User profile details
      passwordFields: { old_password: "", new_password: "" }, // Separate password fields
      showEditProfile: false, // Control modal visibility
    };
  },
  methods: {
    fetchUserProfile() {
      fetch("/api/user-profile", {
        headers: { Authorization: `Bearer ${sessionStorage.getItem("token")}` }
      })
        .then(response => response.json())
        .then(data => {
          this.user.username = data.username;
          this.user.email = data.email;
        })
        .catch(error => console.error("Error fetching profile:", error));
    },
    updateProfile() {
      const updatedData = {
        username: this.user.username,
        email: this.user.email,
      };

      // If passwords are provided, include them in the request
      if (this.passwordFields.old_password && this.passwordFields.new_password) {
        updatedData.old_password = this.passwordFields.old_password;
        updatedData.new_password = this.passwordFields.new_password;
      }

      fetch("/api/user-profile", {
        method: "PUT",
        headers: {
          "Authorization": `Bearer ${sessionStorage.getItem("token")}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(updatedData)
      })
        .then(response => response.json())
        .then(data => {
          if (data.error) {
            alert(`Error: ${data.error}`);
          } else {
            alert("Profile updated successfully!");
            this.showEditProfile = false;
            this.fetchUserProfile();
            this.passwordFields = { old_password: "", new_password: "" }; // Clear password fields
          }
        })
        .catch(error => console.error("Error updating profile:", error));
    },
  },
  mounted() {
    this.fetchUserProfile();
  },
    template: `      
      <div class="container mt-3 text-center">
        <div class="bg-light p-3 rounded shadow-sm border">
          <h3 class="font-weight-bold text-dark">Welcome, {{ user.username }} Caregiver!</h3>
          <button class="btn btn-sm btn-outline-dark" @click="showEditProfile = true">Edit Profile</button>
        </div>
        <!-- Edit Profile Modal -->
        <div v-if="showEditProfile" class="modal fade show d-block" tabindex="-1">
          <div class="modal-dialog">
            <div class="modal-content">
              <div class="modal-header">
                <h5 class="modal-title">Edit Profile</h5>
              </div>

              <div class="modal-body">
                <form @submit.prevent="updateProfile">
                  <div class="mb-3">
                    <label class="form-label">Username</label>
                    <input type="text" v-model="user.username" class="form-control" required>
                  </div>

                  <div class="mb-3">
                    <label class="form-label">Email</label>
                    <input type="email" v-model="user.email" class="form-control" required>
                  </div>

                  <h6 class="mt-3">Change Password (Optional)</h6>

                  <div class="mb-3">
                    <label class="form-label">Old Password</label>
                    <input type="password" v-model="passwordFields.old_password" class="form-control">
                  </div>

                  <div class="mb-3">
                    <label class="form-label">New Password</label>
                    <input type="password" v-model="passwordFields.new_password" class="form-control">
                  </div>

                  <button type="submit" class="btn btn-primary">Save</button>
                  <button type="button" class="btn btn-secondary ms-2" @click="showEditProfile = false">Cancel</button>
                </form>
              </div>
            </div>
          </div>
        </div>
      </div>
    `,
  });