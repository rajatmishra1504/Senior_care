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
      ],
      dietTips: [
        "Eat more fiber-rich foods like fruits and whole grains.",
        "Stay hydrated — aim for 6-8 glasses of water daily.",
        "Include calcium and vitamin D rich foods for bone health.",
        "Avoid processed and high-sugar snacks."
      ],
      exerciseTips: [
        "Start your day with 10 minutes of light stretching.",
        "Practice chair yoga or breathing exercises daily.",
        "Take short walks after meals to improve digestion.",
        "Do balance exercises to prevent falls."
      ],
      entertainmentOptions: [
        "Join a local book club or start reading groups online.",
        "Try puzzle games or crosswords for mental agility.",
        "Listen to nostalgic music playlists.",
        "Explore hobbies like painting, gardening, or knitting."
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
        <!-- Header Section -->
        <div class="p-4 rounded shadow border-0 mb-4"
             style="background: white; border-radius: 20px;">
          <h2 class="text-dark mb-3 fw-bold">{{ message }}</h2>
          <p class="text-dark fw-medium">Explore activities, resources, and recommendations for seniors.</p>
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

        <!-- Details Section -->
        <div class="mt-5 text-start">
          <div v-if="selectedSection" class="p-4 border rounded shadow-sm"
               style="background: white; border-radius: 20px;">
            <h4 class="text-dark fw-semibold">
              {{ selectedSection === 'news' ? 'Latest News' :
                 selectedSection === 'diet' ? 'Dietary Tips' :
                 selectedSection === 'exercise' ? 'Exercise Tips' :
                 'Entertainment' }}
            </h4>

            <!-- Dynamic List Content -->
            <ul v-if="selectedSection === 'news'" class="list-unstyled text-dark fw-normal">
              <li v-for="(headline, index) in newsHeadlines" :key="index" class="mb-2">• {{ headline }}</li>
            </ul>

            <ul v-else-if="selectedSection === 'diet'" class="list-unstyled text-dark fw-normal">
              <li v-for="(tip, index) in dietTips" :key="index" class="mb-2">• {{ tip }}</li>
            </ul>

            <ul v-else-if="selectedSection === 'exercise'" class="list-unstyled text-dark fw-normal">
              <li v-for="(tip, index) in exerciseTips" :key="index" class="mb-2">• {{ tip }}</li>
            </ul>

            <ul v-else class="list-unstyled text-dark fw-normal">
              <li v-for="(activity, index) in entertainmentOptions" :key="index" class="mb-2">• {{ activity }}</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  `
});
