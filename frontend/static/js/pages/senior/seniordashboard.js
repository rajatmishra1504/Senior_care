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
    methods: {
      fetchUserProfile() {
        // Your existing fetch logic
      },
      performSearch() {
        console.log("Searching for:", this.searchQuery);
      },
      goToExplore() {
        this.$router.push("/senior/explore");
      },
      goToTutorial() {
        this.$router.push("/senior/tutorial");
      },
      openSettings() {
        this.$router.push("/senior/settings");
      },
    },
    template: `      
      <div class="container mt-3 text-center">
        <div class="bg-light p-3 rounded shadow-sm border">
          <h3 class="font-weight-bold text-dark">Welcome, {{ user.username }} Senior!</h3>
          <button class="btn btn-sm btn-outline-dark" @click="showEditProfile = true">Edit Profile</button>
          <button class="btn btn-sm btn-outline-dark" @click="openSettings">Settings</button>
          <div class="mt-3 d-flex justify-content-center align-items-center">
            <input type="text" class="form-control w-25 me-2" placeholder="Search..." v-model="searchQuery">
            <button class="btn btn-outline-primary" @click="performSearch">Search</button>
          </div>
        </div>

        <!-- First Row of Buttons -->
        <div class="row mt-4 gx-3 gy-3 justify-content-center mb-4">
          <div class="col-6 col-md-3">
            <button class="btn btn-outline-secondary w-100 py-4" @click="goToTutorial">App Tutorial</button>
          </div>
          <div class="col-6 col-md-3">
            <button class="btn btn-outline-secondary w-100 py-4">Voice Assist</button>
          </div>
          <div class="col-6 col-md-3">
            <button class="btn btn-outline-secondary w-100 py-4">Medications</button>
          </div>
          <div class="col-6 col-md-3">
            <button class="btn btn-outline-secondary w-100 py-4">Daily Activities / Exercises</button>
          </div>
        </div>

        <!-- Second Row of Buttons -->
        <div class="row gx-3 gy-3 justify-content-center">
          <div class="col-6 col-md-3">
            <button class="btn btn-outline-secondary w-100 py-4">Call</button>
          </div>
          <div class="col-6 col-md-3">
            <button class="btn btn-outline-secondary w-100 py-4">Messages</button>
          </div>
          <div class="col-6 col-md-3">
            <button class="btn btn-outline-secondary w-100 py-4">Events</button>
          </div>
          <div class="col-6 col-md-3">
            <button class="btn btn-outline-secondary w-100 py-4" @click="goToExplore">Explore</button>
          </div>
        </div>

        <!-- Emergency Button -->
        <div class="mt-4">
          <button class="btn btn-danger btn-lg rounded-pill px-5 py-3">Emergency Button</button>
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
  