Vue.component("explore-page", {
  data() {
    return {
      message: "Explore & Discover",
      selectedSection: "",
      currentPage: "main",
      loading: false,
      error: null,
      
      // Live Data Storage
      liveNews: [],
      weatherData: null,
      dailyQuote: null,
      healthTips: [],
      
      // Test data to ensure the page loads
      categories: [
        {
          id: 'news',
          name: 'Latest News',
          icon: '📰',
          description: 'Stay updated with health and wellness news',
          gradient: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
        },
        {
          id: 'entertainment',
          name: 'Entertainment',
          icon: '🎭',
          description: 'Jokes, trivia, and fun activities',
          gradient: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)'
        },
        {
          id: 'weather',
          name: 'Weather',
          icon: '🌤️',
          description: 'Current weather and forecasts',
          gradient: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)'
        },
        {
          id: 'health',
          name: 'Health Tips',
          icon: '💊',
          description: 'Daily health and wellness advice',
          gradient: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)'
        }
      ]
    };
  },

  computed: {
    backgroundStyle() {
      return {
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        minHeight: '100vh'
      };
    }
  },

  mounted() {
    console.log('Explore page component mounted successfully');
    this.initializeAPIs();
  },

  methods: {
    async initializeAPIs() {
      try {
        console.log('Initializing APIs...');
        await this.fetchDailyQuote();
        await this.fetchWeatherData();
        console.log('APIs initialized successfully');
      } catch (error) {
        console.error('Error initializing APIs:', error);
      }
    },

    async fetchDailyQuote() {
      try {
        console.log('Fetching daily quote...');
        const response = await fetch('https://api.quotable.io/random?tags=motivational,wisdom,life');
        
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        this.dailyQuote = {
          text: data.content,
          author: data.author,
          category: data.tags ? data.tags.join(', ') : 'inspiration'
        };
        console.log('Quote fetched:', this.dailyQuote);
      } catch (error) {
        console.log('Using fallback quote');
        this.dailyQuote = {
          text: "Every day is a new beginning. Take a deep breath, smile, and start again.",
          author: "Unknown",
          category: "motivation"
        };
      }
    },

    async fetchWeatherData() {
      try {
        console.log('Fetching weather data...');
        // Using fallback weather data for now
        this.weatherData = {
          city: 'Your City',
          temperature: 22,
          description: 'Pleasant',
          humidity: 55,
          windSpeed: 8,
          icon: 'sunny'
        };
        console.log('Weather data set:', this.weatherData);
      } catch (error) {
        console.log('Using fallback weather data');
        this.weatherData = {
          city: 'Your City',
          temperature: 22,
          description: 'Pleasant',
          humidity: 55,
          windSpeed: 8,
          icon: 'sunny'
        };
      }
    },

    selectSection(sectionId) {
      console.log('Section selected:', sectionId);
      this.selectedSection = sectionId;
      this.currentPage = sectionId;
    },

    goBack() {
      this.selectedSection = "";
      this.currentPage = "main";
    }
  },

  template: `
    <div class="explore-page" :style="backgroundStyle" style="padding: 20px; font-family: 'Segoe UI', sans-serif;">
      <div class="container">
        <!-- Header -->
        <div class="text-center mb-5">
          <h1 class="text-white display-4 fw-bold mb-3" style="text-shadow: 2px 2px 4px rgba(0,0,0,0.3);">
            {{ message }}
          </h1>
          <p class="text-white fs-5" style="opacity: 0.9;">Your gateway to health, entertainment, and daily inspiration</p>
        </div>

        <!-- Main Content -->
        <div v-if="currentPage === 'main'">
          <!-- Daily Quote Widget -->
          <div v-if="dailyQuote" class="row mb-5">
            <div class="col-12">
              <div class="card shadow-lg border-0" style="background: rgba(255, 255, 255, 0.95); border-radius: 20px;">
                <div class="card-body p-4 text-center">
                  <h5 class="card-title text-primary mb-3">
                    <i class="fas fa-quote-left me-2"></i>Daily Inspiration
                  </h5>
                  <blockquote class="blockquote">
                    <p class="mb-3 fs-5" style="font-style: italic;">"{{ dailyQuote.text }}"</p>
                    <footer class="blockquote-footer">
                      <cite>{{ dailyQuote.author }}</cite>
                    </footer>
                  </blockquote>
                </div>
              </div>
            </div>
          </div>

          <!-- Weather Widget -->
          <div v-if="weatherData" class="row mb-5">
            <div class="col-12">
              <div class="card shadow-lg border-0" style="background: rgba(255, 255, 255, 0.95); border-radius: 20px;">
                <div class="card-body p-4 text-center">
                  <h5 class="card-title text-primary mb-3">
                    <i class="fas fa-cloud-sun me-2"></i>Current Weather
                  </h5>
                  <div class="row">
                    <div class="col-md-4">
                      <h3>{{ weatherData.temperature }}°C</h3>
                      <p class="text-muted">{{ weatherData.description }}</p>
                    </div>
                    <div class="col-md-4">
                      <p><strong>City:</strong> {{ weatherData.city }}</p>
                      <p><strong>Humidity:</strong> {{ weatherData.humidity }}%</p>
                    </div>
                    <div class="col-md-4">
                      <p><strong>Wind:</strong> {{ weatherData.windSpeed }} km/h</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Categories Grid -->
          <div class="row">
            <div v-for="category in categories" :key="category.id" class="col-md-6 col-lg-3 mb-4">
              <div class="card h-100 border-0 shadow-lg category-card" 
                   @click="selectSection(category.id)"
                   style="cursor: pointer; border-radius: 20px; transition: all 0.3s ease;">
                <div class="card-body text-center p-4" :style="{ background: category.gradient, borderRadius: '20px' }">
                  <div class="mb-3" style="font-size: 3rem;">{{ category.icon }}</div>
                  <h5 class="card-title text-white fw-bold mb-3">{{ category.name }}</h5>
                  <p class="card-text text-white" style="opacity: 0.9; font-size: 0.9rem;">{{ category.description }}</p>
                </div>
              </div>
            </div>
          </div>

          <!-- Loading State -->
          <div v-if="loading" class="text-center mt-5">
            <div class="spinner-border text-white" role="status">
              <span class="visually-hidden">Loading...</span>
            </div>
            <p class="text-white mt-3">Loading content...</p>
          </div>
        </div>

        <!-- Section Content -->
        <div v-else>
          <div class="text-center mb-4">
            <button @click="goBack" class="btn btn-light rounded-pill px-4 py-2 shadow-sm">
              <i class="fas fa-arrow-left me-2"></i>Back to Main
            </button>
          </div>
          
          <div class="card shadow-lg border-0" style="background: rgba(255, 255, 255, 0.95); border-radius: 20px;">
            <div class="card-body p-5 text-center">
              <h2 class="text-primary mb-4">{{ selectedSection.charAt(0).toUpperCase() + selectedSection.slice(1) }}</h2>
              <p class="fs-5 text-muted">Content for {{ selectedSection }} section will be loaded here.</p>
              <div class="spinner-border text-primary" role="status">
                <span class="visually-hidden">Loading {{ selectedSection }} content...</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `
});
