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
      isSpeaking: false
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
      // Simple notification - you can enhance this
      alert(message);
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
    <div class="voice-assistant-container">
      <!-- Sidebar -->
      <div class="sidebar" :class="{ 'sidebar-hidden': !showSidebar }">
        <div class="sidebar-header">
          <h3><i class="fas fa-robot me-2"></i>AI Assistant</h3>
          <button class="btn btn-primary btn-sm" @click="startNewConversation">
            <i class="fas fa-plus me-1"></i>New Chat
          </button>
        </div>
        
        <div class="conversation-list">
          <div v-if="loadingHistory" class="text-center p-3">
            <div class="spinner-border spinner-border-sm"></div>
            <p class="mt-2 small">Loading...</p>
          </div>
          
          <div v-else>
            <div 
              v-for="conv in conversations" 
              :key="conv.date"
              class="conversation-item"
              :class="{ 'active': selectedConversation === conv.date }"
              @click="loadConversation(conv.date)"
            >
              <div class="conversation-date">{{ conv.display_date }}</div>
              <div class="conversation-count">{{ conv.count }} messages</div>
            </div>
          </div>
        </div>
        
        <!-- Language Selection and Voice Settings -->
        <div class="sidebar-footer">
          <div class="mb-3">
            <label class="form-label small">Language</label>
            <select v-model="selectedLanguage" class="form-select form-select-sm">
              <option v-for="lang in languages" :value="lang.code" :key="lang.code">
                {{ lang.name }}
              </option>
            </select>
          </div>
          
          <div class="mb-3">
            <label class="form-label small">Response Type</label>
            <div class="voice-response-options">
              <div 
                v-for="option in voiceResponseOptions" 
                :key="option.value"
                class="response-option"
                :class="{ 'active': enableVoiceResponse === option.value }"
                @click="enableVoiceResponse = option.value"
              >
                <i :class="option.icon"></i>
                <span class="option-label">{{ option.label }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      <!-- Main Chat Area -->
      <div class="chat-area">
        <!-- Header -->
        <div class="chat-header">
          <button class="btn btn-ghost" @click="showSidebar = !showSidebar">
            <i class="fas fa-bars"></i>
          </button>
          <h4 class="mb-0">
            {{ selectedConversation ? conversations.find(c => c.date === selectedConversation)?.display_date || 'Chat' : 'New Conversation' }}
          </h4>
          <div class="header-actions">
            <div class="response-mode-indicator">
              <i :class="enableVoiceResponse ? 'fas fa-volume-up' : 'fas fa-comment'"></i>
              <span class="mode-text">{{ enableVoiceResponse ? 'Voice + Text' : 'Text Only' }}</span>
            </div>
            
            <!-- Speech control button -->
            <button 
              v-if="enableVoiceResponse && isSpeaking" 
              class="btn btn-sm btn-outline-danger speech-control-btn"
              @click="stopSpeech"
              title="Stop Speech"
            >
              <i class="fas fa-stop"></i>
              <span class="ms-1">Stop Speech</span>
            </button>
            
            <span v-if="isSpeaking && enableVoiceResponse" class="speech-indicator">
              <i class="fas fa-volume-up fa-pulse"></i>
              <span>Speaking...</span>
            </span>
            
            <span v-if="isTyping" class="typing-indicator">
              <i class="fas fa-circle"></i>
              <i class="fas fa-circle"></i>
              <i class="fas fa-circle"></i>
              AI is typing...
            </span>
          </div>
        </div>
        
        <!-- Messages -->
        <div class="messages-container" ref="messagesContainer">
          <div v-if="messages.length === 0" class="empty-state">
            <div class="text-center">
              <i class="fas fa-comments fa-3x text-muted mb-3"></i>
              <h5>Start a conversation</h5>
              <p class="text-muted">Ask me anything or use voice commands</p>
            </div>
          </div>
          
          <div v-else>
            <div 
              v-for="(message, index) in messages" 
              :key="index"
              class="message"
              :class="message.role"
            >
              <div class="message-content">
                <div class="message-text">
                  {{ message.content }}
                  <i v-if="message.isVoice" class="fas fa-microphone ms-2 voice-icon"></i>
                </div>
                <div class="message-time">
                  {{ formatTime(message.timestamp) }}
                </div>
              </div>
            </div>
          </div>
        </div>
        
        <!-- Input Area -->
        <div class="input-area">
          <div class="input-container">
            <div class="voice-button-container">
              <button 
                class="btn voice-btn"
                :class="{ 'recording': isRecording }"
                @click="startVoiceRecording"
                :disabled="sendingMessage"
              >
                <i class="fas" :class="isRecording ? 'fa-stop' : 'fa-microphone'"></i>
              </button>
            </div>
            
            <div class="text-input-container">
              <textarea
                v-model="currentMessage"
                @keypress="handleKeyPress"
                placeholder="Type your message or use voice..."
                class="form-control"
                rows="1"
                :disabled="sendingMessage || isRecording"
              ></textarea>
            </div>
            
            <div class="send-button-container">
              <button 
                v-if="isProcessing"
                class="btn btn-danger stop-btn"
                @click="stopProcessing"
                title="Stop processing and send new message"
              >
                <i class="fas fa-stop"></i>
                <span class="ms-1">Stop</span>
              </button>
              <button 
                v-else
                class="btn btn-primary send-btn"
                @click="sendTextMessage"
                :disabled="!currentMessage.trim() || sendingMessage || isRecording"
              >
                <i v-if="sendingMessage" class="fas fa-spinner fa-spin"></i>
                <i v-else class="fas fa-paper-plane"></i>
              </button>
            </div>
          </div>
          
          <div v-if="isRecording" class="recording-indicator">
            <div class="recording-animation">
              <div class="pulse"></div>
            </div>
            <span>Recording... Click stop when finished</span>
          </div>
          
          <div v-if="isProcessing && !isRecording" class="processing-indicator">
            <div class="processing-animation">
              <i class="fas fa-brain fa-pulse"></i>
            </div>
            <span>AI is thinking... <button class="btn-link" @click="stopProcessing">Stop and try again</button></span>
          </div>
        </div>
      </div>
    </div>
  `
};

// Register the component
if (typeof window !== 'undefined' && window.Vue) {
  window.VoiceAssistantPage = VoiceAssistantPage;
}
