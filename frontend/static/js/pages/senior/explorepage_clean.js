Vue.component("explore-page", {
  data() {
    return {
      message: "Explore & Discover",
      selectedSection: "",
      currentPage: "main",
      loading: false,
      error: null,
      currentItem: null,
      
      // Live Data Storage
      liveNews: [],
      weatherData: null,
      dailyQuote: null,
      healthTips: [],
      
      // Entertainment data
      jokes: [],
      trivia: [],
      facts: [],
      advice: []
    };
  },

  computed: {
    backgroundStyle() {
      return {
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        minHeight: '100vh'
      };
    },

    allNewsArticles() {
      return this.liveNews.length > 0 ? this.liveNews : this.fallbackNews;
    },

    fallbackNews() {
      return [
        {
          id: 1,
          title: "New Study Shows Benefits of Regular Walking for Seniors",
          summary: "Research indicates that 30 minutes of daily walking can significantly improve heart health and cognitive function in adults over 65.",
          content: "A comprehensive study involving 2,000 seniors has revealed remarkable health benefits from regular walking routines. Participants who walked for 30 minutes daily showed improved cardiovascular health, better memory retention, and enhanced overall well-being.",
          date: new Date().toLocaleDateString(),
          category: "Health",
          author: "Dr. Sarah Johnson",
          source: "Health Today"
        },
        {
          id: 2,
          title: "Community Centers Launch Senior Technology Classes",
          summary: "Local community centers are offering free technology classes to help seniors stay connected with family and access digital services.",
          content: "Starting this month, community centers across the city are providing comprehensive technology training for seniors. Classes cover smartphone basics, video calling, online banking, and digital health tools.",
          date: new Date().toLocaleDateString(),
          category: "Technology",
          author: "Tech Education Team",
          source: "Community News"
        },
        {
          id: 3,
          title: "Nutrition Tips: Healthy Eating After 60",
          summary: "Nutritionists share essential dietary guidelines for maintaining optimal health and energy levels in later life.",
          content: "Proper nutrition becomes increasingly important as we age. Experts recommend focusing on nutrient-dense foods, staying hydrated, and maintaining regular meal schedules to support healthy aging.",
          date: new Date().toLocaleDateString(),
          category: "Nutrition",
          author: "Dr. Maria Rodriguez",
          source: "Wellness Weekly"
        }
      ];
    }
  },

  mounted() {
    console.log('Explore page mounted successfully');
    this.initializeAPIs();
  },

  methods: {
    async initializeAPIs() {
      try {
        console.log('Initializing APIs...');
        await Promise.all([
          this.fetchDailyQuote(),
          this.fetchWeatherData(),
          this.fetchHealthTips()
        ]);
        console.log('APIs initialized successfully');
      } catch (error) {
        console.error('Error initializing APIs:', error);
      }
    },

    async fetchDailyQuote() {
      try {
        console.log('Fetching daily quote...');
        const response = await fetch('https://api.quotable.io/random?tags=motivational,wisdom,life', {
          headers: { 'Accept': 'application/json' }
        });
        
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        this.dailyQuote = {
          text: data.content,
          author: data.author,
          category: data.tags ? data.tags.join(', ') : 'inspiration'
        };
        console.log('Quote fetched successfully');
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
        // Using wttr.in - completely free weather API
        const response = await fetch('https://wttr.in/?format=j1');
        
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        const current = data.current_condition[0];
        const location = data.nearest_area[0];
        
        this.weatherData = {
          city: location.areaName[0].value,
          temperature: parseInt(current.temp_C),
          description: current.weatherDesc[0].value,
          humidity: parseInt(current.humidity),
          windSpeed: parseInt(current.windspeedKmph),
          icon: this.getWeatherIcon(current.weatherDesc[0].value)
        };
        console.log('Weather data fetched successfully');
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

    async fetchHealthTips() {
      try {
        console.log('Loading health tips...');
        this.healthTips = [
          {
            id: 1,
            title: "Stay Hydrated",
            description: "Drink at least 8 glasses of water daily to maintain optimal health.",
            category: "Hydration",
            icon: "💧"
          },
          {
            id: 2,
            title: "Regular Exercise",
            description: "Aim for 30 minutes of light exercise daily, such as walking or stretching.",
            category: "Fitness",
            icon: "🏃‍♂️"
          },
          {
            id: 3,
            title: "Balanced Diet",
            description: "Include fruits, vegetables, whole grains, and lean proteins in your meals.",
            category: "Nutrition",
            icon: "🥗"
          },
          {
            id: 4,
            title: "Quality Sleep",
            description: "Aim for 7-9 hours of sleep each night for better health and energy.",
            category: "Sleep",
            icon: "😴"
          }
        ];
        console.log('Health tips loaded successfully');
      } catch (error) {
        console.error('Error loading health tips:', error);
      }
    },

    async fetchJokes() {
      try {
        const response = await fetch('https://v2.jokeapi.dev/joke/Any?blacklistFlags=nsfw,religious,political,racist,sexist,explicit&type=single');
        
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        return {
          joke: data.joke || `${data.setup} ${data.delivery}`,
          category: data.category,
          safe: data.safe
        };
      } catch (error) {
        console.log('Using fallback joke');
        const fallbackJokes = [
          "Why don't scientists trust atoms? Because they make up everything!",
          "What do you call a fake noodle? An impasta!",
          "Why did the scarecrow win an award? He was outstanding in his field!"
        ];
        return {
          joke: fallbackJokes[Math.floor(Math.random() * fallbackJokes.length)],
          category: 'Dad Jokes',
          safe: true
        };
      }
    },

    getWeatherIcon(description) {
      const desc = description.toLowerCase();
      if (desc.includes('clear') || desc.includes('sunny')) return 'sunny';
      if (desc.includes('cloud')) return 'cloudy';
      if (desc.includes('rain') || desc.includes('drizzle')) return 'rainy';
      if (desc.includes('snow')) return 'snowy';
      if (desc.includes('fog')) return 'foggy';
      if (desc.includes('thunder')) return 'stormy';
      return 'partly-cloudy';
    },

    selectSection(sectionId) {
      console.log('Section selected:', sectionId);
      this.selectedSection = sectionId;
      this.currentPage = sectionId;
    },

    goBack() {
      this.selectedSection = "";
      this.currentPage = "main";
      this.currentItem = null;
    },

    selectItem(item) {
      this.currentItem = item;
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

        <!-- Main Page -->
        <div v-if="currentPage === 'main'">
          <!-- Daily Quote Widget -->
          <div v-if="dailyQuote" class="row mb-4">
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
          <div v-if="weatherData" class="row mb-4">
            <div class="col-12">
              <div class="card shadow-lg border-0" style="background: rgba(255, 255, 255, 0.95); border-radius: 20px;">
                <div class="card-body p-4">
                  <h5 class="card-title text-primary mb-3 text-center">
                    <i class="fas fa-cloud-sun me-2"></i>Current Weather
                  </h5>
                  <div class="row text-center">
                    <div class="col-md-4">
                      <h3 class="text-primary">{{ weatherData.temperature }}°C</h3>
                      <p class="text-muted">{{ weatherData.description }}</p>
                    </div>
                    <div class="col-md-4">
                      <p><strong>{{ weatherData.city }}</strong></p>
                      <p class="text-muted">Humidity: {{ weatherData.humidity }}%</p>
                    </div>
                    <div class="col-md-4">
                      <p class="text-muted">Wind: {{ weatherData.windSpeed }} km/h</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Category Cards -->
          <div class="row">
            <div class="col-md-6 col-lg-3 mb-4">
              <div class="card h-100 border-0 shadow-lg category-card" 
                   @click="selectSection('news')"
                   style="cursor: pointer; border-radius: 20px; transition: all 0.3s ease; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);">
                <div class="card-body text-center p-4">
                  <div class="mb-3" style="font-size: 3rem;">📰</div>
                  <h5 class="card-title text-white fw-bold mb-3">Latest News</h5>
                  <p class="card-text text-white" style="opacity: 0.9;">Stay updated with health and wellness news</p>
                </div>
              </div>
            </div>

            <div class="col-md-6 col-lg-3 mb-4">
              <div class="card h-100 border-0 shadow-lg category-card" 
                   @click="selectSection('entertainment')"
                   style="cursor: pointer; border-radius: 20px; transition: all 0.3s ease; background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);">
                <div class="card-body text-center p-4">
                  <div class="mb-3" style="font-size: 3rem;">🎭</div>
                  <h5 class="card-title text-white fw-bold mb-3">Entertainment</h5>
                  <p class="card-text text-white" style="opacity: 0.9;">Jokes, trivia, and fun activities</p>
                </div>
              </div>
            </div>

            <div class="col-md-6 col-lg-3 mb-4">
              <div class="card h-100 border-0 shadow-lg category-card" 
                   @click="selectSection('health')"
                   style="cursor: pointer; border-radius: 20px; transition: all 0.3s ease; background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%);">
                <div class="card-body text-center p-4">
                  <div class="mb-3" style="font-size: 3rem;">💊</div>
                  <h5 class="card-title text-white fw-bold mb-3">Health Tips</h5>
                  <p class="card-text text-white" style="opacity: 0.9;">Daily health and wellness advice</p>
                </div>
              </div>
            </div>

            <div class="col-md-6 col-lg-3 mb-4">
              <div class="card h-100 border-0 shadow-lg category-card" 
                   @click="selectSection('diet')"
                   style="cursor: pointer; border-radius: 20px; transition: all 0.3s ease; background: linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%);">
                <div class="card-body text-center p-4">
                  <div class="mb-3" style="font-size: 3rem;">🥗</div>
                  <h5 class="card-title text-white fw-bold mb-3">Nutrition</h5>
                  <p class="card-text text-white" style="opacity: 0.9;">Healthy recipes and dietary tips</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- News Section -->
        <div v-else-if="currentPage === 'news'">
          <div class="d-flex align-items-center justify-content-between mb-4">
            <button @click="goBack" class="btn btn-light rounded-pill px-4 py-2 shadow-sm">
              <i class="fas fa-arrow-left me-2"></i>Back to Main
            </button>
            <h2 class="text-white mb-0">Latest News</h2>
            <div></div>
          </div>
          
          <div class="row">
            <div v-for="article in allNewsArticles" :key="article.id" class="col-md-6 col-lg-4 mb-4">
              <div class="card h-100 border-0 shadow-lg" style="border-radius: 15px;">
                <div class="card-body p-4">
                  <h5 class="card-title text-primary mb-3">{{ article.title }}</h5>
                  <p class="card-text text-muted">{{ article.summary }}</p>
                  <div class="d-flex justify-content-between align-items-center mt-3">
                    <small class="text-muted">{{ article.date }}</small>
                    <span class="badge bg-primary">{{ article.category }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Entertainment Section -->
        <div v-else-if="currentPage === 'entertainment'">
          <div class="d-flex align-items-center justify-content-between mb-4">
            <button @click="goBack" class="btn btn-light rounded-pill px-4 py-2 shadow-sm">
              <i class="fas fa-arrow-left me-2"></i>Back to Main
            </button>
            <h2 class="text-white mb-0">Entertainment</h2>
            <div></div>
          </div>
          
          <div class="row">
            <div class="col-md-6 col-lg-4 mb-4">
              <div class="card h-100 border-0 shadow-lg" style="border-radius: 15px;">
                <div class="card-body text-center p-4">
                  <div class="mb-3" style="font-size: 2rem;">😂</div>
                  <h5 class="card-title text-primary">Daily Jokes</h5>
                  <p class="card-text text-muted">Get a good laugh with clean, family-friendly jokes</p>
                  <button @click="loadJoke" class="btn btn-primary">Get a Joke</button>
                </div>
              </div>
            </div>

            <div class="col-md-6 col-lg-4 mb-4">
              <div class="card h-100 border-0 shadow-lg" style="border-radius: 15px;">
                <div class="card-body text-center p-4">
                  <div class="mb-3" style="font-size: 2rem;">🧠</div>
                  <h5 class="card-title text-primary">Trivia</h5>
                  <p class="card-text text-muted">Test your knowledge with fun trivia questions</p>
                  <button @click="loadTrivia" class="btn btn-primary">Play Trivia</button>
                </div>
              </div>
            </div>

            <div class="col-md-6 col-lg-4 mb-4">
              <div class="card h-100 border-0 shadow-lg" style="border-radius: 15px;">
                <div class="card-body text-center p-4">
                  <div class="mb-3" style="font-size: 2rem;">📚</div>
                  <h5 class="card-title text-primary">Fun Facts</h5>
                  <p class="card-text text-muted">Discover interesting and educational facts</p>
                  <button @click="loadFact" class="btn btn-primary">Learn Something New</button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Health Section -->
        <div v-else-if="currentPage === 'health'">
          <div class="d-flex align-items-center justify-content-between mb-4">
            <button @click="goBack" class="btn btn-light rounded-pill px-4 py-2 shadow-sm">
              <i class="fas fa-arrow-left me-2"></i>Back to Main
            </button>
            <h2 class="text-white mb-0">Health Tips</h2>
            <div></div>
          </div>
          
          <div class="row">
            <div v-for="tip in healthTips" :key="tip.id" class="col-md-6 col-lg-3 mb-4">
              <div class="card h-100 border-0 shadow-lg" style="border-radius: 15px;">
                <div class="card-body text-center p-4">
                  <div class="mb-3" style="font-size: 2.5rem;">{{ tip.icon }}</div>
                  <h5 class="card-title text-primary">{{ tip.title }}</h5>
                  <p class="card-text text-muted">{{ tip.description }}</p>
                  <span class="badge bg-success">{{ tip.category }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Other Sections -->
        <div v-else>
          <div class="d-flex align-items-center justify-content-between mb-4">
            <button @click="goBack" class="btn btn-light rounded-pill px-4 py-2 shadow-sm">
              <i class="fas fa-arrow-left me-2"></i>Back to Main
            </button>
            <h2 class="text-white mb-0">{{ selectedSection.charAt(0).toUpperCase() + selectedSection.slice(1) }}</h2>
            <div></div>
          </div>
          
          <div class="card shadow-lg border-0" style="background: rgba(255, 255, 255, 0.95); border-radius: 20px;">
            <div class="card-body p-5 text-center">
              <h3 class="text-primary mb-4">Content Coming Soon</h3>
              <p class="fs-5 text-muted">This section is being developed with exciting content for you!</p>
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
    </div>
  `
});
