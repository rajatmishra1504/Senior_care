Vue.component("explore-page", {
  data() {
    return {
      message: "Explore & Discover",
      selectedSection: "",
      currentPage: "main",
      currentItem: null,
      loading: false,
      error: null,
      
      // Live Data Storage
      liveNews: [],
      weatherData: null,
      dailyQuote: null,
      healthTips: [],
      entertainmentData: {},
      
      // Static fallback data
      newsArticles: [
        {
          id: 1,
          title: "Senior Health: New Breakthrough in Arthritis Treatment",
          summary: "Revolutionary new treatment shows 85% improvement in senior patients with chronic arthritis pain.",
          content: "Recent clinical trials have shown remarkable results for a new arthritis treatment specifically designed for seniors.",
          date: "August 15, 2025",
          category: "Health",
          author: "Dr. Sarah Johnson"
        }
      ],
      
      exercises: [
        {
          id: 1,
          name: "Morning Stretch Routine",
          duration: "10 minutes",
          difficulty: "Beginner",
          description: "Gentle stretching exercises to start your day feeling refreshed and energized.",
          benefits: ["Improves flexibility", "Reduces stiffness", "Boosts energy"],
          instructions: [
            "Neck rolls: 5 times each direction",
            "Shoulder shrugs: 10 repetitions",
            "Gentle spinal twist: Hold for 30 seconds each side"
          ]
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
    },
    
    allNews() {
      return this.liveNews.length > 0 ? this.liveNews : this.newsArticles;
    }
  },

  async mounted() {
    await this.initializeAPIs();
  },

  methods: {
    async initializeAPIs() {
      try {
        await Promise.all([
          this.fetchDailyQuote(),
          this.fetchWeatherData(),
          this.fetchLiveNews()
        ]);
      } catch (error) {
        console.log('Some APIs unavailable, using fallback content');
      }
    },

    async fetchDailyQuote() {
      try {
        const response = await fetch('https://api.quotable.io/random?tags=motivational,wisdom,life');
        if (!response.ok) throw new Error('API Error');
        
        const data = await response.json();
        this.dailyQuote = {
          text: data.content,
          author: data.author,
          category: data.tags ? data.tags.join(', ') : 'inspiration'
        };
      } catch (error) {
        // Fallback quote
        this.dailyQuote = {
          text: "Every day is a new beginning. Take a deep breath, smile, and start again.",
          author: "Unknown",
          category: "motivation"
        };
      }
    },

    async fetchWeatherData() {
      try {
        const response = await fetch('https://wttr.in/?format=j1');
        if (!response.ok) throw new Error('API Error');
        
        const data = await response.json();
        const current = data.current_condition[0];
        const location = data.nearest_area[0];
        
        this.weatherData = {
          city: location.areaName[0].value,
          temperature: parseInt(current.temp_C),
          description: current.weatherDesc[0].value,
          humidity: parseInt(current.humidity),
          windSpeed: parseInt(current.windspeedKmph)
        };
      } catch (error) {
        // Fallback weather
        this.weatherData = {
          city: 'Your City',
          temperature: 22,
          description: 'Pleasant',
          humidity: 55,
          windSpeed: 8
        };
      }
    },

    async fetchLiveNews() {
      this.loading = true;
      try {
        const response = await fetch('https://hacker-news.firebaseio.com/v0/topstories.json');
        if (!response.ok) throw new Error('API Error');
        
        const storyIds = await response.json();
        const topStories = storyIds.slice(0, 3);
        
        const newsPromises = topStories.map(async (id) => {
          const storyResponse = await fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`);
          return await storyResponse.json();
        });
        
        const stories = await Promise.all(newsPromises);
        
        this.liveNews = stories.map((story) => ({
          id: story.id,
          title: story.title || 'Tech News Update',
          summary: story.title?.substring(0, 100) + '...' || 'Click to read more...',
          content: story.url ? `Read full article: ${story.url}` : 'Technology news update',
          date: new Date(story.time * 1000).toLocaleDateString(),
          category: 'Technology',
          author: story.by || 'Tech Reporter',
          source: 'Tech News'
        }));
      } catch (error) {
        console.log('Using fallback news content');
        // Will use this.newsArticles from data
      }
      this.loading = false;
    },

    // Entertainment methods
    async fetchJoke() {
      try {
        const response = await fetch('https://v2.jokeapi.dev/joke/Any?blacklistFlags=nsfw,religious,political,racist,sexist,explicit&type=single');
        if (!response.ok) throw new Error('API Error');
        
        const data = await response.json();
        return data.joke || `${data.setup} ${data.delivery}`;
      } catch (error) {
        const jokes = [
          "Why don't scientists trust atoms? Because they make up everything!",
          "What do you call a fake noodle? An impasta!",
          "Why did the scarecrow win an award? He was outstanding in his field!"
        ];
        return jokes[Math.floor(Math.random() * jokes.length)];
      }
    },

    async fetchTrivia() {
      try {
        const response = await fetch('https://opentdb.com/api.php?amount=1&difficulty=easy&type=multiple');
        if (!response.ok) throw new Error('API Error');
        
        const data = await response.json();
        const question = data.results[0];
        
        return {
          question: question.question,
          correct_answer: question.correct_answer,
          incorrect_answers: question.incorrect_answers,
          category: question.category
        };
      } catch (error) {
        return {
          question: "What is the capital of France?",
          correct_answer: "Paris",
          incorrect_answers: ["London", "Berlin", "Madrid"],
          category: "Geography"
        };
      }
    },

    // Navigation methods
    selectSection(section) {
      this.selectedSection = section;
      this.currentPage = section;
      this.currentItem = null;
    },

    viewItem(item) {
      this.currentItem = item;
      this.currentPage = "detail";
    },

    goBack() {
      if (this.currentItem) {
        this.currentItem = null;
        this.currentPage = this.selectedSection;
      } else {
        this.selectedSection = "";
        this.currentPage = "main";
      }
    },

    async loadEntertainmentContent(type) {
      this.loading = true;
      
      try {
        switch(type) {
          case 'joke':
            this.entertainmentData.joke = await this.fetchJoke();
            break;
          case 'trivia':
            this.entertainmentData.trivia = await this.fetchTrivia();
            break;
        }
      } catch (error) {
        console.log('Entertainment content unavailable');
      }
      
      this.loading = false;
    }
  },

  template: `
    <div class="explore-page" :style="backgroundStyle">
      <div class="container-fluid py-4">
        <!-- Header -->
        <div class="row mb-4">
          <div class="col-12">
            <div class="header-card">
              <h1 class="explore-title">
                <i class="fas fa-compass"></i>
                {{ message }}
              </h1>
              <p class="explore-subtitle">Your gateway to health, wellness, and entertainment</p>
            </div>
          </div>
        </div>

        <!-- Main Categories (when no section selected) -->
        <div v-if="currentPage === 'main'" class="row g-4">
          <!-- News Category -->
          <div class="col-lg-3 col-md-6">
            <div class="category-card news-card" @click="selectSection('news')">
              <div class="card-icon">
                <i class="fas fa-newspaper"></i>
              </div>
              <h3>Health News</h3>
              <p>Stay updated with the latest health and wellness news</p>
              <div class="live-indicator" v-if="liveNews.length > 0">
                <span class="live-dot"></span>
                Live Updates
              </div>
            </div>
          </div>

          <!-- Exercise Category -->
          <div class="col-lg-3 col-md-6">
            <div class="category-card exercise-card" @click="selectSection('exercise')">
              <div class="card-icon">
                <i class="fas fa-dumbbell"></i>
              </div>
              <h3>Exercise</h3>
              <p>Gentle exercises designed for seniors</p>
            </div>
          </div>

          <!-- Diet Category -->
          <div class="col-lg-3 col-md-6">
            <div class="category-card diet-card" @click="selectSection('diet')">
              <div class="card-icon">
                <i class="fas fa-apple-alt"></i>
              </div>
              <h3>Nutrition</h3>
              <p>Healthy eating tips and nutritious recipes</p>
            </div>
          </div>

          <!-- Entertainment Category -->
          <div class="col-lg-3 col-md-6">
            <div class="category-card entertainment-card" @click="selectSection('entertainment')">
              <div class="card-icon">
                <i class="fas fa-smile"></i>
              </div>
              <h3>Entertainment</h3>
              <p>Fun activities, jokes, and brain games</p>
            </div>
          </div>
        </div>

        <!-- Weather Widget (always visible on main page) -->
        <div v-if="currentPage === 'main' && weatherData" class="row mt-4">
          <div class="col-lg-6">
            <div class="widget-card weather-widget">
              <h4><i class="fas fa-cloud-sun"></i> Current Weather</h4>
              <div class="weather-info">
                <div class="temperature">{{ weatherData.temperature }}°C</div>
                <div class="weather-details">
                  <p><strong>{{ weatherData.city }}</strong></p>
                  <p>{{ weatherData.description }}</p>
                  <p>Humidity: {{ weatherData.humidity }}%</p>
                  <p>Wind: {{ weatherData.windSpeed }} km/h</p>
                </div>
              </div>
            </div>
          </div>
          
          <!-- Daily Quote Widget -->
          <div class="col-lg-6" v-if="dailyQuote">
            <div class="widget-card quote-widget">
              <h4><i class="fas fa-quote-left"></i> Daily Inspiration</h4>
              <blockquote>
                "{{ dailyQuote.text }}"
                <footer>- {{ dailyQuote.author }}</footer>
              </blockquote>
            </div>
          </div>
        </div>

        <!-- Section Content -->
        <div v-if="currentPage !== 'main'">
          <!-- Back Button -->
          <div class="row mb-3">
            <div class="col-12">
              <button class="btn btn-outline-light" @click="goBack()">
                <i class="fas fa-arrow-left"></i> Back
              </button>
            </div>
          </div>

          <!-- News Section -->
          <div v-if="selectedSection === 'news'">
            <h2 class="section-title">Health & Wellness News</h2>
            <div class="row g-4">
              <div v-for="article in allNews" :key="article.id" class="col-lg-4 col-md-6">
                <div class="content-card" @click="viewItem(article)">
                  <div class="card-body">
                    <h5>{{ article.title }}</h5>
                    <p class="text-muted">{{ article.summary }}</p>
                    <div class="article-meta">
                      <small>{{ article.date }} • {{ article.author }}</small>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Exercise Section -->
          <div v-if="selectedSection === 'exercise'">
            <h2 class="section-title">Senior-Friendly Exercises</h2>
            <div class="row g-4">
              <div v-for="exercise in exercises" :key="exercise.id" class="col-lg-6">
                <div class="content-card" @click="viewItem(exercise)">
                  <div class="card-body">
                    <h5>{{ exercise.name }}</h5>
                    <p>{{ exercise.description }}</p>
                    <div class="exercise-meta">
                      <span class="badge">{{ exercise.duration }}</span>
                      <span class="badge">{{ exercise.difficulty }}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Entertainment Section -->
          <div v-if="selectedSection === 'entertainment'">
            <h2 class="section-title">Fun & Entertainment</h2>
            <div class="row g-4">
              <div class="col-lg-4">
                <div class="content-card" @click="loadEntertainmentContent('joke')">
                  <div class="card-body text-center">
                    <i class="fas fa-laugh fa-3x mb-3"></i>
                    <h5>Daily Joke</h5>
                    <p>Get a smile with our daily clean jokes</p>
                    <div v-if="entertainmentData.joke" class="joke-content">
                      <p><em>"{{ entertainmentData.joke }}"</em></p>
                    </div>
                  </div>
                </div>
              </div>
              
              <div class="col-lg-4">
                <div class="content-card" @click="loadEntertainmentContent('trivia')">
                  <div class="card-body text-center">
                    <i class="fas fa-brain fa-3x mb-3"></i>
                    <h5>Trivia Question</h5>
                    <p>Test your knowledge with fun trivia</p>
                    <div v-if="entertainmentData.trivia" class="trivia-content">
                      <p><strong>{{ entertainmentData.trivia.question }}</strong></p>
                      <p class="text-success">Answer: {{ entertainmentData.trivia.correct_answer }}</p>
                    </div>
                  </div>
                </div>
              </div>
              
              <div class="col-lg-4">
                <div class="content-card" @click="fetchDailyQuote()">
                  <div class="card-body text-center">
                    <i class="fas fa-quote-right fa-3x mb-3"></i>
                    <h5>New Quote</h5>
                    <p>Get fresh inspiration</p>
                    <div v-if="dailyQuote">
                      <p><em>"{{ dailyQuote.text }}"</em></p>
                      <small>- {{ dailyQuote.author }}</small>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Detail View -->
        <div v-if="currentPage === 'detail' && currentItem">
          <div class="row mb-3">
            <div class="col-12">
              <button class="btn btn-outline-light" @click="goBack()">
                <i class="fas fa-arrow-left"></i> Back
              </button>
            </div>
          </div>
          
          <div class="row">
            <div class="col-12">
              <div class="detail-card">
                <h2>{{ currentItem.title || currentItem.name }}</h2>
                <div v-if="currentItem.content">
                  <p>{{ currentItem.content }}</p>
                </div>
                <div v-if="currentItem.instructions">
                  <h4>Instructions:</h4>
                  <ul>
                    <li v-for="instruction in currentItem.instructions" :key="instruction">
                      {{ instruction }}
                    </li>
                  </ul>
                </div>
                <div v-if="currentItem.benefits">
                  <h4>Benefits:</h4>
                  <ul>
                    <li v-for="benefit in currentItem.benefits" :key="benefit">
                      {{ benefit }}
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Loading Indicator -->
        <div v-if="loading" class="text-center mt-4">
          <div class="spinner-border text-light" role="status">
            <span class="visually-hidden">Loading...</span>
          </div>
        </div>
      </div>
    </div>
  `
});
