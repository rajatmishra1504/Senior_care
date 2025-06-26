Vue.component("explore-page", {
  data() {
    return {
      message: "Welcome to the Explore Page!",
      selectedSection: "", // Tracks which card was clicked
    };
  },
  methods: {
    selectSection(section) {
      this.selectedSection = section;
    }
  },
  template: `
    <div class="container mt-4 text-center">
      <div class="bg-light p-4 rounded shadow-sm border mb-4">
        <h2 class="text-dark mb-3">{{ message }}</h2>
        <p>This is where you can explore new activities, resources, and recommendations.</p>
      </div>

      <!-- Cards -->
      <div class="row g-4">
        <div class="col-12 col-sm-6 col-md-3">
          <div class="border p-3 h-100">
            <button class="btn btn-sm w-100 fw-bold text-dark" style="background-color: #ccffe6;" @click="selectSection('news')">NEWS</button>
          </div>
        </div>
        <div class="col-12 col-sm-6 col-md-3">
          <div class="border p-3 h-100">
            <button class="btn btn-sm w-100 fw-bold text-dark border" style="background-color:rgb(198, 198, 220);" @click="selectSection('diet')">DIETARY TIPS</button>
          </div>
        </div>
        <div class="col-12 col-sm-6 col-md-3">
          <div class="border p-3 h-100">
            <button class="btn btn-sm w-100 fw-bold text-dark border" style="background-color:rgb(226, 204, 185);" @click="selectSection('exercise')">EXERCISE TIPS</button>
          </div>
        </div>
        <div class="col-12 col-sm-6 col-md-3">
          <div class="border p-3 h-100">
            <button class="btn btn-sm w-100 fw-bold text-dark border" style="background-color:rgb(215, 219, 179);" @click="selectSection('entertainment')">ENTERTAINMENT</button>
          </div>
        </div>
      </div>

      <!-- Section Content -->
      <div class="mt-5 text-start">
        <div v-if="selectedSection === 'news'" class="p-4 bg-white border rounded shadow-sm">
          <h4>Latest News</h4>
          <p>Stay updated with current events, healthcare updates, and senior-friendly news highlights.</p>
        </div>
        <div v-else-if="selectedSection === 'diet'" class="p-4 bg-white border rounded shadow-sm">
          <h4>Dietary Tips</h4>
          <p>Explore healthy meal plans, nutrition facts, and hydration reminders tailored for seniors.</p>
        </div>
        <div v-else-if="selectedSection === 'exercise'" class="p-4 bg-white border rounded shadow-sm">
          <h4>Exercise Tips</h4>
          <p>Learn simple, safe exercises and movement routines to keep you active and healthy.</p>
        </div>
        <div v-else-if="selectedSection === 'entertainment'" class="p-4 bg-white border rounded shadow-sm">
          <h4>Entertainment</h4>
          <p>Discover books, shows, music, puzzles, and hobbies to enjoy your free time.</p>
        </div>
      </div>
    </div>
  `
});