Vue.component("family-explore", {
  data() {
    return {
      currentCategory: null,
      loading: false,
      error: null,
      
      // Explore categories for family members
      exploreCategories: [
        {
          id: 'news',
          title: 'Latest News',
          icon: 'fa-newspaper',
          color: '#007bff',
          description: 'Stay updated with current events and news',
          content: 'Get the latest news updates from trusted sources.'
        },
        {
          id: 'weather',
          title: 'Weather Updates',
          icon: 'fa-cloud-sun',
          color: '#17a2b8',
          description: 'Check weather conditions and forecasts',
          content: 'Current weather conditions and weekly forecast for your area.'
        },
        {
          id: 'health',
          title: 'Health Tips',
          icon: 'fa-heartbeat',
          color: '#28a745',
          description: 'Health and wellness information',
          content: 'Daily health tips and wellness advice for the whole family.'
        },
        {
          id: 'family',
          title: 'Family Activities',
          icon: 'fa-users',
          color: '#ffc107',
          description: 'Ideas for family bonding and activities',
          content: 'Creative ideas for family time and bonding activities.'
        },
        {
          id: 'technology',
          title: 'Tech Help',
          icon: 'fa-laptop',
          color: '#6f42c1',
          description: 'Technology tips and tutorials',
          content: 'Easy-to-follow technology guides and helpful tips.'
        },
        {
          id: 'finance',
          title: 'Financial Tips',
          icon: 'fa-money-bill-wave',
          color: '#fd7e14',
          description: 'Financial planning and budgeting advice',
          content: 'Practical financial advice for families and caregivers.'
        },
        {
          id: 'recipes',
          title: 'Healthy Recipes',
          icon: 'fa-utensils',
          color: '#20c997',
          description: 'Nutritious meal ideas for seniors',
          content: 'Easy-to-make, healthy recipes suitable for seniors.'
        },
        {
          id: 'exercise',
          title: 'Exercise & Fitness',
          icon: 'fa-dumbbell',
          color: '#e83e8c',
          description: 'Safe exercises for elderly family members',
          content: 'Gentle exercises and fitness routines for seniors.'
        }
      ],
      
      // Educational content focused on caregiver care
      educationalPosts: [
        {
          id: 1,
          title: "Understanding Caregiver Burnout: Signs and Prevention",
          summary: "Learn to recognize the warning signs of caregiver burnout and discover effective strategies to prevent and manage it.",
          content: "Caregiver burnout is a state of physical, emotional, and mental exhaustion that affects people who care for others. Key signs include chronic fatigue, increased irritability, social withdrawal, and neglecting personal care. Prevention strategies include taking regular breaks, seeking support, maintaining social connections, and practicing self-care. Remember: taking care of yourself is not selfish—it's essential for providing quality care to your loved one.",
          date: "August 17, 2025",
          category: "Mental Health",
          author: "Dr. Sarah Johnson, Geriatric Specialist",
          image: "https://images.unsplash.com/photo-1559757148-5c350d0d3c56?w=400",
          readTime: "5 min read",
          tags: ["burnout", "self-care", "mental health"]
        },
        {
          id: 2,
          title: "Creating a Safe Home Environment for Seniors",
          summary: "Essential modifications and safety measures to prevent accidents and maintain independence at home.",
          content: "A safe home environment is crucial for senior independence. Key modifications include installing grab bars in bathrooms, improving lighting throughout the house, removing trip hazards like loose rugs, securing handrails on stairs, and ensuring emergency contacts are easily accessible. Consider installing a medical alert system and keeping a first aid kit readily available. Regular safety assessments help identify new risks as mobility changes.",
          date: "August 16, 2025",
          category: "Home Safety",
          author: "Maria Rodriguez, Occupational Therapist",
          image: "https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=400",
          readTime: "7 min read",
          tags: ["safety", "home modifications", "independence"]
        },
        {
          id: 3,
          title: "Nutrition Planning for Elderly Family Members",
          summary: "How to ensure proper nutrition and meal planning for seniors with specific dietary needs.",
          content: "Proper nutrition becomes increasingly important with age. Focus on nutrient-dense foods, adequate hydration, and addressing common challenges like decreased appetite or difficulty chewing. Plan meals rich in fiber, lean proteins, and essential vitamins. Consider meal prep strategies, involve seniors in food choices when possible, and monitor for signs of malnutrition. Consult healthcare providers about supplements and special dietary requirements.",
          date: "August 15, 2025",
          category: "Nutrition",
          author: "James Chen, Registered Dietitian",
          image: "https://images.unsplash.com/photo-1498837167922-ddd27525d352?w=400",
          readTime: "6 min read",
          tags: ["nutrition", "meal planning", "health"]
        }
      ]
    };
  },
  
  methods: {
    selectCategory(category) {
      this.currentCategory = category;
      console.log('Selected category:', category);
    },
    
    goBackToCategories() {
      this.currentCategory = null;
    },
    
    goBackToDashboard() {
      this.$router.push('/family/dashboard');
    }
  },
  
  mounted() {
    console.log('Family explore page mounted');
  },
  
  template: `
    <div style="min-height: 100vh; width: 100%; background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%);">
      
      <!-- Header Section -->
      <div class="container py-4">
        <div class="d-flex justify-content-between align-items-center mb-4">
          <button class="btn btn-outline-primary" @click="goBackToDashboard">
            <i class="fa fa-arrow-left me-2"></i> Back to Dashboard
          </button>
          <h2 class="text-center font-weight-bold text-dark m-0">
            <i class="fa fa-compass me-2"></i>
            <span v-if="!currentCategory">Family Explore Hub</span>
            <span v-else>{{ currentCategory.title }}</span>
          </h2>
          <div style="width: 120px;"></div> <!-- Spacer for centering -->
        </div>
      </div>

      <div class="container">
        
        <!-- Categories Grid View -->
        <div v-if="!currentCategory" class="row g-4 mb-5">
          <div v-for="category in exploreCategories" :key="category.id" class="col-md-6 col-lg-3">
            <div class="card h-100 border-0 shadow-sm" 
                 style="border-radius: 20px; cursor: pointer; transition: all 0.3s ease; background: rgba(255,255,255,0.95);"
                 @click="selectCategory(category)"
                 onmouseover="this.style.transform='translateY(-10px) scale(1.02)'; this.style.boxShadow='0 15px 35px rgba(0,0,0,0.15)'"
                 onmouseout="this.style.transform='translateY(0) scale(1)'; this.style.boxShadow='0 5px 15px rgba(0,0,0,0.1)'">
              <div class="card-body text-center p-4">
                <div class="mb-3">
                  <i :class="category.icon" class="fa fa-4x" :style="{color: category.color}"></i>
                </div>
                <h5 class="card-title font-weight-bold text-dark mb-3">{{ category.title }}</h5>
                <p class="card-text text-muted small">{{ category.description }}</p>
                <div class="mt-auto">
                  <span class="badge rounded-pill px-3 py-2" :style="{backgroundColor: category.color, color: 'white'}">
                    Explore Now
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Selected Category Content -->
        <div v-if="currentCategory" class="mb-5">
          <div class="d-flex align-items-center mb-4">
            <button class="btn btn-outline-secondary me-3" @click="goBackToCategories">
              <i class="fa fa-arrow-left me-2"></i> Back to Categories
            </button>
            <div class="d-flex align-items-center">
              <i :class="currentCategory.icon" class="fa fa-3x me-3" :style="{color: currentCategory.color}"></i>
              <div>
                <h3 class="mb-0 font-weight-bold">{{ currentCategory.title }}</h3>
                <small class="text-muted">{{ currentCategory.description }}</small>
              </div>
            </div>
          </div>

          <!-- Category Content -->
          <div class="row">
            <div class="col-12">
              <div class="card border-0 shadow-lg" style="border-radius: 20px; background: rgba(255,255,255,0.95);">
                <div class="card-body p-5 text-center">
                  <div style="padding: 80px 20px;">
                    <i :class="currentCategory.icon" class="fa fa-5x mb-4" :style="{color: currentCategory.color, opacity: 0.2}"></i>
                    <h2 class="mb-4 font-weight-bold">{{ currentCategory.title }}</h2>
                    <p class="text-muted mb-4 lead">{{ currentCategory.content }}</p>
                    
                    <!-- Feature Coming Soon Alert -->
                    <div class="alert alert-info d-inline-block" role="alert" style="border-radius: 15px; border: none; box-shadow: 0 5px 15px rgba(23, 162, 184, 0.2);">
                      <i class="fa fa-rocket me-2"></i>
                      <strong>Coming Soon!</strong> This feature will provide real-time {{ currentCategory.title.toLowerCase() }} content with live updates and interactive elements.
                    </div>
                    
                    <!-- Example content based on category -->
                    <div v-if="currentCategory.id === 'health'" class="mt-4">
                      <h5 class="mb-3">Sample Health Tips:</h5>
                      <div class="row g-3">
                        <div class="col-md-4">
                          <div class="card border-0" style="background: linear-gradient(45deg, #28a745, #20c997);">
                            <div class="card-body text-white text-center">
                              <i class="fa fa-apple-alt fa-2x mb-2"></i>
                              <h6>Nutrition</h6>
                              <small>Eat 5 servings of fruits & vegetables daily</small>
                            </div>
                          </div>
                        </div>
                        <div class="col-md-4">
                          <div class="card border-0" style="background: linear-gradient(45deg, #007bff, #6610f2);">
                            <div class="card-body text-white text-center">
                              <i class="fa fa-dumbbell fa-2x mb-2"></i>
                              <h6>Exercise</h6>
                              <small>30 minutes of moderate activity daily</small>
                            </div>
                          </div>
                        </div>
                        <div class="col-md-4">
                          <div class="card border-0" style="background: linear-gradient(45deg, #6f42c1, #e83e8c);">
                            <div class="card-body text-white text-center">
                              <i class="fa fa-bed fa-2x mb-2"></i>
                              <h6>Sleep</h6>
                              <small>7-9 hours of quality sleep nightly</small>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    <div v-else-if="currentCategory.id === 'weather'" class="mt-4">
                      <h5 class="mb-3">Weather Information:</h5>
                      <div class="card border-0" style="background: linear-gradient(45deg, #17a2b8, #20c997);">
                        <div class="card-body text-white text-center">
                          <i class="fa fa-cloud-sun fa-3x mb-3"></i>
                          <h5>This section will show current weather conditions</h5>
                          <p>Temperature, humidity, forecast, and weather alerts for your area</p>
                        </div>
                      </div>
                    </div>
                    
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Educational Resources Section (always visible) -->
        <div class="mb-5">
          <div class="text-center mb-4">
            <h3 class="font-weight-bold text-dark">
              <i class="fa fa-graduation-cap me-2" style="color: #6f42c1;"></i>
              Educational Resources for Caregivers
            </h3>
            <p class="text-muted">Essential knowledge for caring for your elderly family members</p>
          </div>
          
          <div class="row g-4">
            <div v-for="post in educationalPosts" :key="post.id" class="col-md-6 col-lg-4">
              <div class="card h-100 border-0 shadow-sm" 
                   style="border-radius: 20px; background: rgba(255,255,255,0.95); transition: all 0.3s ease; cursor: pointer;"
                   onmouseover="this.style.transform='translateY(-5px)'; this.style.boxShadow='0 10px 25px rgba(0,0,0,0.15)'"
                   onmouseout="this.style.transform='translateY(0)'; this.style.boxShadow='0 5px 15px rgba(0,0,0,0.1)'">
                
                <!-- Post Image -->
                <div style="height: 180px; overflow: hidden; border-radius: 20px 20px 0 0;">
                  <img :src="post.image" class="card-img-top" style="height: 100%; object-fit: cover; width: 100%;" :alt="post.title">
                </div>
                
                <!-- Post Content -->
                <div class="card-body d-flex flex-column p-4">
                  <div class="d-flex justify-content-between align-items-start mb-2">
                    <span class="badge rounded-pill" 
                          style="background: linear-gradient(45deg, #6f42c1, #e83e8c); color: white; font-size: 0.8rem;">
                      {{ post.category }}
                    </span>
                    <small class="text-muted">{{ post.readTime }}</small>
                  </div>
                  
                  <h6 class="card-title font-weight-bold mb-2" style="line-height: 1.3;">{{ post.title }}</h6>
                  <p class="card-text text-muted flex-grow-1 small">{{ post.summary }}</p>
                  
                  <div class="d-flex justify-content-between align-items-center mt-auto pt-2">
                    <small class="text-muted">
                      <i class="fa fa-calendar me-1"></i> {{ post.date }}
                    </small>
                    <div>
                      <span v-for="tag in post.tags.slice(0, 2)" :key="tag" 
                            class="badge bg-light text-dark me-1" style="font-size: 0.7rem;">
                        {{ tag }}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  `
});
