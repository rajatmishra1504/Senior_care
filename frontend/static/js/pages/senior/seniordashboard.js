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
        // Dummy data for frontend testing (since backend not implemented yet)
        this.user.username = "Senior";
        this.user.email = "john.smith@email.com";
        this.user.profile_pic = "/static/senior1.jpeg";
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
    <div style="min-height: 100vh; width: 100%; background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%); padding: 40px 0;">      
      <div class="container text-center" style="background: rgba(255, 255, 255, 0.2); border-radius: 20px; backdrop-filter: blur(15px); border: 1px solid rgba(255, 255, 255, 0.3); box-shadow: 0 10px 30px rgba(0,0,0,0.15); padding: 30px;">
        <div class="bg-light p-4 rounded shadow-sm border">
          <h3 class="font-weight-bold text-dark mb-3">Welcome, {{ user.username }}</h3>
          <div class="d-flex justify-content-center align-items-center mb-3">
            <button class="btn btn-sm" 
                    style="background: linear-gradient(45deg, #6c757d, #495057); color: white; border: none; box-shadow: 0 2px 4px rgba(0,0,0,0.2); padding: 10px 20px; min-width: 130px; transition: all 0.3s ease;"
                    onmouseover="this.style.transform='scale(1.1)'; this.style.boxShadow='0 4px 8px rgba(0,0,0,0.3)'"
                    onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 2px 4px rgba(0,0,0,0.2)'"
                    @click="showEditProfile = true">
              <i class="fa fa-edit me-1"></i> Edit Profile
            </button>
            <!-- White spacer between buttons -->
            <div style="width: 20px; height: 40px; background-color: white; border-radius: 4px; border: 0px;"></div>
            <button class="btn btn-sm" 
                    style="background: linear-gradient(45deg, #17a2b8, #138496); color: white; border: none; box-shadow: 0 2px 4px rgba(0,0,0,0.2); padding: 10px 20px; min-width: 130px; transition: all 0.3s ease;"
                    onmouseover="this.style.transform='scale(1.1)'; this.style.boxShadow='0 4px 8px rgba(0,0,0,0.3)'"
                    onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 2px 4px rgba(0,0,0,0.2)'"
                    @click="openSettings">
              <i class="fa fa-cog me-1"></i> Settings
            </button>
          </div>
          <div class="mt-3 d-flex justify-content-center align-items-center">
            <input type="text" class="form-control w-25 me-2" placeholder="Search..." v-model="searchQuery">
            <button class="btn rounded-pill" 
                            style="background: linear-gradient(45deg, #007bff, #0056b3); color: white; border: none; padding: 10px 20px; box-shadow: 0 2px 4px rgba(0,0,0,0.2); transition: all 0.3s ease;"

                    @click="performSearch">
              <i class="fa fa-search me-1"></i> Search
            </button>
          </div>
        </div>

        <!-- First Row of Buttons -->
        <div class="row mt-4 gx-3 gy-3 justify-content-center mb-4">
          <div class="col-6 col-md-3">
            <button class="btn w-100 py-4" 
                    style="background: linear-gradient(45deg, #28a745, #20c997); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;"
                    onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                    onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 3px 6px rgba(0,0,0,0.2)'"
                    @click="goToTutorial">
              <i class="fa fa-graduation-cap d-block mb-2" style="font-size: 1.5em;"></i>
              App Tutorial
            </button>
          </div>
          <div class="col-6 col-md-3">
            <button class="btn w-100 py-4" 
                    style="background: linear-gradient(45deg, #6f42c1, #563d7c); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;"
                    onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                    onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 3px 6px rgba(0,0,0,0.2)'">
              <i class="fa fa-microphone d-block mb-2" style="font-size: 1.5em;"></i>
              Voice Assist
            </button>
          </div>
          <div class="col-6 col-md-3">
            <button class="btn w-100 py-4" 
                    style="background: linear-gradient(45deg, #fd7e14, #e8560e); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;"
                    onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                    onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 3px 6px rgba(0,0,0,0.2)'">
              <i class="fa fa-pills d-block mb-2" style="font-size: 1.5em;"></i>
              Medications
            </button>
          </div>
          <div class="col-6 col-md-3">
            <button class="btn w-100 py-4" 
                    style="background: linear-gradient(45deg, #20c997, #17a085); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;"
                    onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                    onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 3px 6px rgba(0,0,0,0.2)'">
              <i class="fa fa-running d-block mb-2" style="font-size: 1.5em;"></i>
              Daily Activities
            </button>
          </div>
        </div>

        <!-- Second Row of Buttons -->
        <div class="row gx-3 gy-3 justify-content-center">
          <div class="col-6 col-md-3">
            <button class="btn w-100 py-4" 
                    style="background: linear-gradient(45deg, #007bff, #0056b3); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;"
                    onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                    onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 3px 6px rgba(0,0,0,0.2)'">
              <i class="fa fa-phone d-block mb-2" style="font-size: 1.5em;"></i>
              Call
            </button>
          </div>
          <div class="col-6 col-md-3">
            <button class="btn w-100 py-4" 
                    style="background: linear-gradient(45deg, #ffc107, #e0a800); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;"
                    onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                    onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 3px 6px rgba(0,0,0,0.2)'">
              <i class="fa fa-envelope d-block mb-2" style="font-size: 1.5em;"></i>
              Messages
            </button>
          </div>
          <div class="col-6 col-md-3">
            <button class="btn w-100 py-4" 
                    style="background: linear-gradient(45deg, #e83e8c, #d21d72); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;"
                    onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                    onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 3px 6px rgba(0,0,0,0.2)'">
              <i class="fa fa-calendar d-block mb-2" style="font-size: 1.5em;"></i>
              Events
            </button>
          </div>
          <div class="col-6 col-md-3">
            <button class="btn w-100 py-4" 
                    style="background: linear-gradient(45deg, #6610f2, #520dc2); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;"
                    onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                    onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 3px 6px rgba(0,0,0,0.2)'"
                    @click="goToExplore">
              <i class="fa fa-compass d-block mb-2" style="font-size: 1.5em;"></i>
              Explore
            </button>
          </div>
        </div>

        <!-- Emergency Button -->
        <div class="mt-4">
          <button class="btn btn-lg rounded-pill px-5 py-3" 
                  style="background: linear-gradient(45deg, #dc3545, #c82333); color: white; border: none; box-shadow: 0 4px 8px rgba(0,0,0,0.3); font-weight: bold; transition: all 0.3s ease; animation: pulse 2s infinite;">
            <i class="fa fa-exclamation-triangle me-2" style="font-size: 1.2em;"></i>
            Emergency Button
          </button>
        </div>

<<<<<<< HEAD
        <!-- Themed Edit Profile Modal (Bluish, Clear, No Blur) -->
        <div v-if="showEditProfile" class="modal fade show d-block" tabindex="-1" style="background: rgba(248, 248, 248, 1); backdrop-filter: blur(6px);">
          <div class="modal-dialog modal-dialog-centered">
            <div class="modal-content" style="background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%); border-radius: 16px; border: none; box-shadow: 0 10px 30px rgba(0,0,0,0.2);">
              <div class="modal-header border-0">
                <h5 class="modal-title text-dark fw-bold">Edit Profile</h5>
=======
        <!-- Edit Profile Modal -->
        <div v-if="showEditProfile" class="modal fade show d-block" tabindex="-1" >
          <div class="modal-dialog">
            <div class="modal-content">
              <div class="modal-header">
                <h5 class="modal-title">Edit Profile</h5>
>>>>>>> caregiver_dashboard
              </div>

              <div class="modal-body">
                <form @submit.prevent="updateProfile">
                  <div class="mb-3">
                    <label class="form-label fw-semibold text-dark">Username</label>
                    <input type="text" v-model="user.username" class="form-control" required>
                  </div>

                  <div class="mb-3">
                    <label class="form-label fw-semibold text-dark">Email</label>
                    <input type="email" v-model="user.email" class="form-control" required>
                  </div>

                  <h6 class="mt-4 fw-semibold text-dark">Change Password (Optional)</h6>

                  <div class="mb-3">
                    <label class="form-label fw-semibold text-dark">Old Password</label>
                    <input type="password" v-model="passwordFields.old_password" class="form-control">
                  </div>

                  <div class="mb-3">
                    <label class="form-label fw-semibold text-dark">New Password</label>
                    <input type="password" v-model="passwordFields.new_password" class="form-control">
                  </div>

                  <div class="d-flex justify-content-end">
                    <button type="submit" class="btn me-2"
                            style="background: linear-gradient(45deg, #28a745, #20c997); color: white; border: none; border-radius: 12px; box-shadow: 0 2px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;"
                            onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                            onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 2px 6px rgba(0,0,0,0.2)'">
                      <i class="fa fa-save me-1"></i> Save
                    </button>
                    <button type="button" class="btn"
                            style="background: linear-gradient(45deg, #6c757d, #5a6268); color: white; border: none; border-radius: 12px; box-shadow: 0 2px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;"
                            onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                            onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 2px 6px rgba(0,0,0,0.2)'"
                            @click="showEditProfile = false">
                      <i class="fa fa-times me-1"></i> Cancel
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    `,
  });
  