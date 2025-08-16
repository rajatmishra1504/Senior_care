Vue.component("explore-page", {
  data() {
    return {
      message: "Explore & Discover",
      selectedSection: "",
      currentPage: "main",
      loading: false,
      error: null,
      
      // API Configuration
      apiKeys: {
        news: null, // Using free NewsAPI.org
        weather: null, // Using free OpenWeatherMap
        quotes: null, // Using free quotable.io
        recipes: null // Using free Spoonacular API
      },
      
      // Live Data Storage
      liveNews: [],
      weatherData: null,
      dailyQuote: null,
      healthTips: [],
      
      // News Data
      newsArticles: [
        {
          id: 1,
          title: "Senior Health: New Breakthrough in Arthritis Treatment",
          summary: "Revolutionary new treatment shows 85% improvement in senior patients with chronic arthritis pain.",
          content: `Recent clinical trials have shown remarkable results for a new arthritis treatment specifically designed for seniors. The treatment combines natural compounds with modern medicine to reduce inflammation and improve joint mobility.

Key Benefits:
• 85% reduction in daily pain levels
• Improved joint flexibility within 4 weeks
• No significant side effects reported
• Suitable for patients over 65

Dr. Sarah Johnson, lead researcher, states: "This breakthrough gives hope to millions of seniors suffering from arthritis. The treatment is not only effective but also safe for long-term use."

For more information, consult your healthcare provider about this new treatment option.`,
          date: "August 15, 2025",
          category: "Health",
          image: "/static/images/brain-health.svg",
          author: "Dr. Sarah Johnson"
        },
        {
          id: 2,
          title: "Community Center Launches Free Senior Fitness Classes",
          summary: "Local community centers across the city are now offering free fitness classes tailored for seniors.",
          content: `Starting this month, community centers citywide are offering free fitness programs designed specifically for seniors aged 60 and above.

Program Highlights:
• Chair yoga sessions every Tuesday and Thursday
• Water aerobics for low-impact exercise
• Balance and stability training
• Social walking groups

"Physical activity is crucial for maintaining independence and quality of life as we age," says Maria Rodriguez, Community Health Coordinator. "These programs are designed to be safe, enjoyable, and effective for all fitness levels."

Classes run Monday through Friday, with weekend special sessions. No equipment needed - all materials provided.

Registration is free but spaces are limited. Call your local community center to reserve your spot today!`,
          date: "August 12, 2025",
          category: "Community",
          image: "/static/images/senior-fitness.svg",
          author: "Community Health Team"
        },
        {
          id: 3,
          title: "Technology Workshops: Staying Connected in the Digital Age",
          summary: "Free technology workshops help seniors navigate smartphones, tablets, and video calling.",
          content: `Public libraries are partnering with tech companies to offer free digital literacy workshops for seniors.

Workshop Topics Include:
• Smartphone basics and safety tips
• Video calling with family and friends
• Online shopping and banking security
• Social media for staying connected
• Health apps and medication reminders

"Technology should enhance our lives, not complicate them," explains workshop instructor Janet Kim. "We teach at a comfortable pace and ensure everyone feels confident with their devices."

Workshops are held twice weekly at various library locations. Small class sizes ensure personalized attention. Participants can bring their own devices or use provided tablets.

Sign up at your local library or call the senior services hotline. All skill levels welcome!`,
          date: "August 10, 2025",
          category: "Technology",
          image: "/static/images/tech-guide.svg",
          author: "Digital Literacy Team"
        }
      ],

      // Diet & Nutrition Data
      dietTips: [
        {
          id: 1,
          title: "Hydration for Seniors: Beyond Just Water",
          content: `Staying hydrated becomes increasingly important as we age. Here's how to maintain proper hydration:

Daily Hydration Goals:
• 8-10 glasses of fluid daily
• Include herbal teas and broths
• Eat water-rich foods like cucumbers, watermelon
• Monitor urine color - pale yellow is ideal

Hydrating Foods:
• Watermelon: 92% water content
• Cucumber: 96% water content
• Soup broths: Nutritious and hydrating
• Yogurt: Probiotics and hydration combined

Warning Signs of Dehydration:
• Dizziness or fatigue
• Dry mouth or skin
• Decreased urination
• Confusion or irritability

Remember: Medications can affect hydration needs. Consult your doctor about your specific requirements.`,
          tips: [
            "Keep a water bottle nearby throughout the day",
            "Set regular hydration reminders",
            "Flavor water with lemon or mint for variety",
            "Drink a glass of water before each meal"
          ],
          image: "/static/images/hydration.jpg"
        },
        {
          id: 2,
          title: "Heart-Healthy Meal Planning",
          content: `Creating nutritious meals that support cardiovascular health:

Essential Nutrients:
• Omega-3 fatty acids from fish
• Fiber from whole grains and vegetables
• Potassium from bananas and leafy greens
• Antioxidants from colorful fruits

Sample Daily Menu:
Breakfast: Oatmeal with berries and walnuts
Lunch: Grilled salmon salad with olive oil dressing
Snack: Apple slices with almond butter
Dinner: Lean chicken with roasted vegetables

Foods to Limit:
• Processed and packaged foods
• Excess sodium (aim for less than 2,300mg/day)
• Saturated fats from fried foods
• Added sugars and refined carbohydrates

Meal prep tips make healthy eating easier and more affordable.`,
          tips: [
            "Prepare meals in batches for the week",
            "Use herbs and spices instead of salt",
            "Include colorful vegetables at every meal",
            "Choose lean proteins like fish and poultry"
          ],
          image: "/static/images/heart-healthy-diet.svg"
        },
        {
          id: 3,
          title: "Bone Health Through Nutrition",
          content: `Supporting bone density and strength through proper nutrition:

Key Nutrients for Bones:
• Calcium: 1,200mg daily for adults over 50
• Vitamin D: 800-1000 IU daily
• Vitamin K: Found in leafy greens
• Magnesium: Supports calcium absorption

Calcium-Rich Foods:
• Dairy products: Milk, yogurt, cheese
• Leafy greens: Kale, collard greens, bok choy
• Fish with bones: Sardines, canned salmon
• Fortified alternatives: Almond milk, tofu

Vitamin D Sources:
• Sunlight exposure (15-20 minutes daily)
• Fatty fish: Salmon, mackerel, tuna
• Fortified foods: Cereals, milk, orange juice
• Supplements (consult your doctor)

Lifestyle factors also impact bone health including regular exercise and avoiding smoking.`,
          tips: [
            "Combine calcium with vitamin D for better absorption",
            "Weight-bearing exercises support bone density",
            "Limit caffeine and alcohol intake",
            "Talk to your doctor about bone density screening"
          ],
          image: "/static/images/bone-health.jpg"
        }
      ],

      // Exercise Data
      exerciseRoutines: [
        {
          id: 1,
          title: "Chair Yoga for Flexibility and Relaxation",
          duration: "15-20 minutes",
          difficulty: "Beginner",
          equipment: "Chair",
          description: "Gentle yoga poses that can be done while seated, perfect for improving flexibility and reducing stress.",
          steps: [
            "Sit tall with feet flat on floor, hands on knees",
            "Neck rolls: Slowly circle head 5 times each direction",
            "Shoulder shrugs: Lift shoulders to ears, hold 5 seconds, release",
            "Spinal twist: Place right hand on left knee, gently twist left",
            "Cat-cow stretch: Arch and round spine alternately",
            "Ankle circles: Lift feet and circle ankles 10 times each way",
            "Deep breathing: 5 deep breaths to finish"
          ],
          benefits: [
            "Improves spinal flexibility",
            "Reduces muscle tension",
            "Enhances circulation",
            "Promotes relaxation"
          ],
          video: "/static/videos/chair-yoga.mp4",
          image: "/static/images/chair-yoga.jpg"
        },
        {
          id: 2,
          title: "Balance and Stability Training",
          duration: "10-15 minutes",
          difficulty: "Beginner to Intermediate",
          equipment: "Chair for support",
          description: "Simple exercises to improve balance and prevent falls, using a chair for safety.",
          steps: [
            "Stand behind chair holding the back for support",
            "Single leg stand: Lift one foot, hold 10-30 seconds",
            "Heel-to-toe walk: Walk in straight line, heel touching toe",
            "Side leg lifts: Lift leg to side, hold 5 seconds, lower",
            "Marching in place: Lift knees high while standing",
            "Rock forward and back: Shift weight safely",
            "Cool down with gentle stretching"
          ],
          benefits: [
            "Prevents falls",
            "Strengthens core muscles",
            "Improves coordination",
            "Builds confidence in movement"
          ],
          video: "/static/videos/balance-training.mp4",
          image: "/static/images/balance-exercise.jpg"
        },
        {
          id: 3,
          title: "Gentle Strength Training",
          duration: "20-25 minutes",
          difficulty: "Beginner to Intermediate",
          equipment: "Light weights or water bottles",
          description: "Low-impact strength exercises using light weights to maintain muscle mass and bone density.",
          steps: [
            "Warm up with arm circles and gentle stretching",
            "Bicep curls: 10-15 reps with light weights",
            "Wall push-ups: Stand arm's length from wall, push against it",
            "Seated rows: Pull elbows back, squeeze shoulder blades",
            "Leg extensions: Sit and straighten one leg at a time",
            "Calf raises: Rise up on toes, hold, lower slowly",
            "Cool down with stretching all worked muscles"
          ],
          benefits: [
            "Maintains muscle mass",
            "Strengthens bones",
            "Improves daily function",
            "Boosts metabolism"
          ],
          video: "/static/videos/strength-training.mp4",
          image: "/static/images/strength-exercise.jpg"
        }
      ],

      // Entertainment Data
      entertainment: {
        books: [
          {
            id: 1,
            title: "The Thursday Murder Club",
            author: "Richard Osman",
            genre: "Mystery",
            description: "Four retirees meet weekly to investigate cold cases, but find themselves with a hot case on their hands.",
            rating: 4.5,
            image: "/static/images/book1.jpg",
            summary: "A delightful mystery featuring Elizabeth, Joyce, Ibrahim, and Ron - four retirees living in a Kent retirement community who meet weekly to investigate unsolved crimes. When a real murder occurs right on their doorstep, they find themselves in the middle of their first live case.",
            why_recommended: "Perfect for seniors who enjoy puzzles and mysteries, featuring relatable protagonists who prove that age is just a number when it comes to sharp thinking and adventure."
          },
          {
            id: 2,
            title: "Educated",
            author: "Tara Westover",
            genre: "Memoir",
            description: "A memoir about education, learning, and the power of knowledge to transform a life.",
            rating: 4.7,
            image: "/static/images/book2.jpg",
            summary: "Born into a survivalist family in rural Idaho, Tara Westover was 17 the first time she set foot in a classroom. Her quest for knowledge led her to Harvard and Cambridge, but the pursuit of learning came at great personal cost.",
            why_recommended: "An inspiring story about the transformative power of education and self-determination that resonates with readers of all ages."
          },
          {
            id: 3,
            title: "The Midnight Library",
            author: "Matt Haig",
            genre: "Fiction",
            description: "A novel about life, hope, and the infinite possibilities that exist between life and death.",
            rating: 4.4,
            image: "/static/images/book3.jpg",
            summary: "Nora Seed finds herself in a magical library between life and death, where each book represents a different version of her life. She must decide which life is worth living.",
            why_recommended: "A thoughtful exploration of choices, regret, and possibility that offers hope and philosophical reflection on life's meaning."
          }
        ],
        movies: [
          {
            id: 1,
            title: "The Best Exotic Marigold Hotel",
            year: 2011,
            genre: "Comedy-Drama",
            description: "British retirees move to a retirement hotel in India for their golden years.",
            rating: 4.3,
            image: "/static/images/movie1.jpg",
            cast: "Judi Dench, Maggie Smith, Bill Nighy",
            summary: "A group of British retirees move to what they believe is a newly restored hotel in India. Though the hotel is not quite as advertised, they find renewal and adventure in their golden years.",
            why_watch: "Heartwarming story about second chances, friendship, and finding joy in unexpected places. Features stellar performances from beloved British actors."
          },
          {
            id: 2,
            title: "Up",
            year: 2009,
            genre: "Animation/Adventure",
            description: "An elderly man ties balloons to his house and flies to South America to fulfill a promise.",
            rating: 4.8,
            image: "/static/images/movie2.jpg",
            cast: "Ed Asner, Christopher Plummer, Jordan Nagai",
            summary: "Carl, a 78-year-old widower, ties thousands of balloons to his house and flies to South America to fulfill a promise to his late wife. He accidentally takes a young Boy Scout along for the adventure.",
            why_watch: "A beautiful story about love, loss, adventure, and intergenerational friendship that appeals to all ages with its heartfelt message."
          },
          {
            id: 3,
            title: "The Intern",
            year: 2015,
            genre: "Comedy-Drama",
            description: "A 70-year-old widower becomes an intern at an online fashion website.",
            rating: 4.2,
            image: "/static/images/movie3.jpg",
            cast: "Robert De Niro, Anne Hathaway",
            summary: "Ben Whittaker, a 70-year-old widower, becomes a senior intern at an online fashion website run by Jules Ostin. Despite the generational gap, they form an unlikely friendship.",
            why_watch: "An uplifting story about staying relevant, forming new relationships, and proving that experience and wisdom are valuable at any age."
          }
        ],
        music: [
          {
            id: 1,
            title: "Golden Oldies Collection",
            artist: "Various Artists",
            genre: "Classic Hits",
            description: "Best hits from the 1950s-1970s featuring timeless classics.",
            image: "/static/images/music1.jpg",
            songs: ["Blue Suede Shoes - Elvis Presley", "What a Wonderful World - Louis Armstrong", "Respect - Aretha Franklin", "My Girl - The Temptations"],
            why_listen: "Nostalgic collection that brings back beautiful memories and includes songs perfect for singing along."
          },
          {
            id: 2,
            title: "Relaxing Classical",
            artist: "Various Classical Artists",
            genre: "Classical",
            description: "Peaceful classical pieces perfect for relaxation and meditation.",
            image: "/static/images/music2.jpg",
            songs: ["Clair de Lune - Debussy", "Canon in D - Pachelbel", "Air on G String - Bach", "Moonlight Sonata - Beethoven"],
            why_listen: "Calming melodies that reduce stress, improve focus, and create a peaceful atmosphere for reading or relaxing."
          },
          {
            id: 3,
            title: "Folk and Country Classics",
            artist: "Various Artists",
            genre: "Folk/Country",
            description: "Heartfelt folk and country songs with meaningful lyrics.",
            image: "/static/images/music3.jpg",
            songs: ["Blowin' in the Wind - Bob Dylan", "The Sound of Silence - Simon & Garfunkel", "Country Roads - John Denver", "Big Yellow Taxi - Joni Mitchell"],
            why_listen: "Storytelling through music with lyrics that resonate and melodies that comfort the soul."
          }
        ],
        activities: [
          {
            id: 1,
            title: "Crossword Puzzles",
            difficulty: "Easy to Hard",
            description: "Daily crossword puzzles to keep your mind sharp and vocabulary active.",
            benefits: ["Improves memory", "Enhances vocabulary", "Provides mental stimulation", "Offers sense of accomplishment"],
            how_to_start: "Start with easy puzzles and gradually increase difficulty. Use pencil so you can erase. Don't be afraid to look up answers - learning is part of the fun!",
            image: "/static/images/crossword.jpg"
          },
          {
            id: 2,
            title: "Gardening",
            difficulty: "Beginner Friendly",
            description: "Indoor and outdoor gardening activities perfect for seniors.",
            benefits: ["Light physical exercise", "Connects with nature", "Provides fresh herbs/vegetables", "Reduces stress"],
            how_to_start: "Begin with easy-to-grow plants like herbs (basil, mint) or flowers (marigolds). Use raised beds or containers for easier access.",
            image: "/static/images/gardening.jpg"
          },
          {
            id: 3,
            title: "Art and Crafts",
            difficulty: "All Levels",
            description: "Creative activities including painting, knitting, and simple crafts.",
            benefits: ["Stimulates creativity", "Improves hand dexterity", "Provides beautiful results", "Offers social opportunities"],
            how_to_start: "Try watercolor painting, simple knitting projects, or scrapbooking. Many community centers offer classes and supplies.",
            image: "/static/images/arts-crafts.jpg"
          }
        ]
      },

      // Current article/item being viewed
      currentItem: null,
      
      // Loading states
      loading: false
    };
  },

  computed: {
    backgroundStyle() {
      // Use the global display settings for consistent theming
      if (window.DisplaySettings) {
        return window.DisplaySettings.getBackgroundStyle();
      }
      return 'background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%);';
    },

    // Combine static and live news data
    allNewsArticles() {
      return [...this.liveNews, ...this.newsArticles];
    },

    // Enhanced diet tips with API data
    allDietTips() {
      const apiTips = this.healthTips.map(tip => ({
        id: tip.id + 1000,
        title: tip.title,
        content: tip.content,
        tips: [tip.content],
        image: "/static/images/health-tips.svg"
      }));
      return [...apiTips, ...this.dietTips];
    },

    // Weather-based recommendations
    weatherRecommendations() {
      if (!this.weatherData) return [];
      
      const temp = this.weatherData.temperature;
      const recommendations = [];
      
      if (temp > 25) {
        recommendations.push({
          title: "Stay Cool & Hydrated",
          content: `It's ${temp}°C today. Remember to drink extra water and stay in shade during peak hours.`,
          icon: "🌡️"
        });
      } else if (temp < 15) {
        recommendations.push({
          title: "Stay Warm",
          content: `Temperature is ${temp}°C. Dress warmly and consider indoor exercises today.`,
          icon: "🧥"
        });
      }
      
      if (this.weatherData.description.includes('rain')) {
        recommendations.push({
          title: "Indoor Activities",
          content: "Rainy weather is perfect for indoor exercises, reading, or puzzle-solving.",
          icon: "🌧️"
        });
      }
      
      return recommendations;
    }
  },

  mounted() {
    // Apply global display settings
    if (window.DisplaySettings) {
      window.DisplaySettings.applySettings();
    }
    
    // Initialize API data
    this.initializeAPIs();
  },

  methods: {
    // ==================== Initialization ====================
    
    async initializeAPIs() {
      // Load essential data on startup
      try {
        await Promise.all([
          this.fetchDailyQuote(),
          this.fetchWeatherData(),
          this.fetchHealthTips()
        ]);
      } catch (error) {
        console.error('Error initializing APIs:', error);
      }
    },
    
    // ==================== API Integration Methods ====================
    
    async fetchLiveNews() {
      this.loading = true;
      try {
        // Using free NewsAPI.org (limited requests, but good for demo)
        const response = await fetch('https://newsapi.org/v2/top-headlines?country=us&category=health&pageSize=5&apiKey=demo');
        
        // Fallback to JSONPlaceholder for demo purposes if NewsAPI fails
        if (!response.ok) {
          const fallbackResponse = await fetch('https://jsonplaceholder.typicode.com/posts?_limit=5');
          const fallbackData = await fallbackResponse.json();
          
          this.liveNews = fallbackData.map((post, index) => ({
            id: post.id,
            title: `Health Update: ${post.title.substring(0, 50)}...`,
            summary: post.body.substring(0, 100) + '...',
            content: post.body,
            date: new Date().toLocaleDateString(),
            category: 'Health',
            author: 'Health Reporter',
            source: 'Demo News'
          }));
        } else {
          const data = await response.json();
          this.liveNews = data.articles?.map(article => ({
            id: Date.now() + Math.random(),
            title: article.title,
            summary: article.description || 'Click to read more...',
            content: article.content || article.description,
            date: new Date(article.publishedAt).toLocaleDateString(),
            category: 'Health',
            author: article.author || 'News Reporter',
            source: article.source.name
          })) || [];
        }
      } catch (error) {
        console.error('Error fetching news:', error);
        this.error = 'Unable to load latest news. Showing cached content.';
      }
      this.loading = false;
    },

    async fetchDailyQuote() {
      try {
        const response = await fetch('https://api.quotable.io/random?tags=motivational,wisdom,life');
        const data = await response.json();
        
        this.dailyQuote = {
          text: data.content,
          author: data.author,
          category: data.tags.join(', ')
        };
      } catch (error) {
        console.error('Error fetching quote:', error);
        this.dailyQuote = {
          text: "Every day is a new beginning. Take a deep breath, smile, and start again.",
          author: "Unknown",
          category: "motivation"
        };
      }
    },

    async fetchWeatherData() {
      try {
        // Using OpenWeatherMap free API (demo key - replace with real one)
        const response = await fetch('https://api.openweathermap.org/data/2.5/weather?q=London&appid=demo&units=metric');
        
        if (!response.ok) {
          // Fallback to a weather mock
          this.weatherData = {
            city: 'Your City',
            temperature: Math.floor(Math.random() * 15) + 20, // 20-35°C
            description: ['Sunny', 'Partly Cloudy', 'Clear', 'Pleasant'][Math.floor(Math.random() * 4)],
            humidity: Math.floor(Math.random() * 30) + 40, // 40-70%
            windSpeed: Math.floor(Math.random() * 10) + 5 // 5-15 km/h
          };
        } else {
          const data = await response.json();
          this.weatherData = {
            city: data.name,
            temperature: Math.round(data.main.temp),
            description: data.weather[0].description,
            humidity: data.main.humidity,
            windSpeed: Math.round(data.wind.speed * 3.6) // Convert m/s to km/h
          };
        }
      } catch (error) {
        console.error('Error fetching weather:', error);
        this.weatherData = {
          city: 'Your Area',
          temperature: 24,
          description: 'Pleasant',
          humidity: 55,
          windSpeed: 8
        };
      }
    },

    async fetchHealthTips() {
      try {
        // Using a free health tips API or fallback to curated content
        const tips = [
          {
            id: 1,
            title: "Stay Hydrated",
            content: "Drink 8 glasses of water daily to maintain proper hydration, especially important for seniors.",
            category: "General Health",
            icon: "💧"
          },
          {
            id: 2,
            title: "Get Quality Sleep",
            content: "Aim for 7-8 hours of sleep nightly. Good sleep supports immune function and mental clarity.",
            category: "Sleep Health",
            icon: "😴"
          },
          {
            id: 3,
            title: "Move Regularly",
            content: "Take short walks throughout the day. Even 10 minutes of movement can boost circulation.",
            category: "Physical Activity",
            icon: "🚶"
          },
          {
            id: 4,
            title: "Practice Deep Breathing",
            content: "Take 5 minutes daily for deep breathing exercises to reduce stress and improve oxygen flow.",
            category: "Mental Health",
            icon: "🧘"
          },
          {
            id: 5,
            title: "Eat Colorful Foods",
            content: "Include fruits and vegetables of different colors to ensure a variety of nutrients.",
            category: "Nutrition",
            icon: "🌈"
          }
        ];
        
        this.healthTips = tips;
      } catch (error) {
        console.error('Error fetching health tips:', error);
      }
    },

    async fetchRecipeRecommendations() {
      try {
        // Using Spoonacular API (free tier) or fallback content
        const response = await fetch('https://api.spoonacular.com/recipes/random?number=3&tags=healthy,low-sodium&apiKey=demo');
        
        if (!response.ok) {
          // Fallback to curated healthy recipes
          return [
            {
              id: 1,
              title: "Heart-Healthy Salmon Bowl",
              ingredients: ["Salmon fillet", "Brown rice", "Steamed broccoli", "Avocado", "Lemon"],
              instructions: "Grill salmon, serve over brown rice with steamed vegetables and avocado slices.",
              prepTime: "25 minutes",
              difficulty: "Easy",
              nutrition: "High in Omega-3, protein, and fiber"
            },
            {
              id: 2,
              title: "Mediterranean Vegetable Soup",
              ingredients: ["Tomatoes", "Zucchini", "Bell peppers", "Olive oil", "Herbs"],
              instructions: "Sauté vegetables, add broth, simmer until tender. Season with herbs.",
              prepTime: "30 minutes",
              difficulty: "Easy",
              nutrition: "Rich in antioxidants and vitamins"
            }
          ];
        }
        
        const data = await response.json();
        return data.recipes || [];
      } catch (error) {
        console.error('Error fetching recipes:', error);
        return [];
      }
    },

    // Enhanced section handlers with API integration
    async selectSection(section) {
      this.selectedSection = section;
      this.currentPage = section;
      this.currentItem = null;
      
      // Load live data based on section
      switch(section) {
        case 'news':
          if (this.liveNews.length === 0) {
            await this.fetchLiveNews();
          }
          break;
        case 'diet':
          if (this.healthTips.length === 0) {
            await this.fetchHealthTips();
          }
          break;
        case 'entertainment':
          if (!this.dailyQuote) {
            await this.fetchDailyQuote();
          }
          break;
      }
    },

    goToMainPage() {
      this.currentPage = "main";
      this.selectedSection = "";
      this.currentItem = null;
    },

    viewItem(item) {
      this.currentItem = item;
    },

    goBack() {
      if (this.currentItem) {
        this.currentItem = null;
      } else {
        this.goToMainPage();
      }
    },

    async refreshAllData() {
      this.loading = true;
      try {
        await Promise.all([
          this.fetchDailyQuote(),
          this.fetchWeatherData(),
          this.fetchHealthTips(),
          this.fetchLiveNews()
        ]);
      } catch (error) {
        console.error('Error refreshing data:', error);
        this.error = 'Unable to refresh data. Please try again later.';
      }
      this.loading = false;
    },

    formatDate(dateString) {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', { 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
      });
    }
  },

  template: `
    <div :style="backgroundStyle" style="min-height: 100vh; padding: 20px; font-family: 'Segoe UI', sans-serif;">
      
      <!-- Header with Back Button -->
      <div class="container">
        <div class="d-flex align-items-center justify-content-between mb-4">
          <div class="d-flex align-items-center">
            <button 
              v-if="currentPage !== 'main'" 
              @click="goBack" 
              class="btn btn-light me-3 rounded-pill shadow-sm"
              style="padding: 10px 20px;">
              <i class="fas fa-arrow-left me-2"></i>Back
            </button>
            <h1 class="text-white fw-bold mb-0 display-6">
              {{ currentPage === 'main' ? 'Explore & Discover' : 
               currentPage === 'news' ? '📰 Latest News' :
               currentPage === 'diet' ? '🥗 Nutrition & Diet' :
               currentPage === 'exercise' ? '🏃‍♂️ Exercise & Fitness' :
               '🎶 Entertainment & Activities' }}
            </h1>
          </div>
          
          <!-- Refresh Button for main page -->
          <div v-if="currentPage === 'main'" class="d-flex justify-content-end">
            <button 
              @click="refreshAllData"
              :disabled="loading"
              class="btn btn-light rounded-pill shadow-sm"
              style="padding: 10px 20px;">
              <i class="fas fa-sync-alt me-2" :class="{ 'fa-spin': loading }"></i>
              {{ loading ? 'Refreshing...' : 'Refresh Content' }}
            </button>
          </div>
        </div>

        <!-- Main Page - Category Selection -->
        <div v-if="currentPage === 'main'" class="animate__animated animate__fadeInUp">
          
          <!-- Welcome Card -->
          <div class="card shadow-lg border-0 mb-5" style="border-radius: 25px; background: rgba(255, 255, 255, 0.95);">
            <div class="card-body p-5 text-center">
              <h2 class="text-dark mb-3 fw-bold">{{ message }}</h2>
              <p class="text-muted fw-medium fs-5">Discover activities, resources, and recommendations designed specifically for seniors to enhance your daily life.</p>
            </div>
          </div>

          <!-- Live Data Dashboard -->
          <div class="row g-3 mb-4">
            <!-- Daily Quote Widget -->
            <div class="col-12 col-md-6 col-lg-4" v-if="dailyQuote">
              <div class="card h-100 shadow border-0" style="border-radius: 15px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);">
                <div class="card-body p-4 text-white">
                  <h6 class="fw-bold mb-3">💭 Daily Inspiration</h6>
                  <p class="fst-italic mb-3">"{{ dailyQuote.text }}"</p>
                  <div class="small opacity-75">— {{ dailyQuote.author }}</div>
                </div>
              </div>
            </div>

            <!-- Weather Widget -->
            <div class="col-12 col-md-6 col-lg-4" v-if="weatherData">
              <div class="card h-100 shadow border-0" style="border-radius: 15px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);">
                <div class="card-body p-4 text-white">
                  <h6 class="fw-bold mb-3">🌤️ Today's Weather</h6>
                  <div class="d-flex justify-content-between align-items-center">
                    <div>
                      <div class="h3 mb-0">{{ weatherData.temperature }}°C</div>
                      <small>{{ weatherData.description }}</small>
                    </div>
                    <div class="text-end small">
                      <div>{{ weatherData.city }}</div>
                      <div>Humidity: {{ weatherData.humidity }}%</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Health Tip Widget -->
            <div class="col-12 col-lg-4" v-if="healthTips.length > 0">
              <div class="card h-100 shadow border-0" style="border-radius: 15px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);">
                <div class="card-body p-4 text-white">
                  <h6 class="fw-bold mb-3">{{ healthTips[0].icon }} Daily Health Tip</h6>
                  <h6 class="fw-semibold">{{ healthTips[0].title }}</h6>
                  <p class="small mb-0">{{ healthTips[0].content }}</p>
                </div>
              </div>
            </div>

            <!-- Weather Recommendations -->
            <div class="col-12" v-if="weatherRecommendations.length > 0">
              <div class="card shadow border-0" style="border-radius: 15px; background: rgba(255, 248, 220, 0.95);">
                <div class="card-body p-3">
                  <h6 class="fw-bold text-dark mb-3">🌟 Today's Recommendations</h6>
                  <div class="row g-2">
                    <div class="col-12 col-md-6" v-for="rec in weatherRecommendations" :key="rec.title">
                      <div class="d-flex align-items-center p-2 rounded" style="background: rgba(255, 255, 255, 0.7);">
                        <span class="me-2" style="font-size: 1.2rem;">{{ rec.icon }}</span>
                        <div>
                          <div class="fw-semibold small">{{ rec.title }}</div>
                          <div class="text-muted" style="font-size: 0.8rem;">{{ rec.content }}</div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Loading Indicator -->
            <div class="col-12" v-if="loading">
              <div class="card shadow border-0" style="border-radius: 15px; background: rgba(255, 255, 255, 0.95);">
                <div class="card-body p-4 text-center">
                  <div class="spinner-border text-primary mb-3" role="status">
                    <span class="visually-hidden">Loading...</span>
                  </div>
                  <div class="text-muted">Loading fresh content for you...</div>
                </div>
              </div>
            </div>
          </div>

          <!-- Category Cards -->
          <div class="row g-4">
            <div class="col-12 col-sm-6 col-lg-3" 
                 v-for="section in [
                   { key: 'news', label: 'Latest News', icon: '📰', description: 'Health updates, community events, and senior-focused news' },
                   { key: 'diet', label: 'Nutrition & Diet', icon: '🥗', description: 'Healthy eating tips, recipes, and dietary guidance' },
                   { key: 'exercise', label: 'Exercise & Fitness', icon: '🏃‍♂️', description: 'Safe exercises, routines, and wellness activities' },
                   { key: 'entertainment', label: 'Entertainment', icon: '🎶', description: 'Books, movies, music, and engaging activities' }
                 ]" :key="section.key">

              <div class="card h-100 shadow-lg border-0 hover-card" 
                   style="border-radius: 20px; cursor: pointer; transition: all 0.3s ease; background: rgba(255, 255, 255, 0.95);"
                   @click="selectSection(section.key)"
                   @mouseenter="$event.currentTarget.style.transform='translateY(-10px)'"
                   @mouseleave="$event.currentTarget.style.transform='translateY(0)'">
                
                <div class="card-body p-4 text-center d-flex flex-column">
                  <div style="font-size: 3rem; margin-bottom: 1rem;">{{ section.icon }}</div>
                  <h5 class="text-dark fw-bold mb-3">{{ section.label }}</h5>
                  <p class="text-muted flex-grow-1">{{ section.description }}</p>
                  <button class="btn btn-primary rounded-pill mt-3" style="background: var(--app-primary-color, #a1c4fd); border: none;">
                    Explore <i class="fas fa-arrow-right ms-2"></i>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- News Section -->
        <div v-else-if="currentPage === 'news' && !currentItem" class="animate__animated animate__fadeInRight">
          <div class="row g-4">
            <div class="col-12 col-md-6 col-lg-4" v-for="article in allNewsArticles" :key="article.id">
              <div class="card h-100 shadow-lg border-0 hover-card" 
                   style="border-radius: 20px; cursor: pointer; transition: all 0.3s ease; background: rgba(255, 255, 255, 0.95);"
                   @click="viewItem(article)"
                   @mouseenter="$event.currentTarget.style.transform='translateY(-5px)'"
                   @mouseleave="$event.currentTarget.style.transform='translateY(0)'">
                
                <div class="card-body p-4">
                  <div class="d-flex justify-content-between align-items-start mb-3">
                    <span class="badge rounded-pill" 
                          :style="{ background: 'var(--app-primary-color, #a1c4fd)', color: 'white' }">
                      {{ article.category }}
                    </span>
                    <small class="text-muted">{{ formatDate(article.date) }}</small>
                  </div>
                  
                  <h5 class="card-title text-dark fw-bold mb-3">{{ article.title }}</h5>
                  <p class="card-text text-muted mb-3">{{ article.summary }}</p>
                  
                  <div class="d-flex justify-content-between align-items-center">
                    <small class="text-muted">By {{ article.author }}</small>
                    <button class="btn btn-sm rounded-pill" 
                            :style="{ background: 'var(--app-primary-color, #a1c4fd)', color: 'white', border: 'none' }">
                      Read More
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Diet Section -->
        <div v-else-if="currentPage === 'diet' && !currentItem" class="animate__animated animate__fadeInRight">
          <div class="row g-4">
            <div class="col-12 col-lg-6" v-for="tip in allDietTips" :key="tip.id">
              <div class="card h-100 shadow-lg border-0 hover-card" 
                   style="border-radius: 20px; cursor: pointer; transition: all 0.3s ease; background: rgba(255, 255, 255, 0.95);"
                   @click="viewItem(tip)"
                   @mouseenter="$event.currentTarget.style.transform='translateY(-5px)'"
                   @mouseleave="$event.currentTarget.style.transform='translateY(0)'">
                
                <div class="card-body p-4">
                  <h5 class="card-title text-dark fw-bold mb-3">🥗 {{ tip.title }}</h5>
                  <p class="card-text text-muted mb-4">{{ tip.content.substring(0, 200) }}...</p>
                  
                  <div class="mb-3">
                    <h6 class="text-dark fw-semibold">Quick Tips:</h6>
                    <ul class="list-unstyled">
                      <li v-for="tipItem in tip.tips.slice(0, 2)" :key="tipItem" class="text-muted mb-1">
                        <i class="fas fa-check-circle me-2" style="color: var(--app-primary-color, #a1c4fd);"></i>
                        {{ tipItem }}
                      </li>
                    </ul>
                  </div>
                  
                  <button class="btn btn-primary rounded-pill w-100" 
                          :style="{ background: 'var(--app-primary-color, #a1c4fd)', border: 'none' }">
                    Read Full Guide <i class="fas fa-arrow-right ms-2"></i>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Exercise Section -->
        <div v-else-if="currentPage === 'exercise' && !currentItem" class="animate__animated animate__fadeInRight">
          <div class="row g-4">
            <div class="col-12 col-lg-4" v-for="routine in exerciseRoutines" :key="routine.id">
              <div class="card h-100 shadow-lg border-0 hover-card" 
                   style="border-radius: 20px; cursor: pointer; transition: all 0.3s ease; background: rgba(255, 255, 255, 0.95);"
                   @click="viewItem(routine)"
                   @mouseenter="$event.currentTarget.style.transform='translateY(-5px)'"
                   @mouseleave="$event.currentTarget.style.transform='translateY(0)'">
                
                <div class="card-body p-4">
                  <div class="d-flex justify-content-between align-items-start mb-3">
                    <span class="badge rounded-pill" 
                          :style="{ background: routine.difficulty === 'Beginner' ? '#28a745' : '#ffc107', color: 'white' }">
                      {{ routine.difficulty }}
                    </span>
                    <span class="text-muted">{{ routine.duration }}</span>
                  </div>
                  
                  <h5 class="card-title text-dark fw-bold mb-3">🏃‍♂️ {{ routine.title }}</h5>
                  <p class="card-text text-muted mb-3">{{ routine.description }}</p>
                  
                  <div class="mb-3">
                    <small class="text-muted">Equipment: {{ routine.equipment }}</small>
                  </div>
                  
                  <div class="mb-3">
                    <h6 class="text-dark fw-semibold">Benefits:</h6>
                    <ul class="list-unstyled">
                      <li v-for="benefit in routine.benefits.slice(0, 2)" :key="benefit" class="text-muted mb-1">
                        <i class="fas fa-star me-2" style="color: var(--app-primary-color, #a1c4fd);"></i>
                        {{ benefit }}
                      </li>
                    </ul>
                  </div>
                  
                  <button class="btn btn-primary rounded-pill w-100" 
                          :style="{ background: 'var(--app-primary-color, #a1c4fd)', border: 'none' }">
                    Start Exercise <i class="fas fa-play ms-2"></i>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Entertainment Section -->
        <div v-else-if="currentPage === 'entertainment' && !currentItem" class="animate__animated animate__fadeInRight">
          
          <!-- Books Section -->
          <div class="mb-5">
            <h3 class="text-white fw-bold mb-4"><i class="fas fa-book me-2"></i>Recommended Books</h3>
            <div class="row g-4">
              <div class="col-12 col-md-6 col-lg-4" v-for="book in entertainment.books" :key="book.id">
                <div class="card h-100 shadow-lg border-0 hover-card" 
                     style="border-radius: 20px; cursor: pointer; transition: all 0.3s ease; background: rgba(255, 255, 255, 0.95);"
                     @click="viewItem(book)"
                     @mouseenter="$event.currentTarget.style.transform='translateY(-5px)'"
                     @mouseleave="$event.currentTarget.style.transform='translateY(0)'">
                  
                  <div class="card-body p-4">
                    <div class="d-flex justify-content-between align-items-start mb-3">
                      <span class="badge rounded-pill" 
                            :style="{ background: 'var(--app-primary-color, #a1c4fd)', color: 'white' }">
                        {{ book.genre }}
                      </span>
                      <div class="text-warning">
                        <i v-for="n in Math.floor(book.rating)" :key="n" class="fas fa-star"></i>
                        <span class="text-muted ms-1">{{ book.rating }}</span>
                      </div>
                    </div>
                    
                    <h5 class="card-title text-dark fw-bold mb-2">{{ book.title }}</h5>
                    <p class="text-muted mb-3">by {{ book.author }}</p>
                    <p class="card-text text-muted mb-3">{{ book.description }}</p>
                    
                    <button class="btn btn-primary rounded-pill w-100" 
                            :style="{ background: 'var(--app-primary-color, #a1c4fd)', border: 'none' }">
                      Learn More <i class="fas fa-arrow-right ms-2"></i>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Movies Section -->
          <div class="mb-5">
            <h3 class="text-white fw-bold mb-4"><i class="fas fa-film me-2"></i>Recommended Movies</h3>
            <div class="row g-4">
              <div class="col-12 col-md-6 col-lg-4" v-for="movie in entertainment.movies" :key="movie.id">
                <div class="card h-100 shadow-lg border-0 hover-card" 
                     style="border-radius: 20px; cursor: pointer; transition: all 0.3s ease; background: rgba(255, 255, 255, 0.95);"
                     @click="viewItem(movie)"
                     @mouseenter="$event.currentTarget.style.transform='translateY(-5px)'"
                     @mouseleave="$event.currentTarget.style.transform='translateY(0)'">
                  
                  <div class="card-body p-4">
                    <div class="d-flex justify-content-between align-items-start mb-3">
                      <span class="badge rounded-pill" 
                            :style="{ background: 'var(--app-primary-color, #a1c4fd)', color: 'white' }">
                        {{ movie.genre }}
                      </span>
                      <div class="text-warning">
                        <i v-for="n in Math.floor(movie.rating)" :key="n" class="fas fa-star"></i>
                        <span class="text-muted ms-1">{{ movie.rating }}</span>
                      </div>
                    </div>
                    
                    <h5 class="card-title text-dark fw-bold mb-2">{{ movie.title }} ({{ movie.year }})</h5>
                    <p class="text-muted mb-3">{{ movie.description }}</p>
                    <p class="text-muted small mb-3">Cast: {{ movie.cast }}</p>
                    
                    <button class="btn btn-primary rounded-pill w-100" 
                            :style="{ background: 'var(--app-primary-color, #a1c4fd)', border: 'none' }">
                      Learn More <i class="fas fa-arrow-right ms-2"></i>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Music Section -->
          <div class="mb-5">
            <h3 class="text-white fw-bold mb-4"><i class="fas fa-music me-2"></i>Music Collections</h3>
            <div class="row g-4">
              <div class="col-12 col-md-6 col-lg-4" v-for="music in entertainment.music" :key="music.id">
                <div class="card h-100 shadow-lg border-0 hover-card" 
                     style="border-radius: 20px; cursor: pointer; transition: all 0.3s ease; background: rgba(255, 255, 255, 0.95);"
                     @click="viewItem(music)"
                     @mouseenter="$event.currentTarget.style.transform='translateY(-5px)'"
                     @mouseleave="$event.currentTarget.style.transform='translateY(0)'">
                  
                  <div class="card-body p-4">
                    <span class="badge rounded-pill mb-3" 
                          :style="{ background: 'var(--app-primary-color, #a1c4fd)', color: 'white' }">
                      {{ music.genre }}
                    </span>
                    
                    <h5 class="card-title text-dark fw-bold mb-2">{{ music.title }}</h5>
                    <p class="text-muted mb-3">{{ music.description }}</p>
                    
                    <div class="mb-3">
                      <h6 class="text-dark fw-semibold">Featured Songs:</h6>
                      <ul class="list-unstyled">
                        <li v-for="song in music.songs.slice(0, 2)" :key="song" class="text-muted small mb-1">
                          <i class="fas fa-music me-2" style="color: var(--app-primary-color, #a1c4fd);"></i>
                          {{ song }}
                        </li>
                      </ul>
                    </div>
                    
                    <button class="btn btn-primary rounded-pill w-100" 
                            :style="{ background: 'var(--app-primary-color, #a1c4fd)', border: 'none' }">
                      Listen <i class="fas fa-play ms-2"></i>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Activities Section -->
          <div class="mb-5">
            <h3 class="text-white fw-bold mb-4"><i class="fas fa-puzzle-piece me-2"></i>Engaging Activities</h3>
            <div class="row g-4">
              <div class="col-12 col-md-6 col-lg-4" v-for="activity in entertainment.activities" :key="activity.id">
                <div class="card h-100 shadow-lg border-0 hover-card" 
                     style="border-radius: 20px; cursor: pointer; transition: all 0.3s ease; background: rgba(255, 255, 255, 0.95);"
                     @click="viewItem(activity)"
                     @mouseenter="$event.currentTarget.style.transform='translateY(-5px)'"
                     @mouseleave="$event.currentTarget.style.transform='translateY(0)'">
                  
                  <div class="card-body p-4">
                    <span class="badge rounded-pill mb-3" 
                          :style="{ background: 'var(--app-primary-color, #a1c4fd)', color: 'white' }">
                      {{ activity.difficulty }}
                    </span>
                    
                    <h5 class="card-title text-dark fw-bold mb-3">{{ activity.title }}</h5>
                    <p class="card-text text-muted mb-3">{{ activity.description }}</p>
                    
                    <div class="mb-3">
                      <h6 class="text-dark fw-semibold">Benefits:</h6>
                      <ul class="list-unstyled">
                        <li v-for="benefit in activity.benefits.slice(0, 2)" :key="benefit" class="text-muted small mb-1">
                          <i class="fas fa-check me-2" style="color: var(--app-primary-color, #a1c4fd);"></i>
                          {{ benefit }}
                        </li>
                      </ul>
                    </div>
                    
                    <button class="btn btn-primary rounded-pill w-100" 
                            :style="{ background: 'var(--app-primary-color, #a1c4fd)', border: 'none' }">
                      Get Started <i class="fas fa-arrow-right ms-2"></i>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Detailed View for Individual Items -->
        <div v-else-if="currentItem" class="animate__animated animate__fadeInLeft">
          
          <!-- News Article Detail -->
          <div v-if="currentPage === 'news'" class="card shadow-lg border-0" style="border-radius: 25px; background: rgba(255, 255, 255, 0.95);">
            <div class="card-body p-5">
              <div class="d-flex justify-content-between align-items-start mb-4">
                <span class="badge rounded-pill px-3 py-2" 
                      :style="{ background: 'var(--app-primary-color, #a1c4fd)', color: 'white', fontSize: '0.9rem' }">
                  {{ currentItem.category }}
                </span>
                <div class="text-muted">{{ formatDate(currentItem.date) }}</div>
              </div>
              
              <h1 class="text-dark fw-bold mb-4">{{ currentItem.title }}</h1>
              
              <div class="mb-4 p-3 rounded" style="background: rgba(161, 196, 253, 0.1);">
                <h5 class="text-dark fw-semibold mb-2">Summary</h5>
                <p class="text-muted mb-0">{{ currentItem.summary }}</p>
              </div>
              
              <div class="content-area" style="font-size: var(--app-font-size, 16px); line-height: 1.6;">
                <div v-html="currentItem.content.replace(/\\n/g, '<br><br>')"></div>
              </div>
              
              <hr class="my-4">
              
              <div class="d-flex justify-content-between align-items-center">
                <div class="text-muted">
                  <strong>Author:</strong> {{ currentItem.author }}
                </div>
                <button @click="goBack" class="btn btn-outline-primary rounded-pill px-4">
                  <i class="fas fa-arrow-left me-2"></i>Back to News
                </button>
              </div>
            </div>
          </div>

          <!-- Diet Tip Detail -->
          <div v-else-if="currentPage === 'diet'" class="card shadow-lg border-0" style="border-radius: 25px; background: rgba(255, 255, 255, 0.95);">
            <div class="card-body p-5">
              <h1 class="text-dark fw-bold mb-4">🥗 {{ currentItem.title }}</h1>
              
              <div class="content-area mb-4" style="font-size: var(--app-font-size, 16px); line-height: 1.6;">
                <div v-html="currentItem.content.replace(/\\n/g, '<br><br>')"></div>
              </div>
              
              <div class="p-4 rounded mb-4" style="background: rgba(161, 196, 253, 0.1);">
                <h5 class="text-dark fw-semibold mb-3">💡 Quick Tips to Remember</h5>
                <ul class="list-unstyled">
                  <li v-for="tip in currentItem.tips" :key="tip" class="mb-2">
                    <i class="fas fa-check-circle me-3" style="color: var(--app-primary-color, #a1c4fd);"></i>
                    {{ tip }}
                  </li>
                </ul>
              </div>
              
              <div class="text-center">
                <button @click="goBack" class="btn btn-primary rounded-pill px-5 py-3" 
                        :style="{ background: 'var(--app-primary-color, #a1c4fd)', border: 'none' }">
                  <i class="fas fa-arrow-left me-2"></i>Back to Nutrition
                </button>
              </div>
            </div>
          </div>

          <!-- Exercise Routine Detail -->
          <div v-else-if="currentPage === 'exercise'" class="card shadow-lg border-0" style="border-radius: 25px; background: rgba(255, 255, 255, 0.95);">
            <div class="card-body p-5">
              <div class="d-flex justify-content-between align-items-start mb-4">
                <div>
                  <h1 class="text-dark fw-bold mb-2">🏃‍♂️ {{ currentItem.title }}</h1>
                  <div class="d-flex gap-3">
                    <span class="badge rounded-pill px-3 py-2" 
                          :style="{ background: currentItem.difficulty === 'Beginner' ? '#28a745' : '#ffc107', color: 'white' }">
                      {{ currentItem.difficulty }}
                    </span>
                    <span class="badge rounded-pill px-3 py-2" style="background: #6c757d; color: white;">
                      {{ currentItem.duration }}
                    </span>
                  </div>
                </div>
              </div>
              
              <p class="text-muted mb-4 fs-5">{{ currentItem.description }}</p>
              
              <div class="row mb-4">
                <div class="col-md-6">
                  <div class="p-3 rounded" style="background: rgba(161, 196, 253, 0.1);">
                    <h5 class="text-dark fw-semibold mb-3">📋 Equipment Needed</h5>
                    <p class="mb-0">{{ currentItem.equipment }}</p>
                  </div>
                </div>
                <div class="col-md-6">
                  <div class="p-3 rounded" style="background: rgba(40, 167, 69, 0.1);">
                    <h5 class="text-dark fw-semibold mb-3">⭐ Benefits</h5>
                    <ul class="list-unstyled mb-0">
                      <li v-for="benefit in currentItem.benefits" :key="benefit" class="mb-1">
                        <i class="fas fa-star me-2 text-warning"></i>{{ benefit }}
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
              
              <div class="mb-4">
                <h5 class="text-dark fw-semibold mb-3">📝 Step-by-Step Instructions</h5>
                <ol class="list-group list-group-numbered">
                  <li v-for="(step, index) in currentItem.steps" :key="index" 
                      class="list-group-item border-0 ps-0 py-2" 
                      style="background: transparent;">
                    {{ step }}
                  </li>
                </ol>
              </div>
              
              <div class="text-center">
                <button @click="goBack" class="btn btn-primary rounded-pill px-5 py-3 me-3" 
                        :style="{ background: 'var(--app-primary-color, #a1c4fd)', border: 'none' }">
                  <i class="fas fa-arrow-left me-2"></i>Back to Exercises
                </button>
                <button class="btn btn-success rounded-pill px-5 py-3">
                  <i class="fas fa-play me-2"></i>Start Workout
                </button>
              </div>
            </div>
          </div>

          <!-- Entertainment Item Detail -->
          <div v-else-if="currentPage === 'entertainment'" class="card shadow-lg border-0" style="border-radius: 25px; background: rgba(255, 255, 255, 0.95);">
            <div class="card-body p-5">
              
              <!-- Book Detail -->
              <div v-if="currentItem.author">
                <div class="d-flex justify-content-between align-items-start mb-4">
                  <div>
                    <h1 class="text-dark fw-bold mb-2">📚 {{ currentItem.title }}</h1>
                    <p class="text-muted fs-5 mb-2">by {{ currentItem.author }}</p>
                    <div class="text-warning mb-3">
                      <i v-for="n in Math.floor(currentItem.rating)" :key="n" class="fas fa-star"></i>
                      <span class="text-muted ms-2">{{ currentItem.rating }}/5.0</span>
                    </div>
                  </div>
                  <span class="badge rounded-pill px-3 py-2" 
                        :style="{ background: 'var(--app-primary-color, #a1c4fd)', color: 'white' }">
                    {{ currentItem.genre }}
                  </span>
                </div>
                
                <div class="mb-4 p-4 rounded" style="background: rgba(161, 196, 253, 0.1);">
                  <h5 class="text-dark fw-semibold mb-3">📖 Summary</h5>
                  <p class="mb-0">{{ currentItem.summary }}</p>
                </div>
                
                <div class="mb-4 p-4 rounded" style="background: rgba(40, 167, 69, 0.1);">
                  <h5 class="text-dark fw-semibold mb-3">💭 Why We Recommend This Book</h5>
                  <p class="mb-0">{{ currentItem.why_recommended }}</p>
                </div>
              </div>

              <!-- Movie Detail -->
              <div v-else-if="currentItem.year">
                <div class="d-flex justify-content-between align-items-start mb-4">
                  <div>
                    <h1 class="text-dark fw-bold mb-2">🎬 {{ currentItem.title }} ({{ currentItem.year }})</h1>
                    <p class="text-muted fs-6 mb-2">{{ currentItem.cast }}</p>
                    <div class="text-warning mb-3">
                      <i v-for="n in Math.floor(currentItem.rating)" :key="n" class="fas fa-star"></i>
                      <span class="text-muted ms-2">{{ currentItem.rating }}/5.0</span>
                    </div>
                  </div>
                  <span class="badge rounded-pill px-3 py-2" 
                        :style="{ background: 'var(--app-primary-color, #a1c4fd)', color: 'white' }">
                    {{ currentItem.genre }}
                  </span>
                </div>
                
                <div class="mb-4 p-4 rounded" style="background: rgba(161, 196, 253, 0.1);">
                  <h5 class="text-dark fw-semibold mb-3">🎭 Plot Summary</h5>
                  <p class="mb-0">{{ currentItem.summary }}</p>
                </div>
                
                <div class="mb-4 p-4 rounded" style="background: rgba(40, 167, 69, 0.1);">
                  <h5 class="text-dark fw-semibold mb-3">🌟 Why Watch This Movie</h5>
                  <p class="mb-0">{{ currentItem.why_watch }}</p>
                </div>
              </div>

              <!-- Music Detail -->
              <div v-else-if="currentItem.songs">
                <div class="d-flex justify-content-between align-items-start mb-4">
                  <div>
                    <h1 class="text-dark fw-bold mb-2">🎵 {{ currentItem.title }}</h1>
                    <p class="text-muted fs-6 mb-3">{{ currentItem.artist }}</p>
                  </div>
                  <span class="badge rounded-pill px-3 py-2" 
                        :style="{ background: 'var(--app-primary-color, #a1c4fd)', color: 'white' }">
                    {{ currentItem.genre }}
                  </span>
                </div>
                
                <div class="mb-4 p-4 rounded" style="background: rgba(161, 196, 253, 0.1);">
                  <h5 class="text-dark fw-semibold mb-3">🎼 Featured Songs</h5>
                  <ul class="list-unstyled">
                    <li v-for="song in currentItem.songs" :key="song" class="mb-2">
                      <i class="fas fa-music me-3" style="color: var(--app-primary-color, #a1c4fd);"></i>
                      {{ song }}
                    </li>
                  </ul>
                </div>
                
                <div class="mb-4 p-4 rounded" style="background: rgba(40, 167, 69, 0.1);">
                  <h5 class="text-dark fw-semibold mb-3">🎯 Why Listen to This Collection</h5>
                  <p class="mb-0">{{ currentItem.why_listen }}</p>
                </div>
              </div>

              <!-- Activity Detail -->
              <div v-else-if="currentItem.benefits">
                <div class="d-flex justify-content-between align-items-start mb-4">
                  <div>
                    <h1 class="text-dark fw-bold mb-2">🎯 {{ currentItem.title }}</h1>
                  </div>
                  <span class="badge rounded-pill px-3 py-2" 
                        :style="{ background: 'var(--app-primary-color, #a1c4fd)', color: 'white' }">
                    {{ currentItem.difficulty }}
                  </span>
                </div>
                
                <p class="text-muted fs-5 mb-4">{{ currentItem.description }}</p>
                
                <div class="row mb-4">
                  <div class="col-md-6">
                    <div class="p-4 rounded" style="background: rgba(161, 196, 253, 0.1);">
                      <h5 class="text-dark fw-semibold mb-3">🌟 Benefits</h5>
                      <ul class="list-unstyled">
                        <li v-for="benefit in currentItem.benefits" :key="benefit" class="mb-2">
                          <i class="fas fa-check-circle me-3" style="color: var(--app-primary-color, #a1c4fd);"></i>
                          {{ benefit }}
                        </li>
                      </ul>
                    </div>
                  </div>
                  <div class="col-md-6">
                    <div class="p-4 rounded" style="background: rgba(40, 167, 69, 0.1);">
                      <h5 class="text-dark fw-semibold mb-3">🚀 How to Get Started</h5>
                      <p class="mb-0">{{ currentItem.how_to_start }}</p>
                    </div>
                  </div>
                </div>
              </div>
              
              <div class="text-center">
                <button @click="goBack" class="btn btn-primary rounded-pill px-5 py-3" 
                        :style="{ background: 'var(--app-primary-color, #a1c4fd)', border: 'none' }">
                  <i class="fas fa-arrow-left me-2"></i>Back to Entertainment
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `
});
