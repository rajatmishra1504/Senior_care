  Vue.component("senior-dashboard", {
    data() {
      return {
        user: { username: "", email: "" }, // User profile details
        passwordFields: { old_password: "", new_password: "" }, // Separate password fields
        showEditProfile: false,
      };
    },
    mounted() {
      this.fetchUserProfile();
    },
    template: `      
      <div class="container mt-3 text-center">
        <div class="bg-light p-3 rounded shadow-sm border">
          <h3 class="font-weight-bold text-dark">Welcome, {{ user.username }}!</h3>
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
  