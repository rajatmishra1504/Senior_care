Vue.component("homepage-component", {
  data() {
    return {
      subheadline: "",
      fullText: "A one-stop solution for all the daily needs of Senior Citizens.",
      testimonials: [
        { text: "SAATHI has transformed how I manage my daily routine. The medication reminders and family connection features give me confidence and peace of mind.", author: "Dr. Meera Patel, 74" },
        { text: "As a caregiver, SAATHI helps me coordinate with families seamlessly. The platform makes professional caregiving more efficient and compassionate.", author: "Nurse Anjali Singh, 45" },
        { text: "My grandmother loves the AI assistant! It keeps her company and helps her remember important tasks. We feel more connected as a family now.", author: "Rohan Kumar, 28" },
        { text: "The emergency support and health monitoring features saved my life during a medical episode. SAATHI is truly a lifeline for seniors.", author: "Mr. Suresh Gupta, 78" },
        { text: "I was skeptical about technology, but SAATHI's simple interface and helpful reminders have made my golden years more independent and joyful.", author: "Mrs. Lakshmi Rao, 71" }
      ],
      currentTestimonialIndex: 0,
      isAnimating: false,
      
      // AI Chatbot data
      showChatbot: false,
      chatMessages: [
        { text: "Hi! I'm Saathi AI. How can I help you today?", isBot: true, time: new Date().toLocaleTimeString() }
      ],
      userMessage: "",
      isTyping: false,
      chatInitialized: true,
      
      // Suggestion questions
      suggestionQuestions: [
        {
          id: 1,
          text: "Tell me about this application",
          icon: "fas fa-info-circle"
        },
        {
          id: 2, 
          text: "What features do you have?",
          icon: "fas fa-list-ul"
        },
        {
          id: 3,
          text: "How can you help me?",
          icon: "fas fa-hands-helping"
        }
      ],
      
      // Explore Page data
      exploreLoading: false,
      selectedExploreCategory: "health",
      weatherData: { 
        temperature: "24°C", 
        condition: "Sunny", 
        location: "Your City",
        icon: "☀️" 
      },
      dailyQuote: {
        text: "The best time to plant a tree was 20 years ago. The second best time is now.",
        author: "Chinese Proverb"
      },
      healthTips: [
        "Start your day with 10 minutes of gentle stretching to improve flexibility and reduce morning stiffness",
        "Keep a gratitude journal - writing down 3 positive things daily can boost mental health and happiness",
        "Practice the 20-20-20 rule: Every 20 minutes, look at something 20 feet away for 20 seconds to protect your eyes",
        "Eat colorful vegetables and fruits daily - aim for a rainbow on your plate for maximum nutrition",
        "Stay socially connected - call a friend or family member regularly to maintain strong relationships",
        "Take vitamin D supplements and get morning sunlight for 15 minutes to support bone health",
        "Do brain exercises like puzzles, reading, or learning something new to keep your mind sharp",
        "Maintain a consistent sleep schedule - go to bed and wake up at the same time every day",
        "Practice deep breathing exercises during stressful moments to calm your mind and lower blood pressure",
        "Keep emergency contact numbers easily accessible and review your medication list with your doctor regularly"
      ],
      newsArticles: [
        {
          id: 1,
          title: "10 Simple Exercises for Seniors",
          summary: "Discover easy-to-follow exercises that can be done in your living room.",
          category: "Fitness",
          author: "Dr. Emily Rodriguez",
          image: "https://images.unsplash.com/photo-1559757148-5c350d0d3c56?w=400"
        },
        {
          id: 2,
          title: "Heart-Healthy Diet Tips",
          summary: "Learn about nutritious foods that support cardiovascular health.",
          category: "Nutrition", 
          author: "Nutritionist Maria Chen",
          image: "https://images.unsplash.com/photo-1498837167922-ddd27525d352?w=400"
        },
        {
          id: 3,
          title: "Managing Stress and Anxiety",
          summary: "Effective techniques for maintaining mental wellness in retirement.",
          category: "Mental Health",
          author: "Dr. Robert Thompson", 
          image: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400"
        }
      ]
    };
  },
  mounted() {
    this.startTypewriter();
    this.startTestimonialAnimation();
  },
  methods: {
    startTypewriter() {
      let i = 0;
      const interval = setInterval(() => {
        if (i < this.fullText.length) {
          this.subheadline += this.fullText.charAt(i);
          i++;
        } else {
          clearInterval(interval);
        }
      }, 50);
    },
    startTestimonialAnimation() {
      setInterval(() => {
        if (this.isAnimating) return;
        this.isAnimating = true;

        gsap.to(".testimonial-card", {
          opacity: 0,
          x: -50,
          duration: 0.5,
          ease: "power2.in",
          onComplete: () => {
            this.currentTestimonialIndex = (this.currentTestimonialIndex + 1) % this.testimonials.length;
            gsap.fromTo(
              ".testimonial-card",
              { opacity: 0, x: 50 },
              { opacity: 1, x: 0, duration: 0.5, ease: "power2.out", onComplete: () => (this.isAnimating = false) }
            );
          }
        });
      }, 4000);
    },
    
    // AI Chatbot Methods
    toggleChatbot() {
      this.showChatbot = !this.showChatbot;
      if (this.showChatbot) {
        this.$nextTick(() => {
          this.scrollChatToBottom();
        });
      }
    },
    
    sendMessage() {
      if (!this.userMessage.trim()) return;
      
      // Add user message
      this.chatMessages.push({
        text: this.userMessage,
        isBot: false,
        time: new Date().toLocaleTimeString()
      });
      
      const userMsg = this.userMessage;
      this.userMessage = "";
      this.isTyping = true;
      this.scrollChatToBottom();
      
      // Call backend API
      fetch('/api/v1/voice_assistant/public-chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: userMsg
        })
      })
      .then(response => response.json())
      .then(data => {
        this.isTyping = false;
        this.chatMessages.push({
          text: data.response || "I'm here to help! Feel free to ask me anything about SAATHI.",
          isBot: true,
          time: new Date().toLocaleTimeString()
        });
        this.scrollChatToBottom();
      })
      .catch(error => {
        console.error('Error:', error);
        this.isTyping = false;
        this.chatMessages.push({
          text: "I'm experiencing some technical difficulties, but I'm still here to help! Please try asking your question again.",
          isBot: true,
          time: new Date().toLocaleTimeString()
        });
        this.scrollChatToBottom();
      });
    },
    
    // Send suggestion question
    sendSuggestion(questionText) {
      this.userMessage = questionText;
      this.sendMessage();
    },
    
    generateAIResponse(userMessage) {
      const responses = [
        "I'm here to help you with your daily needs. What would you like assistance with?",
        "That's a great question! Let me help you with that. Would you like more specific information?",
        "I can assist you with health tips, reminders, or connecting with caregivers. What interests you?",
        "Thank you for reaching out! I'm designed to make your daily routine easier. How can I support you today?",
        "I understand you're looking for assistance. I can help with health information, daily activities, or family connections.",
        "That's wonderful! I'm here to provide personalized support for seniors. What specific area would you like help with?"
      ];
      return responses[Math.floor(Math.random() * responses.length)];
    },
    
    scrollChatToBottom() {
      this.$nextTick(() => {
        const chatContainer = this.$refs.chatMessages;
        if (chatContainer) {
          chatContainer.scrollTop = chatContainer.scrollHeight;
        }
      });
    },
    
    // Explore Methods
    selectCategory(category) {
      this.selectedExploreCategory = category;
    },
    
    openArticle(article) {
      if (article.url) {
        window.open(article.url, '_blank');
      }
    },
    
    getRandomTip() {
      const randomIndex = Math.floor(Math.random() * this.healthTips.length);
      return this.healthTips[randomIndex];
    }
  },
  template: `
    <div class="homepage-container" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 25%, #a8edea 50%, #fed6e3 75%, #c2e9fb 100%); background-size: 400% 400%; animation: gradientShift 15s ease infinite; min-height: 100vh; position: relative; overflow-x: hidden;">
      
      <!-- Animated Background Elements -->
      <div class="floating-elements">
        <div class="floating-circle circle1"></div>
        <div class="floating-circle circle2"></div>
        <div class="floating-circle circle3"></div>
        <div class="floating-triangle triangle1"></div>
        <div class="floating-triangle triangle2"></div>
      </div>
      
      <!-- Overlay for better content readability -->
      <div class="gradient-overlay"></div>
      
      <!-- Top Section: Single Unified Container -->
      <div class="container-fluid py-4" style="position: relative; z-index: 10;">
        <div class="row justify-content-center">
          <div class="col-lg-10 col-xl-9">
            <!-- Single Main Container with Enhanced Glass Effect -->
            <div class="main-content-container p-5 shadow-lg fade-in" 
                 style="background: rgba(255, 255, 255, 0.25); border-radius: 25px; backdrop-filter: blur(20px); border: 2px solid rgba(255, 255, 255, 0.3); box-shadow: 0 20px 40px rgba(0,0,0,0.15), inset 0 1px 0 rgba(255,255,255,0.4); position: relative;">
              
              <!-- Glass Morphism Border Effect -->
              <div class="glass-border-effect"></div>
              
              <div class="row g-4">
                <!-- Left Side - Welcome Message + Testimonials -->
                <div class="col-lg-8">
                  <!-- Welcome Section -->
                  <div class="welcome-section text-center mb-4">
                    <h1 class="display-4 fw-bold mb-3" style="background: linear-gradient(45deg, #667eea, #764ba2); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; text-shadow: 0 4px 8px rgba(0,0,0,0.1);">
                      Welcome to <span style="background: linear-gradient(45deg, #f0932b, #eb4d4b); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;">SAATHI</span>
                    </h1>
                    <p class="lead mb-4 typewriter" style="font-size: 1.25rem; color: #2c3e50; text-shadow: 0 2px 4px rgba(255,255,255,0.8);">{{ subheadline }}</p>
                    
                    <div class="d-flex justify-content-center gap-8 flex-wrap mb-4">
                      <router-link to="/know-more" class="btn btn-lg fw-semibold px-4 enhanced-btn me-4"
                        style="background: linear-gradient(45deg, #667eea, #764ba2); color: white; border: none; border-radius: 15px; box-shadow: 0 10px 25px rgba(102, 126, 234, 0.4); transition: all 0.3s ease; position: relative; overflow: hidden;">
                        <span style="position: relative; z-index: 2;">Know More</span>
                      </router-link>
                      <router-link to="/terms" class="btn btn-lg fw-semibold px-4 enhanced-btn"
                        style="background: linear-gradient(45deg, #a8edea, #fed6e3); color: #2c3e50; border: none; border-radius: 15px; box-shadow: 0 10px 25px rgba(168, 237, 234, 0.4); transition: all 0.3s ease; position: relative; overflow: hidden;">
                        <span style="position: relative; z-index: 2;">Terms & Conditions</span>
                      </router-link>
                    </div>
                  </div>

                  <!-- Testimonials Section -->
                  <div class="testimonials-section">
                    <h4 class="mb-3 fw-semibold text-center" style="color: #2c3e50; text-shadow: 0 2px 4px rgba(255,255,255,0.8);">What Our Users Say</h4>
                    <div class="testimonial-card text-center p-4" 
                      style="background: rgba(255, 255, 255, 0.35); border-radius: 20px; backdrop-filter: blur(15px); border: 1px solid rgba(255, 255, 255, 0.4); transition: all 0.3s ease; box-shadow: 0 8px 25px rgba(0,0,0,0.1);">
                      <p class="fs-6 mb-3 fw-normal" style="color: #2c3e50;">"{{ testimonials[currentTestimonialIndex].text }}"</p>
                      <h6 class="fw-semibold mb-0" style="color: #667eea;">- {{ testimonials[currentTestimonialIndex].author }}</h6>
                    </div>
                  </div>
                </div>
                
                <!-- Right Side - AI Chatbot -->
                <div class="col-lg-4">
                  <div class="chatbot-section h-100">
                    <!-- Chatbot Header -->
                    <div class="chatbot-header text-center mb-3">
                      <div class="saathi-avatar mb-3" style="position: relative;">
                        <div class="avatar-glow"></div>
                        <img src="/static/CH4G1APCHW.gif" 
                             alt="Saathi AI" 
                             class="avatar-gif"
                             style="width: 100px; height: 100px; border-radius: 50%; border: 3px solid rgba(255, 255, 255, 0.8); box-shadow: 0 10px 30px rgba(102, 126, 234, 0.3); position: relative; z-index: 2;">
                      </div>
                      <h4 class="fw-bold mb-2" style="background: linear-gradient(45deg, #667eea, #764ba2); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;">Saathi AI</h4>
                      <p class="text-muted mb-3" style="font-size: 0.9rem; color: #2c3e50 !important;">Your Personal Assistant</p>
                      <button @click="toggleChatbot" 
                              class="btn btn-primary fw-semibold px-3 enhanced-chat-btn"
                              style="background: linear-gradient(45deg, #667eea, #764ba2); border: none; border-radius: 15px; box-shadow: 0 8px 25px rgba(102, 126, 234, 0.4); font-size: 0.9rem; transition: all 0.3s ease; position: relative; overflow: hidden;">
                        <span style="position: relative; z-index: 2;">
                          <i class="fas fa-comments me-2"></i>
                          {{ showChatbot ? 'Hide Chat' : 'Let me help you!' }}
                        </span>
                      </button>
                    </div>
                    
                    <!-- Chatbot Interface -->
                    <div v-if="showChatbot" class="chatbot-interface" 
                         style="background: rgba(255, 255, 255, 0.9); border-radius: 20px; box-shadow: 0 15px 35px rgba(0,0,0,0.15); backdrop-filter: blur(20px); border: 2px solid rgba(255, 255, 255, 0.3);">
                      
                      <!-- Chat Header -->
                      <div class="chat-header p-3 border-bottom" 
                           style="background: linear-gradient(45deg, #667eea, #764ba2); color: white; border-radius: 18px 18px 0 0; position: relative; overflow: hidden;">
                        <div class="chat-header-glow"></div>
                        <div class="d-flex align-items-center" style="position: relative; z-index: 2;">
                          <div class="status-dot me-2" style="width: 6px; height: 6px; background: #4CAF50; border-radius: 50%; animation: pulse 2s infinite;"></div>
                          <span class="fw-semibold" style="font-size: 0.9rem;">Saathi AI - Online</span>
                        </div>
                      </div>
                      
                      <!-- Suggestion Questions (shown when chat is empty) -->
                      <div v-if="chatMessages.length <= 1" class="suggestion-questions p-3" 
                           style="background: linear-gradient(45deg, rgba(168, 237, 234, 0.1), rgba(254, 214, 227, 0.1)); border-bottom: 1px solid rgba(0,0,0,0.05);">
                        <p class="text-muted mb-3" style="font-size: 0.85rem; color: #2c3e50 !important;">Quick questions to get started:</p>
                        <div class="d-grid gap-2">
                          <button v-for="question in suggestionQuestions" 
                                  :key="question.id"
                                  @click="sendSuggestion(question.text)"
                                  class="btn btn-outline-primary btn-sm text-start suggestion-btn"
                                  style="border-radius: 20px; font-size: 0.8rem; padding: 8px 15px; border-color: #667eea; color: #667eea; transition: all 0.3s ease; position: relative; overflow: hidden;">
                            <span style="position: relative; z-index: 2;">
                              <i :class="question.icon" class="me-2"></i>
                              {{ question.text }}
                            </span>
                          </button>
                        </div>
                      </div>
                      
                      <!-- Chat Messages -->
                      <div ref="chatMessages" class="chat-messages p-3" 
                           :style="chatMessages.length <= 1 ? 'height: 200px; overflow-y: auto;' : 'height: 250px; overflow-y: auto;'">
                        <div v-for="(message, index) in chatMessages" :key="index" 
                             class="message mb-3" 
                             :class="{ 'user-message': !message.isBot, 'bot-message': message.isBot }">
                          <div class="d-flex" :class="{ 'justify-content-end': !message.isBot }">
                            <div class="message-bubble p-2" 
                                 :style="message.isBot ? 
                                   'background: linear-gradient(45deg, #e3f2fd, #bbdefb); border-radius: 16px 16px 16px 4px; max-width: 85%; font-size: 0.85rem; white-space: pre-line;' : 
                                   'background: linear-gradient(45deg, #6a11cb, #2575fc); color: white; border-radius: 16px 16px 4px 16px; max-width: 85%; font-size: 0.85rem;'">
                              <p class="mb-1">{{ message.text }}</p>
                              <small class="opacity-75" style="font-size: 0.7rem;">{{ message.time }}</small>
                            </div>
                          </div>
                        </div>
                        
                        <!-- Typing Indicator -->
                        <div v-if="isTyping" class="typing-indicator mb-3">
                          <div class="d-flex">
                            <div class="message-bubble p-2" 
                                 style="background: linear-gradient(45deg, #e3f2fd, #bbdefb); border-radius: 16px 16px 16px 4px; max-width: 85%;">
                              <div class="typing-dots">
                                <span></span><span></span><span></span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                      
                      <!-- Chat Input -->
                      <div class="chat-input p-3 border-top">
                        <div class="input-group">
                          <input v-model="userMessage" 
                                 @keypress.enter="sendMessage"
                                 type="text" 
                                 class="form-control form-control-sm" 
                                 placeholder="Type your message..."
                                 style="border-radius: 20px 0 0 20px; border: 1px solid #ddd; font-size: 0.85rem;">
                          <button @click="sendMessage" 
                                  class="btn btn-primary btn-sm" 
                                  style="background: linear-gradient(45deg, #6a11cb, #2575fc); border: none; border-radius: 0 20px 20px 0;">
                            <i class="fas fa-paper-plane"></i>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Bottom Section: Explore Features -->
      <div class="container-fluid py-4 mt-4" style="position: relative; z-index: 10;">
        <div class="explore-section">
          <!-- Explore Header -->
          <div class="text-center mb-5">
            <h2 class="fw-bold mb-3" style="background: linear-gradient(45deg, #667eea, #764ba2); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; text-shadow: 0 4px 8px rgba(0,0,0,0.1);">Explore & Discover</h2>
            <p class="fs-5" style="color: #2c3e50; text-shadow: 0 2px 4px rgba(255,255,255,0.8);">Stay informed, healthy, and connected</p>
          </div>
          
          <div class="row g-4">
            <!-- Weather Widget -->
            <div class="col-lg-3 col-md-6">
              <div class="content-card h-100 explore-card" 
                   style="background: linear-gradient(135deg, rgba(255, 255, 255, 0.9) 0%, rgba(168, 237, 234, 0.3) 100%); border-radius: 20px; box-shadow: 0 15px 35px rgba(0,0,0,0.15); backdrop-filter: blur(20px); border: 2px solid rgba(255, 255, 255, 0.3); transition: all 0.3s ease;">
                <div class="card-body text-center p-4">
                  <div class="weather-icon mb-3" style="font-size: 3.5rem; text-shadow: 0 4px 8px rgba(0,0,0,0.1);">{{ weatherData.icon }}</div>
                  <h4 class="fw-bold" style="background: linear-gradient(45deg, #667eea, #764ba2); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;">{{ weatherData.temperature }}</h4>
                  <p class="mb-1" style="color: #2c3e50;">{{ weatherData.condition }}</p>
                  <small style="color: #667eea;">{{ weatherData.location }}</small>
                </div>
              </div>
            </div>
            
            <!-- Daily Quote -->
            <div class="col-lg-3 col-md-6">
              <div class="content-card h-100 explore-card" 
                   style="background: linear-gradient(135deg, rgba(255, 255, 255, 0.9) 0%, rgba(254, 214, 227, 0.3) 100%); border-radius: 20px; box-shadow: 0 15px 35px rgba(0,0,0,0.15); backdrop-filter: blur(20px); border: 2px solid rgba(255, 255, 255, 0.3); transition: all 0.3s ease;">
                <div class="card-body p-4">
                  <div class="text-center mb-3">
                    <i class="fas fa-quote-right" style="font-size: 2.5rem; background: linear-gradient(45deg, #667eea, #764ba2); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; opacity: 0.8;"></i>
                  </div>
                  <p class="mb-3 font-italic text-center" style="color: #2c3e50;">"{{ dailyQuote.text }}"</p>
                  <p class="text-center mb-0"><small style="color: #667eea;">- {{ dailyQuote.author }}</small></p>
                </div>
              </div>
            </div>
            
            <!-- Health Tips -->
            <div class="col-lg-3 col-md-6">
              <div class="content-card h-100 explore-card" 
                   style="background: linear-gradient(135deg, rgba(255, 255, 255, 0.9) 0%, rgba(102, 126, 234, 0.2) 100%); border-radius: 20px; box-shadow: 0 15px 35px rgba(0,0,0,0.15); backdrop-filter: blur(20px); border: 2px solid rgba(255, 255, 255, 0.3); transition: all 0.3s ease;">
                <div class="card-body p-4">
                  <div class="d-flex align-items-center mb-3">
                    <i class="fas fa-heartbeat me-2" style="color: #e74c3c; font-size: 2rem; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.1));"></i>
                    <h5 class="fw-bold mb-0" style="background: linear-gradient(45deg, #667eea, #764ba2); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;">Health Tip</h5>
                  </div>
                  <p class="mb-3" style="color: #2c3e50;">{{ getRandomTip() }}</p>
                  <div class="text-center">
                    <button class="btn btn-sm enhanced-small-btn" @click="$forceUpdate()"
                            style="background: linear-gradient(45deg, #a8edea, #fed6e3); color: #2c3e50; border: none; border-radius: 15px; padding: 6px 15px; transition: all 0.3s ease; box-shadow: 0 4px 15px rgba(168, 237, 234, 0.3);">
                      <i class="fas fa-sync-alt me-1"></i> New Tip
                    </button>
                  </div>
                </div>
              </div>
            </div>
            
            <!-- News Articles Preview -->
            <div class="col-lg-3 col-md-6">
              <div class="content-card h-100 explore-card" 
                   style="background: linear-gradient(135deg, rgba(255, 255, 255, 0.9) 0%, rgba(118, 75, 162, 0.2) 100%); border-radius: 20px; box-shadow: 0 15px 35px rgba(0,0,0,0.15); backdrop-filter: blur(20px); border: 2px solid rgba(255, 255, 255, 0.3); transition: all 0.3s ease;">
                <div class="card-body p-4">
                  <div class="d-flex align-items-center mb-3">
                    <i class="fas fa-newspaper me-2" style="color: #3498db; font-size: 1.8rem; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.1));"></i>
                    <h5 class="fw-bold mb-0" style="background: linear-gradient(45deg, #667eea, #764ba2); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;">Health News</h5>
                  </div>
                  
                  <div class="article-preview" v-for="article in newsArticles.slice(0, 1)" :key="article.id" 
                       @click="openArticle(article)"
                       class="mb-3 p-3 rounded cursor-pointer"
                       style="background: rgba(102, 126, 234, 0.08); border: 1px solid rgba(102, 126, 234, 0.15); transition: all 0.3s ease; border-radius: 15px;"
                       onmouseover="this.style.background='rgba(102, 126, 234, 0.15)'; this.style.transform='translateY(-2px)'"
                       onmouseout="this.style.background='rgba(102, 126, 234, 0.08)'; this.style.transform='translateY(0)'">
                    <div class="d-flex">
                      <img :src="article.image" 
                           :alt="article.title"
                           class="me-3 rounded" 
                           style="width: 50px; height: 50px; object-fit: cover; border-radius: 10px !important;">
                      <div class="flex-grow-1">
                        <h6 class="fw-semibold mb-1" style="font-size: 0.85rem; color: #2c3e50;">{{ article.title }}</h6>
                        <small style="color: #667eea;">{{ article.category }}</small>
                      </div>
                    </div>
                  </div>
                  
                  <div class="text-center">
                    <small style="color: #2c3e50; opacity: 0.7;">No login required • Free access</small>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
});
