Vue.component("homepage-component", {
  data() {
    return {
      subheadline: "",
      fullText: "A one-stop solution for all the daily needs of Senior Citizens.",
      features: [
        { icon: "fa-microphone", tone: "s-tone-teal", title: "Talk to Saathi", text: "Set reminders, ask about your medicines or find a doctor just by speaking, in Hindi or English." },
        { icon: "fa-pills", tone: "s-tone-blue", title: "Never miss a medicine", text: "Reminders for medicines, walks and appointments. Caregivers are told if one is missed." },
        { icon: "fa-phone", tone: "s-tone-red", title: "Help in one tap", text: "The emergency button alerts every family member with your location and your doctor's number." },
        { icon: "fa-hospital", tone: "s-tone-amber", title: "Hospitals near you", text: "Nearest hospitals, doctors and pharmacies with distance, phone and directions." },
        { icon: "fa-heart-pulse", tone: "s-tone-green", title: "An early heads-up", text: "Family see a daily health check and are alerted when a routine suddenly changes." },
        { icon: "fa-video", tone: "s-tone-gray", title: "Stay close", text: "Messages and video calls with family and caregivers, all in one place." },
      ],
      steps: [
        { title: "Create accounts", text: "The senior and their family or caregiver each sign up, free." },
        { title: "Connect", text: "Invite each other by email and set up reminders, medicines and the family doctor." },
        { title: "Live with confidence", text: "Saathi reminds, listens and alerts family when help is needed." },
      ],
      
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
  mounted() {},
  methods: {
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
    <main>
      <div class="s-page">
        <!-- Hero -->
        <section class="s-hero row align-items-center">
          <div class="col-lg-6 mb-4 mb-lg-0">
            <div class="s-eyebrow mb-2">Senior care, together</div>
            <h1>Everyday help for seniors, <em>peace of mind</em> for family.</h1>
            <p class="s-lead mt-3">Reminders for medicines, a voice assistant that speaks Hindi and English,
              one-tap emergency help, and an early heads-up for family when something seems off.</p>
            <div class="d-flex flex-wrap mt-4" style="gap: 10px;">
              <router-link to="/register" class="btn btn-primary btn-lg">Get started, it's free</router-link>
              <router-link to="/login" class="btn btn-outline-secondary btn-lg">Log in</router-link>
            </div>
            <div class="d-flex flex-wrap mt-4" style="gap: 8px;">
              <span class="s-chip"><i class="fas fa-language"></i>Hindi &amp; English</span>
              <span class="s-chip"><i class="fas fa-mobile-screen-button"></i>Android &amp; web</span>
              <span class="s-chip"><i class="fas fa-text-height"></i>Large, clear text</span>
            </div>
          </div>
          <div class="col-lg-6">
            <div class="s-hero-art" aria-hidden="true">
              <div class="s-card" style="max-width: 380px; margin: 0 auto;">
                <div class="s-hello mb-3">
                  <img src="/static/senior1.jpeg" alt="" class="s-avatar" style="width:52px;height:52px;">
                  <div><div class="small text-muted">Good morning</div><strong style="font-size:1.15rem;">Your day at a glance</strong></div>
                </div>
                <div class="d-flex align-items-center p-2 mb-2" style="gap:12px;background:var(--s-surface-2);border-radius:12px;">
                  <span class="s-tile-icon s-tone-teal" style="width:38px;height:38px;"><i class="fas fa-pills"></i></span>
                  <div class="flex-grow-1"><strong>BP tablet</strong><div class="small text-muted">8:00 AM</div></div>
                  <span class="badge badge-success">Done</span>
                </div>
                <div class="d-flex align-items-center p-2 mb-2" style="gap:12px;background:var(--s-surface-2);border-radius:12px;">
                  <span class="s-tile-icon s-tone-blue" style="width:38px;height:38px;"><i class="fas fa-person-walking"></i></span>
                  <div class="flex-grow-1"><strong>Evening walk</strong><div class="small text-muted">6:00 PM</div></div>
                  <span class="badge badge-secondary">Later</span>
                </div>
                <div class="d-flex align-items-center p-2 mb-3" style="gap:12px;background:var(--s-surface-2);border-radius:12px;">
                  <span class="s-tile-icon s-tone-amber" style="width:38px;height:38px;"><i class="fas fa-microphone"></i></span>
                  <div class="flex-grow-1 small">"Remind me to call my son at 7"</div>
                </div>
                <div class="s-sos" style="padding:12px 16px;">
                  <span class="s-sos-icon" style="width:40px;height:40px;font-size:1.1rem;"><i class="fas fa-phone"></i></span>
                  <div><strong style="font-size:1.05rem;">Emergency</strong><span>Alerts family with your location</span></div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- Features -->
        <h2 class="s-section-title" style="margin-top: 40px;">What Saathi does</h2>
        <div class="s-grid s-grid-3">
          <div class="s-card s-feature" v-for="f in features" :key="f.title">
            <span class="s-tile-icon" :class="f.tone"><i class="fas" :class="f.icon"></i></span>
            <h3>{{ f.title }}</h3>
            <p>{{ f.text }}</p>
          </div>
        </div>

        <!-- How it works -->
        <h2 class="s-section-title" style="margin-top: 40px;">How it works</h2>
        <div class="s-grid s-grid-3">
          <div class="s-card" v-for="(step, i) in steps" :key="step.title">
            <div class="s-eyebrow">Step {{ i + 1 }}</div>
            <h3 class="h5 mt-2 mb-1">{{ step.title }}</h3>
            <p class="mb-0">{{ step.text }}</p>
          </div>
        </div>

        <!-- Ask Saathi AI -->
        <section class="s-card mt-5">
          <div class="d-flex align-items-center flex-wrap" style="gap: 14px;">
            <span class="s-tile-icon s-tone-teal"><i class="fas fa-robot"></i></span>
            <div class="flex-grow-1">
              <h2 class="h4 mb-1">Questions? Ask Saathi AI</h2>
              <p class="mb-0">Learn what Saathi can do before you sign up.</p>
            </div>
            <button class="btn btn-outline-primary" @click="toggleChatbot">
              {{ showChatbot ? 'Close chat' : 'Start a chat' }}
            </button>
          </div>
          <div v-if="showChatbot" class="mt-3">
            <div v-if="chatMessages.length <= 1" class="d-flex flex-wrap mb-3" style="gap: 8px;">
              <button v-for="q in suggestionQuestions" :key="q.id" class="btn btn-sm btn-outline-secondary" @click="sendSuggestion(q.text)">
                <i :class="q.icon"></i>{{ q.text }}
              </button>
            </div>
            <div ref="chatMessages" style="max-height: 320px; overflow-y: auto; background: var(--s-surface-2); border-radius: 12px; padding: 12px;">
              <div v-for="(m, i) in chatMessages" :key="i" class="d-flex mb-2" :class="m.isBot ? '' : 'justify-content-end'">
                <div :style="{ maxWidth: '85%', whiteSpace: 'pre-line', padding: '10px 14px', borderRadius: '14px',
                               background: m.isBot ? 'var(--s-surface)' : 'var(--s-primary)', color: m.isBot ? 'var(--s-text)' : '#fff',
                               border: m.isBot ? '1px solid var(--s-border)' : 'none' }">{{ m.text }}</div>
              </div>
              <div v-if="isTyping" class="small text-muted">Saathi is typing...</div>
            </div>
            <form class="d-flex mt-2" style="gap: 8px;" @submit.prevent="sendMessage">
              <label for="landing-chat" class="sr-only">Your question</label>
              <input id="landing-chat" v-model="userMessage" class="form-control" placeholder="Type your question">
              <button class="btn btn-primary" type="submit" aria-label="Send"><i class="fas fa-paper-plane"></i></button>
            </form>
          </div>
        </section>
      </div>

      <footer class="s-footer">
        <div class="mb-2">
          <router-link to="/about">About</router-link>
          <router-link to="/privacy">Privacy</router-link>
          <router-link to="/terms">Terms</router-link>
          <router-link to="/delete-account">Delete account</router-link>
        </div>
        Saathi is not a medical service. In an emergency call 112 or 108.
      </footer>
    </main>
  `,
});
