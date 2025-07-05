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
    <div style="min-height: 100vh; background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%); padding: 40px 0;">
      <div class="container text-center">
        <!-- Header Section with white background -->
        <div class="p-4 rounded shadow border-0 mb-4"
             style="background: white; border-radius: 20px;">
          <h2 class="text-dark mb-3 fw-bold">{{ message }}</h2>
          <p class="text-dark fw-medium">This is where you can explore new activities, resources, and recommendations.</p>
        </div>

        <!-- Explore Cards -->
        <div class="row g-4">
          <div class="col-12 col-sm-6 col-md-3" v-for="(section, idx) in [
            { key: 'news', label: 'NEWS', gradient: 'linear-gradient(45deg, #ff9a9e, #fad0c4)' },
            { key: 'diet', label: 'DIETARY TIPS', gradient: 'linear-gradient(45deg, #a1c4fd, #c2e9fb)' },
            { key: 'exercise', label: 'EXERCISE TIPS', gradient: 'linear-gradient(45deg, #d4fc79, #96e6a1)' },
            { key: 'entertainment', label: 'ENTERTAINMENT', gradient: 'linear-gradient(45deg, #84fab0, #8fd3f4)' }
          ]" :key="section.key">
            <div class="p-4 shadow border-0"
                 :style="{ background: section.gradient, borderRadius: '20px', cursor: 'pointer', transition: 'transform 0.3s ease' }"
                 @click="selectSection(section.key)"
                 @mouseenter="$event.currentTarget.style.transform='scale(1.05)'"
                 @mouseleave="$event.currentTarget.style.transform='scale(1)'">
              <h5 class="text-dark fw-bold mb-0">{{ section.label }}</h5>
            </div>
          </div>
        </div>

        <!-- Details Section with white background -->
        <div class="mt-5 text-start">
          <div v-if="selectedSection" class="p-4 border rounded shadow-sm"
               style="background: white; border-radius: 20px;">
            <h4 class="text-dark fw-semibold">
              {{ selectedSection === 'news' ? 'Latest News' :
                 selectedSection === 'diet' ? 'Dietary Tips' :
                 selectedSection === 'exercise' ? 'Exercise Tips' :
                 'Entertainment' }}
            </h4>

            <!-- Dynamic Content -->
            <div v-if="selectedSection === 'news'">
              <ul class="list-unstyled text-dark fw-normal">
                <li v-for="(headline, index) in newsHeadlines" :key="index" class="mb-2">
                  • {{ headline }}
                </li>
              </ul>
            </div>
            <p v-else class="text-dark fw-normal">
              {{ selectedSection === 'diet'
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
