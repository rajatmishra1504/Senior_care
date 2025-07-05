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
    <div style="min-height: 100vh; background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%); padding: 40px 0;">
  <div class="container text-center">
    <div class="p-4 rounded shadow border-0 mb-4"
         style="background: rgba(255, 255, 255, 0.2); backdrop-filter: blur(15px); border: 1px solid rgba(255,255,255,0.3);">
      <h2 class="text-dark mb-3">{{ message }}</h2>
      <p class="text-dark">This is where you can explore new activities, resources, and recommendations.</p>
    </div>

    <div class="row g-4">
      <div class="col-12 col-sm-6 col-md-3" v-for="(section, idx) in [
        { key: 'news', label: 'NEWS', color: '#ccffe6' },
        { key: 'diet', label: 'DIETARY TIPS', color: '#dce0f1' },
        { key: 'exercise', label: 'EXERCISE TIPS', color: '#f1dfce' },
        { key: 'entertainment', label: 'ENTERTAINMENT', color: '#e5e9c6' }
      ]" :key="section.key">
        <div class="border-0 p-3 shadow rounded"
             :style="{ backgroundColor: section.color, cursor: 'pointer', transition: 'transform 0.3s ease', borderRadius: '20px' }"
             @mouseover="hover=true" @mouseout="hover=false"
             @click="selectSection(section.key)">
          <button class="btn btn-sm w-100 fw-bold text-dark rounded-pill" style="background: white;">
            {{ section.label }}
          </button>
        </div>
      </div>
    </div>

    <div class="mt-5 text-start">
      <div v-if="selectedSection" class="p-4 bg-white border rounded shadow-sm"
           style="background: rgba(255,255,255,0.8); backdrop-filter: blur(10px); border-radius: 20px;">
        <h4 class="text-primary">
          {{ selectedSection === 'news' ? 'Latest News' :
             selectedSection === 'diet' ? 'Dietary Tips' :
             selectedSection === 'exercise' ? 'Exercise Tips' :
             'Entertainment' }}
        </h4>
        <p class="text-dark">
          {{ selectedSection === 'news'
             ? 'Stay updated with current events, healthcare updates, and senior-friendly news highlights.'
             : selectedSection === 'diet'
             ? 'Explore healthy meal plans, nutrition facts, and hydration reminders tailored for seniors.'
             : selectedSection === 'exercise'
             ? 'Learn simple, safe exercises and movement routines to keep you active and healthy.'
             : 'Discover books, shows, music, puzzles, and hobbies to enjoy your free time.' }}
        </p>
      </div>
    </div>
  </div>
</div>

  `
});