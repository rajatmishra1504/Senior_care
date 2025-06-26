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
    <div class="container mt-4 text-center">
      <!-- Settings Header -->
      <div class="bg-light p-4 rounded shadow-sm border">
        <h2 class="text-dark mb-3">Welcome to the Settings Page!</h2>
        <p>Here you can adjust your preferences, privacy options, and account settings.</p>
      </div>

      <div class="row">
        <!-- Sidebar -->
        <div class="col-md-4">
          <ul class="list-group">
            <li 
              class="list-group-item"
              :class="{ active: activeCategory === 'Account' }"
              @click="setCategory('Account')"
              style="cursor: pointer;"
            >Account</li>

            <li 
              class="list-group-item"
              :class="{ active: activeCategory === 'Display & Appearance' }"
              @click="setCategory('Display & Appearance')"
              style="cursor: pointer;"
            >Display & Appearance</li>

            <li 
              class="list-group-item"
              :class="{ active: activeCategory === 'Notifications' }"
              @click="setCategory('Notifications')"
              style="cursor: pointer;"
            >Notifications</li>

            <li 
              class="list-group-item"
              :class="{ active: activeCategory === 'Privacy' }"
              @click="setCategory('Privacy')"
              style="cursor: pointer;"
            >Privacy</li>

            <li 
              class="list-group-item"
              :class="{ active: activeCategory === 'App Tutorial' }"
              @click="setCategory('App Tutorial')"
              style="cursor: pointer;"
            >App Tutorial</li>
          </ul>
        </div>

        <!-- Main Content Area -->
        <div class="col-md-8 mt-4 mt-md-0">
          <div class="border rounded p-4">
            <!-- Display & Appearance -->
            <div v-if="activeCategory === 'Display & Appearance'">
              <div class="row g-3 text-center">
                <div class="col-6 col-md-6">
                  <button class="btn btn-outline-dark w-100">Font Size</button>
                </div>
                <div class="col-6 col-md-6">
                  <button class="btn btn-outline-dark w-100">Brightness</button>
                </div>
                <div class="col-6 col-md-6">
                  <button class="btn btn-outline-dark w-100">Color Scheme</button>
                </div>
                <div class="col-6 col-md-6">
                  <button class="btn btn-outline-dark w-100">Navigation Bar</button>
                </div>
                <div class="col-6 col-md-6">
                  <button class="btn btn-outline-dark w-100">Theme</button>
                </div>
                <div class="col-6 col-md-6">
                  <button class="btn btn-outline-dark w-100">Touch Sensitivity/Visibility</button>
                </div>
              </div>
            </div>

            <!-- Account -->
            <div v-if="activeCategory === 'Account'">
              <div class="row g-3 text-center">
                <div class="col-6 col-md-6">
                  <button class="btn btn-outline-dark w-100">DOB</button>
                </div>
                <div class="col-6 col-md-6">
                  <button class="btn btn-outline-dark w-100">Email ID</button>
                </div>
                <div class="col-6 col-md-6">
                  <button class="btn btn-outline-dark w-100">Contact</button>
                </div>
                <div class="col-6 col-md-6">
                  <button class="btn btn-outline-dark w-100">Linked Accounts</button>
                </div>
                <div class="col-6 col-md-6">
                  <button class="btn btn-outline-dark w-100">Status</button>
                </div>
                <div class="col-6 col-md-6">
                  <button class="btn btn-outline-dark w-100">Language</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `
});
