Vue.component("settings-page", {
  data() {
    return {
      activeCategory: "Display & Appearance"
    };
  },
  methods: {
    setCategory(category) {
      this.activeCategory = category;
    }
  },
  template: `
<<<<<<< HEAD
    <div style="min-height: 100vh; background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%); padding: 40px 0;">
      <div class="container">
        <!-- Settings Header -->
        <div class="p-5 shadow-lg text-center"
             style="background: white; border-radius: 20px;">
          <h2 class="fw-bold text-dark mb-3">Settings</h2>
          <p class="text-dark">Adjust your preferences, privacy options, and account settings.</p>
=======
    <div class="container mt-4 text-center" style="background: linear-gradient(135deg, rgb(231, 148, 240) 0%, #e3f2fd 100%);">
      <!-- Settings Header -->
      <div class="bg-light p-4 rounded shadow-sm border" style="background: linear-gradient(135deg, rgb(231, 148, 240) 0%, #e3f2fd 100%);">
        <h2 class="text-dark mb-3">Welcome to the Settings Page!</h2>
        <p>Here you can adjust your preferences, privacy options, and account settings.</p>
      </div>

      <div class="row" style="background: linear-gradient(135deg, #e3f2fd 0%,rgb(228, 36, 249) 100%);">
        <!-- Sidebar -->
        <div class="col-md-4" style="background: linear-gradient(135deg, #e3f2fd 0%,rgb(231, 148, 240) 100%);">
          <ul class="list-group">
            <li 
              class="list-group-item"
              :class="{ active: activeCategory === 'Account' }"
              @click="setCategory('Account')"
              style="cursor: pointer; background: linear-gradient(135deg, #e3f2fd 0%,rgb(231, 148, 240) 100%);"
            >Account</li>

            <li 
              class="list-group-item"
              :class="{ active: activeCategory === 'Display & Appearance' }"
              @click="setCategory('Display & Appearance')"
              style="cursor: pointer; background: linear-gradient(135deg, #e3f2fd 0%,rgb(231, 148, 240) 100%);"
            >Display & Appearance</li>

            <li 
              class="list-group-item"
              :class="{ active: activeCategory === 'Notifications' }"
              @click="setCategory('Notifications')"
              style="cursor: pointer; background: linear-gradient(135deg, #e3f2fd 0%,rgb(231, 148, 240) 100%);"
            >Notifications</li>

            <li 
              class="list-group-item"
              :class="{ active: activeCategory === 'Privacy' }"
              @click="setCategory('Privacy')"
              style="cursor: pointer; background: linear-gradient(135deg, #e3f2fd 0%,rgb(231, 148, 240) 100%);"
            >Privacy</li>

            <li 
              class="list-group-item"
              :class="{ active: activeCategory === 'App Tutorial' }"
              @click="setCategory('App Tutorial')"
              style="cursor: pointer; background: linear-gradient(135deg, #e3f2fd 0%,rgb(231, 148, 240) 100%);"
            >App Tutorial</li>
          </ul>
>>>>>>> caregiver_dashboard
        </div>

        <div class="row mt-4">
          <!-- Sidebar -->
          <div class="col-md-4">
            <ul class="list-group shadow-sm" 
                style="border-radius: 16px; overflow: hidden;">
              <li 
                class="list-group-item text-dark fw-semibold"
                :class="{ active: activeCategory === 'Account' }"
                @click="setCategory('Account')"
                style="cursor: pointer; background: white; backdrop-filter: blur(10px); border: none;"
              >Account</li>
              <li 
                class="list-group-item text-dark fw-semibold"
                :class="{ active: activeCategory === 'Display & Appearance' }"
                @click="setCategory('Display & Appearance')"
                style="cursor: pointer; background: rgba(196, 193, 193, 0.4); backdrop-filter: blur(10px); border: none;"
              >Display & Appearance</li>
              <li 
                class="list-group-item text-dark fw-semibold"
                :class="{ active: activeCategory === 'Notifications' }"
                @click="setCategory('Notifications')"
                style="cursor: pointer; background: white; backdrop-filter: blur(10px); border: none;"
              >Notifications</li>
              <li 
                class="list-group-item text-dark fw-semibold"
                :class="{ active: activeCategory === 'Privacy' }"
                @click="setCategory('Privacy')"
                style="cursor: pointer; background: rgba(196, 193, 193, 0.4); backdrop-filter: blur(10px); border: none;"
              >Privacy</li>
              <li 
                class="list-group-item text-dark fw-semibold"
                :class="{ active: activeCategory === 'App Tutorial' }"
                @click="setCategory('App Tutorial')"
                style="cursor: pointer; background: white; backdrop-filter: blur(10px); border: none;"
              >App Tutorial</li>
            </ul>
          </div>

          <!-- Main Content -->
          <div class="col-md-8 mt-4 mt-md-0">
            <div class="p-4 shadow-lg"
             style="background: white; border-radius: 20px;">
              <!-- Display & Appearance -->
              <div v-if="activeCategory === 'Display & Appearance'">
                <div class="row g-3 text-center">
                  <div class="col-6">
                    <button class="btn btn-lg fw-semibold w-100"
                      style="background: linear-gradient(45deg, #6a11cb, #2575fc); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.2);">
                      Font Size
                    </button>
                  </div>
                  <div class="col-6">
                    <button class="btn btn-lg fw-semibold w-100"
                      style="background: linear-gradient(45deg,rgb(240, 43, 43), #eb5757); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.2);">
                      Brightness
                    </button>
                  </div>
                  <div class="col-6">
                    <button class="btn btn-lg fw-semibold w-100"
                      style="background: linear-gradient(45deg, #20c997, #17a085); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.2);">
                      Color Scheme
                    </button>
                  </div>
                  <div class="col-6">
                    <button class="btn btn-lg fw-semibold w-100"
                      style="background: linear-gradient(45deg,rgb(66, 176, 77),rgb(124, 173, 71)); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.2);">
                      Navigation Bar
                    </button>
                  </div>
                  <div class="col-6">
                    <button class="btn btn-lg fw-semibold w-100"
                      style="background: linear-gradient(45deg, #e83e8c, #d21d72); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.2);">
                      Theme
                    </button>
                  </div>
                  <div class="col-6">
                    <button class="btn btn-lg fw-semibold w-100"
                      style="background: linear-gradient(45deg, #007bff, #0056b3); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.2);">
                      Touch Sensitivity
                    </button>
                  </div>
                </div>
              </div>

              <!-- Account -->
              <div v-if="activeCategory === 'Account'">
                <div class="row g-3 text-center">
                  <div class="col-6">
                    <button class="btn btn-lg fw-semibold w-100"
                      style="background: linear-gradient(45deg, #6f42c1, #563d7c); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.2);">
                      DOB
                    </button>
                  </div>
                  <div class="col-6">
                    <button class="btn btn-lg fw-semibold w-100"
                      style="background: linear-gradient(45deg, #28a745, #20c997); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.2);">
                      Email ID
                    </button>
                  </div>
                  <div class="col-6">
                    <button class="btn btn-lg fw-semibold w-100"
                      style="background: linear-gradient(45deg, #fd7e14, #e8560e); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.2);">
                      Contact
                    </button>
                  </div>
                  <div class="col-6">
                    <button class="btn btn-lg fw-semibold w-100"
                      style="background: linear-gradient(45deg, #ffc107, #e0a800); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.2);">
                      Linked Accounts
                    </button>
                  </div>
                  <div class="col-6">
                    <button class="btn btn-lg fw-semibold w-100"
                      style="background: linear-gradient(45deg, #e83e8c, #d21d72); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.2);">
                      Status
                    </button>
                  </div>
                  <div class="col-6">
                    <button class="btn btn-lg fw-semibold w-100"
                      style="background: linear-gradient(45deg, #007bff, #0056b3); color: white; border: none; border-radius: 12px; box-shadow: 0 4px 10px rgba(0,0,0,0.2);">
                      Language
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `
});
