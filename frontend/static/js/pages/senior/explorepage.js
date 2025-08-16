Vue.component("explore-page", {
  data() {
    return {
      message: "Explore!",
      selectedSection: "",
      newsHeadlines: [
        "Senior citizens to get priority in new health programs starting August.",
        "Local community launches wellness drive for elderly care.",
        "New government scheme offers discounts on medicines for seniors.",
        "Experts suggest simple yoga routines for daily senior fitness."
      ]
    };
  },
  methods: {
    selectSection(section) {
      this.selectedSection = section;
    }
  },
  template: `
    <div style="min-height: 100vh; background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%); padding: 50px 20px; font-family: 'Segoe UI', sans-serif;">
      <div class="container text-center">
        
        <!-- Header Card -->
        <div class="p-5 rounded shadow-lg border-0 mb-5 animate__animated animate__fadeInDown"
             style="background: white; border-radius: 25px;">
          <h2 class="text-dark mb-3 fw-bold display-6">{{ message }}</h2>
          <p class="text-muted fw-medium fs-5">Discover activities, resources, and recommendations designed for seniors.</p>
        </div>

        <!-- Explore Cards -->
        <div class="row g-4">
          <div class="col-12 col-sm-6 col-md-3" 
               v-for="(section, idx) in [
                 { key: 'news', label: 'NEWS', icon: '📰', gradient: 'linear-gradient(135deg, #ff9a9e, #fad0c4)' },
                 { key: 'diet', label: 'DIETARY TIPS', icon: '🥗', gradient: 'linear-gradient(135deg, #a1c4fd, #c2e9fb)' },
                 { key: 'exercise', label: 'EXERCISE TIPS', icon: '🏃‍♂️', gradient: 'linear-gradient(135deg, #d4fc79, #96e6a1)' },
                 { key: 'entertainment', label: 'ENTERTAINMENT', icon: '🎶', gradient: 'linear-gradient(135deg, #84fab0, #8fd3f4)' }
               ]" :key="section.key">

            <div class="p-4 shadow-lg border-0 h-100 animate__animated animate__fadeInUp"
                 :style="{ background: section.gradient, borderRadius: '25px', cursor: 'pointer', transition: 'all 0.3s ease' }"
                 @click="selectSection(section.key)"
                 @mouseenter="$event.currentTarget.style.transform='scale(1.08)'"
                 @mouseleave="$event.currentTarget.style.transform='scale(1)'">
              
              <div class="d-flex flex-column align-items-center">
                <span style="font-size: 2.5rem;">{{ section.icon }}</span>
                <h5 class="text-dark fw-bold mt-3">{{ section.label }}</h5>
              </div>
            </div>
          </div>
        </div>

        <!-- Details Section -->
        <div class="mt-5 text-start animate__animated animate__fadeInUp">
          <div v-if="selectedSection" class="p-5 border rounded shadow-lg"
               style="background: white; border-radius: 25px;">
            <h4 class="text-dark fw-semibold mb-4">
              {{ selectedSection === 'news' ? '📰 Latest News' :
                 selectedSection === 'diet' ? '🥗 Dietary Tips' :
                 selectedSection === 'exercise' ? '🏃‍♂️ Exercise Tips' :
                 '🎶 Entertainment' }}
            </h4>

            <!-- Dynamic Content -->
            <div v-if="selectedSection === 'news'">
              <ul class="list-unstyled text-dark fw-normal fs-5">
                <li v-for="(headline, index) in newsHeadlines" :key="index" class="mb-3">
                  ✅ {{ headline }}
                </li>
              </ul>
            </div>
            <p v-else class="text-dark fw-normal fs-5">
              {{ selectedSection === 'diet'
                 ? 'Discover balanced diets, hydration reminders, and senior-friendly meal plans for long-term health.'
                 : selectedSection === 'exercise'
                 ? 'Practice safe yoga, stretching, and low-impact fitness routines to boost energy and mobility.'
                 : 'Enjoy curated books, music playlists, movies, puzzles, and hobbies designed to keep your mind active.' }}
            </p>
          </div>
        </div>
      </div>
    </div>
  `
});
