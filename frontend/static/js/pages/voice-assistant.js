const VoiceAssistantPage = {
  name: 'VoiceAssistantPage',
  data() {
    return {
      // Chat state
      messages: [],
      currentMessage: '',
      isTyping: false,
      isRecording: false,
      
      // Voice state
      mediaRecorder: null,
      audioChunks: [],
      selectedLanguage: 'en',
      
      // UI state
      showSidebar: true,
      conversations: [],
      selectedConversation: null,
      
      // Settings
      languages: [
        { code: 'en', name: 'English' },
        { code: 'hi', name: 'हिंदी (Hindi)' },
        { code: 'bn', name: 'বাংলা (Bengali)' },
        { code: 'gu', name: 'ગુજરાતી (Gujarati)' },
        { code: 'kn', name: 'ಕನ್ನಡ (Kannada)' },
        { code: 'ml', name: 'മലയാളം (Malayalam)' },
        { code: 'mr', name: 'मराठी (Marathi)' },
        { code: 'pa', name: 'ਪੰਜਾਬੀ (Punjabi)' },
        { code: 'ta', name: 'தமிழ் (Tamil)' },
        { code: 'te', name: 'తెలుగు (Telugu)' }
      ],
      
      // Loading states
      loadingHistory: false,
      sendingMessage: false,
      
      // Auto-scroll
      autoScroll: true,
      
      // Processing control
      isProcessing: false,
      currentChatId: null,
      pollingCancelled: false,
      
      // Voice response settings
      enableVoiceResponse: true,
      voiceResponseOptions: [
        { value: true, label: 'Text + Voice Response', icon: 'fas fa-volume-up' },
        { value: false, label: 'Text Only Response', icon: 'fas fa-comment' }
      ],
      
      // Speech synthesis initialization
      speechInitialized: false,
      isSpeaking: false,

      // Layout
      showHistory: false,
      showSettings: false,
      toast: null,
      suggestions: [
        { icon: 'fa-bell', tone: 's-tone-teal', text: 'Remind me to take my tablet at 8 pm' },
        { icon: 'fa-sun', tone: 's-tone-amber', text: "What's on today?" },
        { icon: 'fa-pills', tone: 's-tone-blue', text: 'What are my medicines?' },
        { icon: 'fa-user-doctor', tone: 's-tone-green', text: 'Call my doctor' },
        { icon: 'fa-hospital', tone: 's-tone-red', text: 'Where is the nearest hospital?' },
        { icon: 'fa-heart-pulse', tone: 's-tone-gray', text: 'Best heart doctor in my city' }
      ]
    };
  },
  
  mounted() {
    this.loadConversations();
    this.setupAutoScroll();
    this.checkMicrophonePermission();
    this.loadUserPreferences();
    this.setupVisibilityHandler();
    
    // Initialize TokenManager if not already available
    if (!window.TokenManager) {
      console.warn('TokenManager not available, using fallback authentication');
    }
  },
  
  methods: {
    // Helper method for authenticated requests with fallback
    async authenticatedFetch(url, options = {}) {
      if (window.TokenManager) {
        return await window.TokenManager.fetch(url, options);
      } else {
        // Fallback to traditional method
        const token = sessionStorage.getItem('token');
        return await fetch(url, {
          ...options,
          headers: {
            ...options.headers,
            'Authorization': `Bearer ${token}`
          }
        });
      }
    },

    async checkMicrophonePermission() {
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          console.error('MediaDevices not supported');
          this.showNotification('Voice recording not supported in this browser', 'warning');
          return;
        }
        
        // Check microphone permission
        const permission = await navigator.permissions.query({ name: 'microphone' });
        console.log('Microphone permission:', permission.state);
        
        if (permission.state === 'denied') {
          this.showNotification('Microphone access denied. Please enable microphone permissions.', 'error');
        }
        
        // Test microphone access
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          console.log('Microphone test successful');
          stream.getTracks().forEach(track => track.stop()); // Stop test stream
        } catch (error) {
          console.error('Microphone test failed:', error);
          this.showNotification('Unable to access microphone. Please check your microphone settings.', 'error');
        }
      } catch (error) {
        console.error('Permission check failed:', error);
      }
    },
    async loadConversations() {
      this.loadingHistory = true;
      try {
        // Use helper method for authenticated request
        const response = await this.authenticatedFetch('/api/v1/voice_assistant/conversations');
        
        if (response.ok) {
          this.conversations = await response.json();
          if (this.conversations.length > 0) {
            await this.loadConversation(this.conversations[0].date);
          }
        } else {
          throw new Error(`Server error: ${response.status}`);
        }
      } catch (error) {
        console.error('Error loading conversations:', error);
        this.showNotification('Failed to load conversation history', 'error');
      } finally {
        this.loadingHistory = false;
      }
    },
    
    async loadConversation(date) {
      try {
        // Use helper method for authenticated request
        const response = await this.authenticatedFetch(`/api/v1/voice_assistant/conversation/${date}`);
        
        if (response.ok) {
          const chats = await response.json();
          this.messages = chats.map(chat => [
            { role: 'user', content: chat.user_message, timestamp: chat.created_at },
            ...(chat.ai_response ? [{ role: 'assistant', content: chat.ai_response, timestamp: chat.created_at }] : [])
          ]).flat();
          
          this.selectedConversation = date;
          this.$nextTick(() => this.scrollToBottom());
        } else {
          throw new Error(`Server error: ${response.status}`);
        }
      } catch (error) {
        console.error('Error loading conversation:', error);
      }
    },
    
    async sendTextMessage() {
      if (!this.currentMessage.trim() || this.sendingMessage) return;
      
      // Initialize speech synthesis on first user interaction
      this.initializeSpeechSynthesis();
      
      const userMessage = this.currentMessage.trim();
      this.currentMessage = '';
      
      // Add user message to chat
      this.messages.push({
        role: 'user',
        content: userMessage,
        timestamp: new Date().toISOString()
      });
      
      this.scrollToBottom();
      this.sendingMessage = true;
      this.isTyping = true;
      
      try {
        // Send text directly to backend using helper method
        const formData = new FormData();
        formData.append('text', userMessage);
        formData.append('lang', this.selectedLanguage);
        
        const response = await this.authenticatedFetch('/api/v1/voice_assistant/', {
          method: 'POST',
          body: formData
        });
        
        if (!response.ok) {
          throw new Error(`Server error: ${response.status}`);
        }
        
        const data = await response.json();
        
        if (data.transcript && data.chat_id) {
          this.isProcessing = true;
          this.currentChatId = data.chat_id;
          this.pollingCancelled = false;
          this.pollResponse(data.chat_id);
        } else {
          throw new Error(data.error || 'Failed to send message');
        }
      } catch (error) {
        console.error('Error sending message:', error);
        this.showNotification('Failed to send message', 'error');
        this.isTyping = false;
        this.sendingMessage = false;
        this.isProcessing = false;
      }
    },

    stopProcessing() {
      this.pollingCancelled = true;
      this.isProcessing = false;
      this.isTyping = false;
      this.sendingMessage = false;
      this.currentChatId = null;
      this.showNotification('Processing stopped. You can now send a new message.', 'info');
    },
    
    async startVoiceRecording() {
      if (this.isRecording) {
        this.stopVoiceRecording();
        return;
      }
      
      // Initialize speech synthesis on first user interaction
      this.initializeSpeechSynthesis();
      
      try {
        // Enhanced audio constraints for better recording quality
        const constraints = {
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            sampleRate: 44100,
            channelCount: 1
          }
        };
        
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        
        // Check for supported MIME types
        let mimeType = 'audio/webm';
        if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
          mimeType = 'audio/webm;codecs=opus';
        } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
          mimeType = 'audio/mp4';
        } else if (MediaRecorder.isTypeSupported('audio/wav')) {
          mimeType = 'audio/wav';
        }
        
        this.mediaRecorder = new MediaRecorder(stream, { mimeType });
        this.audioChunks = [];
        
        this.mediaRecorder.ondataavailable = (event) => {
          if (event.data.size > 0) {
            this.audioChunks.push(event.data);
          }
        };
        
        this.mediaRecorder.onstop = () => {
          this.sendVoiceMessage();
        };
        
        this.mediaRecorder.onerror = (event) => {
          console.error('MediaRecorder error:', event.error);
          this.showNotification('Recording error occurred', 'error');
          this.isRecording = false;
        };
        
        // Start recording with 100ms timeslice for better data capture
        this.mediaRecorder.start(100);
        this.isRecording = true;
        
        console.log('Recording started with MIME type:', mimeType);
      } catch (error) {
        console.error('Error accessing microphone:', error);
        this.showNotification('Unable to access microphone. Please check permissions and try again.', 'error');
      }
    },
    
    stopVoiceRecording() {
      if (this.mediaRecorder && this.isRecording) {
        this.mediaRecorder.stop();
        this.isRecording = false;
        
        // Stop all tracks to release microphone
        if (this.mediaRecorder.stream) {
          this.mediaRecorder.stream.getTracks().forEach(track => {
            track.stop();
            console.log('Audio track stopped:', track.kind);
          });
        }
        
        console.log('Recording stopped, chunks collected:', this.audioChunks.length);
      }
    },
    
    async sendVoiceMessage() {
      if (this.audioChunks.length === 0) {
        console.error('No audio data captured');
        this.showNotification('No audio recorded. Please try again.', 'error');
        this.isTyping = false;
        this.sendingMessage = false;
        return;
      }
      
      // Create audio blob with proper type
      const audioBlob = new Blob(this.audioChunks, { type: 'audio/wav' });
      
      // Debug: Check if audio blob has content
      console.log('Audio blob size:', audioBlob.size, 'bytes');
      if (audioBlob.size === 0) {
        console.error('Audio blob is empty');
        this.showNotification('Recording failed - no audio data captured', 'error');
        this.isTyping = false;
        this.sendingMessage = false;
        return;
      }
      
      // Optional: Create a local URL to test the audio
      const audioUrl = URL.createObjectURL(audioBlob);
      console.log('Audio recorded, size:', audioBlob.size, 'URL:', audioUrl);
      
      const formData = new FormData();
      formData.append('audio', audioBlob, 'recording.wav');
      formData.append('lang', this.selectedLanguage);
      
      this.sendingMessage = true;
      this.isTyping = true;
      
      try {
        // Use helper method for authenticated request
        const response = await this.authenticatedFetch('/api/v1/voice_assistant/', {
          method: 'POST',
          body: formData
        });
        
        const data = await response.json();
        
        if (data.transcript && data.chat_id) {
          // Add user message from transcript
          this.messages.push({
            role: 'user',
            content: data.transcript,
            timestamp: new Date().toISOString(),
            isVoice: true
          });
          
          this.scrollToBottom();
          this.isProcessing = true;
          this.currentChatId = data.chat_id;
          this.pollingCancelled = false;
          this.pollResponse(data.chat_id);
        } else {
          console.error('Backend response:', data);
          throw new Error(data.error || 'Failed to process audio');
        }
      } catch (error) {
        console.error('Error sending voice message:', error);
        this.showNotification('Failed to process voice message. Please try again.', 'error');
        this.isTyping = false;
        this.sendingMessage = false;
        this.isProcessing = false;
      } finally {
        // Clean up the audio URL
        URL.revokeObjectURL(audioUrl);
      }
    },
    
    async pollResponse(chatId) {
      const maxAttempts = 30; // 60 seconds max
      let attempts = 0;
      
      const poll = async () => {
        // Check if polling was cancelled
        if (this.pollingCancelled) {
          console.log('Polling cancelled by user');
          return;
        }
        
        try {
          // Use helper method for authenticated request
          const response = await this.authenticatedFetch(`/api/v1/voice_assistant/response/${chatId}`);
          
          if (!response.ok) {
            throw new Error(`Server error: ${response.status}`);
          }
          
          const data = await response.json();
          
          if (data.ai_response) {
            // Add AI response
            this.messages.push({
              role: 'assistant',
              content: data.ai_response,
              timestamp: new Date().toISOString()
            });
            
            this.isTyping = false;
            this.sendingMessage = false;
            this.isProcessing = false;
            this.currentChatId = null;
            this.scrollToBottom();
            
            // Speak the response only if voice response is enabled
            if (this.enableVoiceResponse) {
              // Use $nextTick to ensure DOM is updated before speaking
              this.$nextTick(() => {
                this.speakResponse(data.ai_response);
              });
            }
            
            // Refresh conversations list
            this.loadConversations();
            
          } else if (data.status === 'processing' && attempts < maxAttempts && !this.pollingCancelled) {
            attempts++;
            setTimeout(poll, 2000);
          } else {
            if (this.pollingCancelled) {
              console.log('Polling stopped by user');
            } else {
              throw new Error('Response timeout or error');
            }
          }
        } catch (error) {
          console.error('Error polling response:', error);
          this.isTyping = false;
          this.sendingMessage = false;
          this.isProcessing = false;
          this.showNotification('Failed to get AI response', 'error');
        }
      };
      
      poll();
    },
    
    speakResponse(text) {
      if ('speechSynthesis' in window && text && text.trim()) {
        // Cancel any ongoing speech to ensure immediate response
        window.speechSynthesis.cancel();
        
        // Ensure voices are loaded
        const ensureVoicesLoaded = () => {
          const voices = window.speechSynthesis.getVoices();
          if (voices.length === 0) {
            // Voices not loaded yet, wait for them
            window.speechSynthesis.addEventListener('voiceschanged', () => {
              this.performSpeech(text);
            }, { once: true });
          } else {
            this.performSpeech(text);
          }
        };
        
        // Short delay to ensure cancellation is processed
        setTimeout(ensureVoicesLoaded, 50);
      }
    },
    
    performSpeech(text) {
      const utterance = new SpeechSynthesisUtterance(text);
      // The assistant replies in the language the user spoke, so read Hindi
      // text with a Hindi voice even when English is selected.
      const lang = (this.selectedLanguage === 'en' && /[\u0900-\u097F]/.test(text)) ? 'hi' : this.selectedLanguage;
      utterance.lang = lang === 'en' ? 'en-US' : (lang === 'hi' ? 'hi-IN' : lang);
      utterance.rate = 0.9;
      utterance.pitch = 1;
      utterance.volume = 1;
      
      // Try to select the best voice for the language
      const voices = window.speechSynthesis.getVoices();
      const preferredVoice = voices.find(voice => 
        voice.lang.startsWith(lang) && voice.localService
      ) || voices.find(voice => voice.lang.startsWith(lang));
      
      if (preferredVoice) {
        utterance.voice = preferredVoice;
      }
      
      // Handle speech events for better debugging
      utterance.onstart = () => {
        console.log('Speech started');
        this.isSpeaking = true;
      };
      
      utterance.onend = () => {
        console.log('Speech ended');
        this.isSpeaking = false;
      };
      
      utterance.onerror = (event) => {
        console.error('Speech error:', event.error);
        this.isSpeaking = false;
        // If speech fails, try again after a short delay
        if (event.error === 'not-allowed' || event.error === 'interrupted') {
          setTimeout(() => {
            console.log('Retrying speech synthesis...');
            window.speechSynthesis.speak(utterance);
          }, 100);
        }
      };
      
      // Ensure the speech synthesis is ready
      if (window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
      }
      
      // Start speaking immediately
      window.speechSynthesis.speak(utterance);
      
      // Fallback: If speech doesn't start within 300ms, try to resume
      setTimeout(() => {
        if (window.speechSynthesis.paused) {
          console.log('Speech was paused, resuming...');
          window.speechSynthesis.resume();
        }
      }, 300);
    },
    
    startNewConversation() {
      this.messages = [];
      this.selectedConversation = null;
    },
    
    formatTime(timestamp) {
      return new Date(timestamp).toLocaleTimeString([], { 
        hour: '2-digit', 
        minute: '2-digit' 
      });
    },
    
    scrollToBottom() {
      this.$nextTick(() => {
        const container = this.$refs.messagesContainer;
        if (container && this.autoScroll) {
          container.scrollTop = container.scrollHeight;
        }
      });
    },
    
    setupAutoScroll() {
      this.$nextTick(() => {
        const container = this.$refs.messagesContainer;
        if (container) {
          container.addEventListener('scroll', () => {
            const { scrollTop, scrollHeight, clientHeight } = container;
            this.autoScroll = scrollTop + clientHeight >= scrollHeight - 10;
          });
        }
      });
    },
    
    showNotification(message, type = 'info') {
      clearTimeout(this.toastTimer);
      this.toast = { message, type };
      this.toastTimer = setTimeout(() => { this.toast = null; }, 6000);
    },

    sendSuggestion(text) {
      this.currentMessage = text;
      this.sendTextMessage();
    },

    openConversation(date) {
      this.loadConversation(date);
      this.showHistory = false;
    },

    newChat() {
      this.startNewConversation();
      this.showHistory = false;
    },

    replay(text) {
      this.initializeSpeechSynthesis();
      this.performSpeech(text);
    },

    goBack() {
      const role = sessionStorage.getItem('role');
      window.location.href = role ? '/' + role + '/dashboard' : '/';
    },
    
    handleKeyPress(event) {
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        this.sendTextMessage();
      }
    },
    
    loadUserPreferences() {
      // Load voice response preference from localStorage
      const savedVoiceResponse = localStorage.getItem('voice_assistant_enable_voice_response');
      if (savedVoiceResponse !== null) {
        this.enableVoiceResponse = JSON.parse(savedVoiceResponse);
      }
    },
    
    saveUserPreferences() {
      // Save voice response preference to localStorage
      localStorage.setItem('voice_assistant_enable_voice_response', JSON.stringify(this.enableVoiceResponse));
    },
    
    initializeSpeechSynthesis() {
      if ('speechSynthesis' in window && !this.speechInitialized) {
        // Create a silent utterance to initialize speech synthesis
        const utterance = new SpeechSynthesisUtterance('');
        utterance.volume = 0;
        window.speechSynthesis.speak(utterance);
        this.speechInitialized = true;
        console.log('Speech synthesis initialized');
      }
    },
    
    setupVisibilityHandler() {
      // Handle page visibility changes to resume speech if needed
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && window.speechSynthesis.paused) {
          console.log('Page became visible, resuming speech');
          window.speechSynthesis.resume();
        }
      });
      
      // Handle window focus to resume speech
      window.addEventListener('focus', () => {
        if (window.speechSynthesis.paused) {
          console.log('Window focused, resuming speech');
          window.speechSynthesis.resume();
        }
      });
    },
    
    stopSpeech() {
      if (window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
        this.isSpeaking = false;
        console.log('Speech stopped by user');
      }
    }
  },
  
  computed: {
    status() {
      if (this.isRecording) return { text: 'Listening...', cls: 'rec' };
      if (this.isProcessing || this.isTyping || this.sendingMessage) return { text: 'Thinking...', cls: 'busy' };
      if (this.isSpeaking) return { text: 'Speaking...', cls: 'busy' };
      return { text: 'Ready to help', cls: '' };
    },
    languageName() {
      const lang = this.languages.find(l => l.code === this.selectedLanguage);
      return lang ? lang.name : 'English';
    },
    toastClass() {
      return { error: 'alert-danger', warning: 'alert-warning', success: 'alert-success' }[this.toast && this.toast.type] || 'alert-info';
    }
  },

  watch: {
    enableVoiceResponse(newValue) {
      this.saveUserPreferences();
      
      // Show a brief notification about the change
      const message = newValue 
        ? 'Voice responses enabled - AI will speak responses' 
        : 'Voice responses disabled - Text only mode';
      
      // You can replace this with a more elegant notification system
      setTimeout(() => {
        console.log(message);
      }, 100);
    }
  },
  
  template: `
    <div class="va">
      <!-- Header -->
      <header class="va-header">
        <button class="s-icon-btn" @click="goBack" aria-label="Back to dashboard" title="Back"><i class="fas fa-arrow-left"></i></button>
        <div class="va-title">
          <img src="/static/logo.png" alt="">
          <div style="min-width: 0;">
            <strong>Saathi Assistant</strong>
            <div class="va-status" aria-live="polite"><span class="va-dot" :class="status.cls"></span>{{ status.text }}</div>
          </div>
        </div>
        <button v-if="isSpeaking" class="s-icon-btn" @click="stopSpeech" aria-label="Stop speaking" title="Stop speaking"><i class="fas fa-volume-xmark"></i></button>
        <button class="s-icon-btn" @click="showHistory = true" aria-label="Past conversations" title="Past conversations"><i class="fas fa-clock-rotate-left"></i></button>
        <button class="s-icon-btn" @click="showSettings = true" aria-label="Language and voice settings" title="Settings"><i class="fas fa-sliders"></i></button>
      </header>

      <!-- Toast -->
      <div v-if="toast" class="va-toast alert" :class="toastClass" role="alert">
        <i class="fas fa-circle-info mt-1"></i><div class="flex-grow-1">{{ toast.message }}</div>
        <button class="btn btn-link btn-sm p-0" @click="toast = null" aria-label="Close"><i class="fas fa-xmark"></i></button>
      </div>

      <!-- Conversation -->
      <main class="va-scroll" ref="messagesContainer">
        <div class="va-thread">
          <section v-if="messages.length === 0" class="va-welcome">
            <div class="va-welcome-icon"><i class="fas fa-microphone"></i></div>
            <h1>How can I help you?</h1>
            <p>Tap the microphone and speak, or type below. I understand Hindi and English.</p>
            <div class="va-suggest">
              <button v-for="sug in suggestions" :key="sug.text" @click="sendSuggestion(sug.text)" :disabled="sendingMessage">
                <span class="s-tile-icon" :class="sug.tone"><i class="fas" :class="sug.icon"></i></span>
                <span>{{ sug.text }}</span>
              </button>
            </div>
          </section>

          <div v-for="(message, index) in messages" :key="index" class="va-row" :class="message.role">
            <div v-if="message.role !== 'user'" class="va-avatar" aria-hidden="true"><i class="fas fa-robot"></i></div>
            <div class="va-bubble">
              <span class="va-text">{{ message.content }}</span>
              <div class="va-meta">
                <span><i v-if="message.isVoice" class="fas fa-microphone mr-1"></i>{{ formatTime(message.timestamp) }}</span>
                <button v-if="message.role !== 'user'" class="va-replay" @click="replay(message.content)" aria-label="Read this aloud">
                  <i class="fas fa-volume-high"></i>Listen
                </button>
              </div>
            </div>
          </div>

          <div v-if="isTyping || isProcessing" class="va-row assistant">
            <div class="va-avatar" aria-hidden="true"><i class="fas fa-robot"></i></div>
            <div class="va-bubble" aria-label="Saathi is thinking">
              <span class="va-typing"><span></span><span></span><span></span></span>
              <div class="va-meta"><button class="va-replay" @click="stopProcessing">Cancel</button></div>
            </div>
          </div>
        </div>
      </main>

      <!-- Composer -->
      <footer class="va-composer">
        <div class="va-composer-inner">
          <div class="va-mic-wrap">
            <button class="va-mic" :class="{ rec: isRecording }" @click="startVoiceRecording" :disabled="sendingMessage && !isRecording"
                    :aria-label="isRecording ? 'Stop recording and send' : 'Tap to speak'">
              <i class="fas" :class="isRecording ? 'fa-stop' : 'fa-microphone'"></i>
            </button>
            <div class="va-mic-label">{{ isRecording ? 'Listening... tap to send' : 'Tap to speak' }}</div>
          </div>
          <form class="va-input" @submit.prevent="sendTextMessage">
            <label for="va-text" class="sr-only">Type a message</label>
            <textarea id="va-text" v-model="currentMessage" @keypress="handleKeyPress" class="form-control"
                      placeholder="Or type here..." rows="1" :disabled="isRecording"></textarea>
            <button class="btn btn-primary va-send" type="submit" :disabled="!currentMessage.trim() || sendingMessage || isRecording" aria-label="Send">
              <i class="fas" :class="sendingMessage ? 'fa-spinner fa-spin' : 'fa-paper-plane'"></i>
            </button>
          </form>
        </div>
      </footer>

      <!-- History panel -->
      <template v-if="showHistory">
        <div class="va-backdrop" @click="showHistory = false"></div>
        <aside class="va-panel" aria-label="Past conversations">
          <div class="va-panel-head">
            <strong>Conversations</strong>
            <button class="s-icon-btn" @click="showHistory = false" aria-label="Close"><i class="fas fa-xmark"></i></button>
          </div>
          <div class="va-panel-body">
            <button class="btn btn-primary btn-block mb-3" @click="newChat"><i class="fas fa-plus"></i>New conversation</button>
            <div v-if="loadingHistory" class="text-muted p-2">Loading...</div>
            <div v-else-if="!conversations.length" class="text-muted p-2">No conversations yet.</div>
            <button v-for="conv in conversations" :key="conv.date" class="va-conv" :class="{ active: selectedConversation === conv.date }"
                    @click="openConversation(conv.date)">
              <strong>{{ conv.display_date }}</strong>
              <small>{{ conv.count }} message{{ conv.count === 1 ? '' : 's' }}</small>
            </button>
          </div>
        </aside>
      </template>

      <!-- Settings panel -->
      <template v-if="showSettings">
        <div class="va-backdrop" @click="showSettings = false"></div>
        <aside class="va-panel right" aria-label="Language and voice settings">
          <div class="va-panel-head">
            <strong>Settings</strong>
            <button class="s-icon-btn" @click="showSettings = false" aria-label="Close"><i class="fas fa-xmark"></i></button>
          </div>
          <div class="va-panel-body">
            <label for="va-lang">Language you speak</label>
            <select id="va-lang" v-model="selectedLanguage" class="form-control mb-4">
              <option v-for="lang in languages" :value="lang.code" :key="lang.code">{{ lang.name }}</option>
            </select>
            <label class="d-block">Replies</label>
            <button v-for="option in voiceResponseOptions" :key="String(option.value)" class="va-option"
                    :class="{ on: enableVoiceResponse === option.value }" @click="enableVoiceResponse = option.value">
              <i :class="option.icon"></i>{{ option.value ? 'Read replies aloud' : 'Text only' }}
            </button>
          </div>
        </aside>
      </template>
    </div>
  `
};

// Register the component
if (typeof window !== 'undefined' && window.Vue) {
  window.VoiceAssistantPage = VoiceAssistantPage;
}
