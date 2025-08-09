Vue.component("messages-page", {
  data() {
    console.log("🚀 NEW CHAT INTERFACE LOADED v6.0 - WhatsApp Style with Real-time!");
    return {
      conversations: [],
      selectedConversation: null,
      messages: [],
      newMessage: "",
      loading: false,
      userProfile: null,
      socket: null,
      isConnected: false,
      connectedUsers: [], // List of connected caregivers and family members
      showingConnectedUsers: false, // Toggle between conversations and connected users
    };
  },
  computed: {
    // Filter connected users to exclude those who already have conversations
    availableUsersForNewChat() {
      return this.connectedUsers.filter(user => {
        // Check if this user already has a conversation
        const hasExistingConversation = this.conversations.some(
          conv => conv.other_user_id === user.id
        );
        return !hasExistingConversation;
      });
    }
  },
  mounted() {
    console.log("Messages page mounted - NEW CHAT INTERFACE v6 with Socket.IO");
    this.fetchUserProfile();
    this.fetchConversations();
    this.fetchConnectedUsers();
    this.initializeSocket();
  },
  beforeDestroy() {
    // Clean up socket connection
    if (this.socket) {
      this.socket.disconnect();
    }
  },
  methods: {
    async fetchUserProfile() {
      try {
        const response = await fetch("/api/v1/user/me", {
          headers: {
            Authorization: `Bearer ${sessionStorage.getItem("token")}`,
          },
        });
        if (response.ok) {
          this.userProfile = await response.json();
        }
      } catch (error) {
        console.error("Error fetching user profile:", error);
      }
    },

    async fetchConversations() {
      console.log("🔍 Fetching conversations for senior...");
      try {
        const response = await fetch("/api/v1/messages/conversations", {
          headers: {
            Authorization: `Bearer ${sessionStorage.getItem("token")}`,
          },
        });
        console.log("📡 Conversations API response status:", response.status);
        if (response.ok) {
          const data = await response.json();
          console.log("💬 Conversations received:", data);
          this.conversations = data;
        } else {
          console.error("❌ Failed to fetch conversations:", response.status);
        }
      } catch (error) {
        console.error("🚨 Error fetching conversations:", error);
      }
    },

    async fetchConnectedUsers() {
      console.log("👥 Fetching connected caregivers and family members...");
      try {
        const response = await fetch("/api/v1/relationship/connected", {
          headers: {
            Authorization: `Bearer ${sessionStorage.getItem("token")}`,
          },
        });
        console.log("📡 Connected users API response status:", response.status);
        if (response.ok) {
          const data = await response.json();
          console.log("👨‍👩‍👧‍👦 Connected users received:", data);
          this.connectedUsers = data.map(connection => ({
            id: connection.related_user.id,
            username: connection.related_user.username,
            email: connection.related_user.email,
            profile_pic: connection.related_user.profile_pic,
            role: connection.related_user.role,
            relation_type: connection.relation_type,
            specific_relation: connection.specific_relation
          }));
        } else {
          console.error("❌ Failed to fetch connected users:", response.status);
        }
      } catch (error) {
        console.error("🚨 Error fetching connected users:", error);
      }
    },

    async startConversationWithUser(user) {
      console.log("💬 Starting conversation with user:", user.username);
      // Check if conversation already exists
      const existingConversation = this.conversations.find(
        conv => conv.other_user_id === user.id
      );
      
      if (existingConversation) {
        // If conversation exists, just select it
        this.selectConversation(existingConversation);
        this.showingConnectedUsers = false;
      } else {
        // Create a new conversation object matching the existing structure
        const newConversation = {
          other_user_id: user.id,
          other_username: user.username,
          other_user: {
            id: user.id,
            username: user.username,
            email: user.email,
            profile_pic: user.profile_pic,
            role: user.role
          },
          last_message: null,
          unread_count: 0
        };
        
        // Select this conversation to start chatting
        this.selectConversation(newConversation);
        this.showingConnectedUsers = false;
        
        // Add to conversations list for future reference
        this.conversations.unshift(newConversation);
      }
    },

    toggleConnectedUsersView() {
      this.showingConnectedUsers = !this.showingConnectedUsers;
      if (this.showingConnectedUsers && this.connectedUsers.length === 0) {
        this.fetchConnectedUsers();
      }
    },

    async selectConversation(conversation) {
      // Leave previous chat room
      if (this.selectedConversation) {
        this.leaveChatRoom(this.selectedConversation.other_user_id);
      }
      
      this.selectedConversation = conversation;
      await this.fetchMessages(conversation.other_user_id);
      
      // Join new chat room
      this.joinChatRoom(conversation.other_user_id);
      
      // Ensure scroll to bottom after messages are loaded and DOM is updated
      this.scrollToBottom();
    },

    async fetchMessages(otherUserId) {
      this.loading = true;
      try {
        const response = await fetch(`/api/v1/messages/chat/${otherUserId}`, {
          headers: {
            Authorization: `Bearer ${sessionStorage.getItem("token")}`,
          },
        });
        if (response.ok) {
          this.messages = await response.json();
          // Mark messages as read
          this.markMessagesAsRead();
          
          // Auto-scroll to bottom with improved timing
          this.$nextTick(() => {
            setTimeout(() => {
              this.scrollToBottom();
            }, 100); // Small delay to ensure DOM is fully rendered
          });
        }
      } catch (error) {
        console.error("Error fetching messages:", error);
      } finally {
        this.loading = false;
      }
    },

    async markMessagesAsRead() {
      if (!this.selectedConversation) return;
      
      const unreadMessages = this.messages.filter(
        msg => msg.receiver_id === this.userProfile?.id && !msg.is_read
      );

      for (const message of unreadMessages) {
        try {
          await fetch(`/api/v1/messages/chat/read/${message.id}`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${sessionStorage.getItem("token")}`,
            },
          });
        } catch (error) {
          console.error("Error marking message as read:", error);
        }
      }
    },

    async sendMessage() {
      if (!this.selectedConversation || !this.newMessage.trim()) return;

      // Use Socket.IO for real-time messaging if connected
      if (this.socket && this.isConnected) {
        this.sendMessageViaSocket();
        return;
      }

      // Fallback to HTTP API
      try {
        const response = await fetch("/api/v1/messages/chat/send", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${sessionStorage.getItem("token")}`,
          },
          body: JSON.stringify({
            receiver_id: this.selectedConversation.other_user_id,
            content: this.newMessage.trim(),
          }),
        });

        if (response.ok) {
          this.newMessage = "";
          await this.fetchMessages(this.selectedConversation.other_user_id);
          await this.fetchConversations(); // Refresh conversation list
          
          // Update conversation list with the new message
          if (this.messages.length > 0) {
            const lastMessage = this.messages[this.messages.length - 1];
            this.updateConversationWithNewMessage(lastMessage);
          }
        } else {
          alert("Error sending message.");
        }
      } catch (error) {
        console.error("Error sending message:", error);
        alert("Error sending message.");
      }
    },

    updateConversationWithNewMessage(message) {
      // Find the conversation in the list
      const conversationIndex = this.conversations.findIndex(
        conv => conv.other_user_id === (message.sender_id === this.userProfile?.id ? message.receiver_id : message.sender_id)
      );
      
      if (conversationIndex !== -1) {
        // Update the existing conversation
        const conversation = this.conversations[conversationIndex];
        conversation.last_message = {
          content: message.content,
          timestamp: message.timestamp
        };
        
        // Move conversation to top of list
        this.conversations.splice(conversationIndex, 1);
        this.conversations.unshift(conversation);
        
        console.log("📝 Updated conversation with new message:", conversation);
      }
    },

    formatTime(timestamp) {
      const date = new Date(timestamp);
      const now = new Date();
      const diffTime = Math.abs(now - date);
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      if (diffDays === 1) {
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      } else if (diffDays <= 7) {
        return date.toLocaleDateString([], { weekday: 'short' });
      } else {
        return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
      }
    },

    formatMessageTime(timestamp) {
      const date = new Date(timestamp);
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    },

    isMyMessage(message) {
      return message.sender_id === this.userProfile?.id;
    },

    // Socket.IO Methods
    initializeSocket() {
      console.log("🔌 Initializing Socket.IO connection...");
      const token = sessionStorage.getItem("token");
      
      this.socket = io('http://localhost:5000', {
        auth: {
          token: token
        }
      });

      // Connection events
      this.socket.on('connect', () => {
        console.log("✅ Socket.IO connected!");
        this.isConnected = true;
      });

      this.socket.on('disconnect', () => {
        console.log("❌ Socket.IO disconnected!");
        this.isConnected = false;
      });

      this.socket.on('connected', (data) => {
        console.log("🎉 Socket authentication successful:", data);
      });

      // Message events
      this.socket.on('new_message', (messageData) => {
        console.log("📨 New message received:", messageData);
        this.handleNewMessage(messageData);
      });

      this.socket.on('message_notification', (data) => {
        console.log("🔔 Message notification:", data);
        // Show notification and refresh conversations
        this.fetchConversations();
      });

      // Error handling
      this.socket.on('error', (error) => {
        console.error("❌ Socket error:", error);
      });
    },

    handleNewMessage(messageData) {
      // If currently viewing this conversation, add message to messages array
      if (this.selectedConversation && 
          (messageData.sender_id === this.selectedConversation.other_user_id || 
           messageData.receiver_id === this.selectedConversation.other_user_id)) {
        
        // Check if message already exists (prevent duplicates)
        const existingMessage = this.messages.find(m => m.id === messageData.id);
        if (!existingMessage) {
          this.messages.push(messageData);
          
          // Auto-scroll to bottom
          this.scrollToBottom();
        }
      }
      
      // Always refresh conversations to update last message
      this.fetchConversations();
    },

    joinChatRoom(otherUserId) {
      if (this.socket && this.isConnected) {
        console.log(`🏠 Joining chat room with user ${otherUserId}`);
        this.socket.emit('join_chat', { other_user_id: otherUserId });
      }
    },

    leaveChatRoom(otherUserId) {
      if (this.socket && this.isConnected) {
        console.log(`🚪 Leaving chat room with user ${otherUserId}`);
        this.socket.emit('leave_chat', { other_user_id: otherUserId });
      }
    },

    scrollToBottom() {
      this.$nextTick(() => {
        const chatContainer = this.$el.querySelector('.messages-container');
        if (chatContainer) {
          // Force immediate scroll to bottom
          chatContainer.scrollTop = chatContainer.scrollHeight;
          
          // Also use scrollIntoView for better compatibility
          const lastMessage = chatContainer.querySelector('.message:last-child');
          if (lastMessage) {
            lastMessage.scrollIntoView({ behavior: 'auto', block: 'end' });
          }
          
          console.log("📜 Scrolled to bottom - scrollTop:", chatContainer.scrollTop, "scrollHeight:", chatContainer.scrollHeight);
        }
      });
    },

    sendMessageViaSocket() {
      if (!this.selectedConversation || !this.newMessage.trim() || !this.socket) return;

      console.log("📤 Sending message via Socket.IO...");
      this.socket.emit('send_message', {
        receiver_id: this.selectedConversation.other_user_id,
        content: this.newMessage.trim()
      });

      this.newMessage = "";
    }
  },
  template: `
    <div style="min-height: 100vh; width: 100%; background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%);">
      <div class="container-fluid h-100 pt-4">
        <div class="row h-100">
          <!-- Conversations List -->
          <div class="col-md-4 col-lg-3">
            <div class="card h-100 shadow">
              <div class="card-header bg-primary text-white">
                <div class="d-flex justify-content-between align-items-center">
                  <h5 class="mb-0">
                    <i class="fas fa-comments me-2"></i>Messages
                  </h5>
                  <small v-if="isConnected" class="text-success">
                    <i class="fas fa-circle me-1" style="font-size: 8px;"></i>Real-time
                  </small>
                  <small v-else class="text-warning">
                    <i class="fas fa-circle me-1" style="font-size: 8px;"></i>Connecting...
                  </small>
                </div>
                <!-- Toggle buttons for conversations and connected users -->
                <div class="mt-2">
                  <div class="btn-group w-100" role="group">
                    <button 
                      type="button" 
                      class="btn btn-sm"
                      :class="!showingConnectedUsers ? 'btn-light' : 'btn-outline-light'"
                      @click="showingConnectedUsers = false"
                    >
                      <i class="fas fa-comments me-1"></i>Chats
                    </button>
                    <button 
                      type="button" 
                      class="btn btn-sm"
                      :class="showingConnectedUsers ? 'btn-light' : 'btn-outline-light'"
                      @click="toggleConnectedUsersView"
                    >
                      <i class="fas fa-users me-1"></i>Start New Chat
                    </button>
                  </div>
                </div>
              </div>
              <div class="card-body p-0" style="overflow-y: auto;">
                <!-- Conversations View -->
                <div v-if="!showingConnectedUsers">
                  <div v-if="conversations.length === 0" class="text-center p-4 text-muted">
                    <i class="fas fa-inbox fa-3x mb-3"></i>
                    <p>No conversations yet</p>
                    <button class="btn btn-outline-primary btn-sm" @click="toggleConnectedUsersView">
                      <i class="fas fa-users me-1"></i>Start a new chat
                    </button>
                  </div>
                  <div 
                    v-for="conversation in conversations" 
                    :key="conversation.other_user_id"
                    class="conversation-item border-bottom p-3"
                    :class="{ 'active': selectedConversation && selectedConversation.other_user_id === conversation.other_user_id }"
                    @click="selectConversation(conversation)"
                    style="cursor: pointer; transition: background-color 0.2s;"
                  >
                    <div class="d-flex align-items-center">
                      <div class="avatar me-3">
                        <div class="bg-secondary rounded-circle d-flex align-items-center justify-content-center" style="width: 50px; height: 50px;">
                          <i class="fas fa-user text-white"></i>
                        </div>
                      </div>
                      <div class="flex-grow-1">
                        <h6 class="mb-1">{{ conversation.other_username }}</h6>
                        <p class="mb-0 text-muted small text-truncate" style="max-width: 150px;" v-if="conversation.last_message">
                          {{ conversation.last_message.content }}
                        </p>
                        <p class="mb-0 text-muted small text-truncate" style="max-width: 150px;" v-else>
                          Start a conversation...
                        </p>
                      </div>
                      <div class="text-end">
                        <small class="text-muted" v-if="conversation.last_message">
                          {{ formatTime(conversation.last_message.timestamp) }}
                        </small>
                        <small class="text-muted" v-else>New</small>
                        <div v-if="conversation.unread_count > 0" class="badge bg-danger rounded-pill mt-1">
                          {{ conversation.unread_count }}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Connected Users View -->
                <div v-else>
                  <div v-if="connectedUsers.length === 0" class="text-center p-4 text-muted">
                    <i class="fas fa-user-friends fa-3x mb-3"></i>
                    <p>No connected caregivers or family members</p>
                    <small>Invite caregivers and family members to start chatting</small>
                  </div>
                  <div v-else-if="availableUsersForNewChat.length === 0" class="text-center p-4 text-muted">
                    <i class="fas fa-check-circle fa-3x mb-3 text-success"></i>
                    <p>No new contacts available</p>
                    <small>All connected users already have conversations</small>
                  </div>
                  <div 
                    v-for="user in availableUsersForNewChat" 
                    :key="user.id"
                    class="conversation-item border-bottom p-3"
                    @click="startConversationWithUser(user)"
                    style="cursor: pointer; transition: background-color 0.2s;"
                  >
                    <div class="d-flex align-items-center">
                      <div class="avatar me-3">
                        <div 
                          class="rounded-circle d-flex align-items-center justify-content-center" 
                          style="width: 50px; height: 50px;"
                          :class="user.role === 'caregiver' ? 'bg-success' : 'bg-info'"
                        >
                          <i :class="user.role === 'caregiver' ? 'fas fa-user-md' : 'fas fa-users'" class="text-white"></i>
                        </div>
                      </div>
                      <div class="flex-grow-1">
                        <h6 class="mb-1">{{ user.username }}</h6>
                        <p class="mb-0 text-muted small">
                          <span class="badge bg-light text-dark me-1">{{ user.role }}</span>
                        </p>
                      </div>
                      <div class="text-end">
                        <button class="btn btn-sm btn-outline-primary">
                          <i class="fas fa-comment me-1"></i>Chat
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Chat Area -->
          <div class="col-md-8 col-lg-9">
            <div class="card h-100 shadow">
              <!-- Chat Header -->
              <div v-if="selectedConversation" class="card-header bg-light border-bottom">
                <div class="d-flex align-items-center">
                  <div class="avatar me-3">
                    <div class="bg-secondary rounded-circle d-flex align-items-center justify-content-center" style="width: 40px; height: 40px;">
                      <i class="fas fa-user text-white"></i>
                    </div>
                  </div>
                  <div>
                    <h6 class="mb-0">{{ selectedConversation.other_username }}</h6>
                    <small class="text-muted">
                      <i class="fas fa-circle text-success" style="font-size: 8px;"></i>
                      Active
                    </small>
                  </div>
                </div>
              </div>

              <!-- Messages Area -->
              <div class="card-body d-flex flex-column" style="height: 60vh;">
                <div v-if="!selectedConversation" class="d-flex align-items-center justify-content-center h-100 text-muted">
                  <div class="text-center">
                    <i class="fas fa-comments fa-4x mb-3"></i>
                    <h5>Select a conversation to start messaging</h5>
                  </div>
                </div>

                <div v-else class="messages-container flex-grow-1 mb-3" style="overflow-y: auto; padding-right: 10px;">
                  <div v-if="loading" class="text-center p-4">
                    <div class="spinner-border text-primary" role="status">
                      <span class="visually-hidden">Loading...</span>
                    </div>
                  </div>

                  <div v-for="message in messages" :key="message.id" class="message-bubble mb-3">
                    <div class="d-flex" :class="{ 'justify-content-end': isMyMessage(message) }">
                      <div 
                        class="p-3 rounded-3 max-width-70"
                        :class="isMyMessage(message) ? 'bg-primary text-white' : 'bg-light'"
                        style="max-width: 70%;"
                      >
                        <p class="mb-1">{{ message.content }}</p>
                        <small :class="isMyMessage(message) ? 'text-white-50' : 'text-muted'">
                          {{ formatMessageTime(message.timestamp) }}
                          <i v-if="isMyMessage(message) && message.is_read" class="fas fa-check-double ms-1"></i>
                          <i v-else-if="isMyMessage(message)" class="fas fa-check ms-1"></i>
                        </small>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Message Input -->
                <div v-if="selectedConversation" class="message-input border-top pt-3">
                  <div class="input-group">
                    <input 
                      v-model="newMessage" 
                      type="text" 
                      class="form-control" 
                      placeholder="Type a message..."
                      @keyup.enter="sendMessage"
                    >
                    <button 
                      class="btn btn-primary" 
                      type="button" 
                      @click="sendMessage"
                      :disabled="!newMessage.trim()"
                    >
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
  `,
});

// Add CSS styles for the chat interface
const chatStyles = document.createElement('style');
chatStyles.textContent = `
  .conversation-item:hover {
    background-color: #f8f9fa !important;
  }
  
  .conversation-item.active {
    background-color: #e3f2fd !important;
    border-left: 4px solid #2196F3 !important;
  }
  
  .messages-container {
    scrollbar-width: thin;
    scrollbar-color: #888 #f1f1f1;
  }
  
  .messages-container::-webkit-scrollbar {
    width: 6px;
  }
  
  .messages-container::-webkit-scrollbar-track {
    background: #f1f1f1;
    border-radius: 10px;
  }
  
  .messages-container::-webkit-scrollbar-thumb {
    background: #888;
    border-radius: 10px;
  }
  
  .messages-container::-webkit-scrollbar-thumb:hover {
    background: #555;
  }
  
  .max-width-70 {
    max-width: 70%;
  }
  
  .message-bubble {
    animation: fadeIn 0.3s ease-in;
  }
  
  @keyframes fadeIn {
    from { opacity: 0; transform: translateY(10px); }
    to { opacity: 1; transform: translateY(0); }
  }
`;
document.head.appendChild(chatStyles);