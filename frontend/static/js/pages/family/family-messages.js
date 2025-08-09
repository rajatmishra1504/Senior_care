Vue.component("family-messages", {
  data() {
    console.log("🚀 FAMILY CHAT INTERFACE LOADED v1.0 - Real-time Messaging!");
    return {
      seniors: [], // List of family seniors
      conversations: [],
      selectedSenior: null,
      selectedConversation: null,
      messages: [],
      newMessage: "",
      loading: false,
      userProfile: null,
      socket: null,
      isConnected: false,
      connectedUsers: [], // List of connected seniors and caregivers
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
    console.log("Family Messages page mounted - Real-time chat interface");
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

    async fetchFamilySeniors() {
      console.log("🔍 Fetching family seniors...");
      try {
        const response = await fetch("/api/v1/user/family-dashboard", {
          headers: {
            Authorization: `Bearer ${sessionStorage.getItem("token")}`,
          },
        });
        console.log("📡 Family dashboard response status:", response.status);
        if (response.ok) {
          const data = await response.json();
          console.log("👥 Family seniors:", data.family_seniors);
          this.seniors = data.family_seniors || [];
          
          // Auto-fetch conversations
          // Conversations will be fetched separately via fetchConversations()
        } else {
          console.error("❌ Failed to fetch family seniors:", response.status);
        }
      } catch (error) {
        console.error("🚨 Error fetching family seniors:", error);
      }
    },

    async fetchConversations() {
      console.log("🔍 Fetching conversations for family member...");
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

    async fetchConversationsForSeniors() {
      console.log("🔍 Fetching conversations for family seniors...");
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
          
          // Filter conversations to only include family seniors
          const seniorIds = this.seniors.map(s => s.id);
          this.conversations = data.filter(conv => 
            seniorIds.includes(conv.other_user_id)
          );
          
          // Enrich conversations with senior details
          this.conversations.forEach(conv => {
            const senior = this.seniors.find(s => s.id === conv.other_user_id);
            if (senior) {
              conv.senior_name = `${senior.first_name} ${senior.last_name}`;
              conv.senior_username = senior.username;
            }
          });
          
          console.log("💬 Filtered conversations for family seniors:", this.conversations);
        } else {
          console.error("❌ Failed to fetch conversations:", response.status);
        }
      } catch (error) {
        console.error("🚨 Error fetching conversations:", error);
      }
    },

    async fetchConnectedUsers() {
      console.log("👥 Fetching connected seniors and caregivers...");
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
            first_name: connection.related_user.first_name,
            last_name: connection.related_user.last_name,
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
      
      // For family members, they can chat with both seniors and caregivers
      // We'll treat both the same way using the selectSenior method
      
      // Check if this user is already in conversations
      const existingConversation = this.conversations.find(
        conv => conv.other_user_id === user.id
      );
      
      if (existingConversation) {
        // If conversation exists, select the user like a senior
        this.selectSenior(user);
        this.showingConnectedUsers = false;
      } else {
        // For new conversations, also use selectSenior approach
        // This will handle both seniors and caregivers consistently
        this.selectSenior(user);
        this.showingConnectedUsers = false;
      }
    },

    toggleConnectedUsersView() {
      this.showingConnectedUsers = !this.showingConnectedUsers;
      if (this.showingConnectedUsers && this.connectedUsers.length === 0) {
        this.fetchConnectedUsers();
      }
    },

    async selectConversation(conversation) {
      console.log("💬 Selected conversation:", conversation);
      
      // Leave previous chat room
      if (this.selectedConversation) {
        this.leaveChatRoom(this.selectedConversation.other_user_id);
      }
      
      this.selectedConversation = conversation;
      await this.fetchMessages(conversation.other_user_id);
      
      // Join new chat room
      this.joinChatRoom(conversation.other_user_id);
      
      // Focus message input
      this.focusMessageInput();
    },

    async selectSenior(senior) {
      console.log("👤 Selected senior:", senior);
      
      // Leave previous chat room
      if (this.selectedSenior) {
        this.leaveChatRoom(this.selectedSenior.id);
      }
      
      this.selectedSenior = senior;
      
      // Find existing conversation or create new one
      let conversation = this.conversations.find(conv => conv.other_user_id === senior.id);
      if (!conversation) {
        // Create a new conversation object for display
        conversation = {
          other_user_id: senior.id,
          other_username: senior.username,
          senior_name: `${senior.first_name} ${senior.last_name}`,
          last_message: { content: "Start a new conversation...", timestamp: new Date().toISOString() }
        };
        
        // Add the new conversation to the conversations list so it appears in the chat list
        this.conversations.unshift(conversation);
        console.log("➕ Added new conversation to list:", conversation);
      }
      
      this.selectedConversation = conversation;
      await this.fetchMessages(senior.id);
      
      // Join new chat room
      this.joinChatRoom(senior.id);
      
      // Ensure scroll to bottom after messages are loaded and DOM is updated
      this.scrollToBottom();
    },

    async fetchMessages(seniorId) {
      this.loading = true;
      try {
        const response = await fetch(`/api/v1/messages/chat/${seniorId}`, {
          headers: {
            Authorization: `Bearer ${sessionStorage.getItem("token")}`,
          },
        });
        if (response.ok) {
          this.messages = await response.json();
          console.log("📨 Messages loaded:", this.messages);
          
          // Mark messages as read
          this.markMessagesAsRead();
          
          // Auto-scroll to bottom with improved timing
          this.$nextTick(() => {
            setTimeout(() => {
              this.scrollToBottom();
            }, 100); // Small delay to ensure DOM is fully rendered
          });
        } else {
          console.error("Failed to fetch messages");
        }
      } catch (error) {
        console.error("Error fetching messages:", error);
      } finally {
        this.loading = false;
      }
    },

    async markMessagesAsRead() {
      if (!this.selectedConversation) return;
      
      const unreadMessages = this.messages.filter(msg => 
        msg.receiver_id === this.userProfile?.id && !msg.is_read
      );
      
      for (const message of unreadMessages) {
        try {
          await fetch(`/api/v1/messages/chat/read/${message.id}`, {
            method: "POST",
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

      // Fallback to HTTP API with optimistic update
      const messageContent = this.newMessage.trim();
      
      // Optimistic update - add message to UI immediately
      const optimisticMessage = {
        id: `temp_${Date.now()}`,
        sender_id: this.userProfile.id,
        receiver_id: this.selectedSenior.id,
        content: messageContent,
        timestamp: new Date().toISOString(),
        sender_name: this.userProfile.username,
        is_read: false,
        pending: true
      };
      
      this.messages.push(optimisticMessage);
      this.newMessage = "";
      this.scrollToBottom();

      try {
        const response = await fetch("/api/v1/messages/chat/send", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${sessionStorage.getItem("token")}`,
          },
          body: JSON.stringify({
            receiver_id: this.selectedConversation.other_user_id,
            content: messageContent,
          }),
        });

        if (response.ok) {
          // Remove optimistic message and refresh to get real message
          const optimisticIndex = this.messages.findIndex(m => m.pending && m.content === messageContent);
          if (optimisticIndex !== -1) {
            this.messages.splice(optimisticIndex, 1);
          }
          
          await this.fetchMessages(this.selectedConversation.other_user_id);
          await this.fetchConversations();
          
          // Update conversation list with the new message
          if (this.messages.length > 0) {
            const lastMessage = this.messages[this.messages.length - 1];
            this.updateConversationWithNewMessage(lastMessage);
          }
        } else {
          // Remove failed optimistic message
          const optimisticIndex = this.messages.findIndex(m => m.pending && m.content === messageContent);
          if (optimisticIndex !== -1) {
            this.messages.splice(optimisticIndex, 1);
          }
          alert("Error sending message.");
        }
      } catch (error) {
        // Remove failed optimistic message
        const optimisticIndex = this.messages.findIndex(m => m.pending && m.content === messageContent);
        if (optimisticIndex !== -1) {
          this.messages.splice(optimisticIndex, 1);
        }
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

      // Read receipt events
      this.socket.on('message_read', (data) => {
        console.log("📖 Message read receipt:", data);
        this.handleMessageRead(data);
      });

      // Error handling
      this.socket.on('error', (error) => {
        console.error("❌ Socket error:", error);
      });
    },

    handleNewMessage(messageData) {
      console.log("📨 Handling new message:", messageData);
      
      // If currently viewing this conversation
      if (this.selectedConversation && 
          (messageData.sender_id === this.selectedConversation.other_user_id || 
           messageData.receiver_id === this.selectedConversation.other_user_id)) {
        
        // Remove any pending optimistic message for this content
        if (messageData.sender_id === this.userProfile.id) {
          const pendingIndex = this.messages.findIndex(m => 
            m.pending && m.content === messageData.content && m.sender_id === this.userProfile.id
          );
          if (pendingIndex !== -1) {
            this.messages.splice(pendingIndex, 1);
          }
        }
        
        // Check if message already exists (prevent duplicates)
        const existingMessage = this.messages.find(m => m.id === messageData.id);
        if (!existingMessage) {
          this.messages.push(messageData);
          console.log("✅ Message added to chat");
          
          // Auto-scroll to bottom
          this.scrollToBottom();
        }
      }
      
      // Always refresh conversations to update last message
      this.fetchConversations();
    },

    handleMessageRead(data) {
      console.log("📖 Handling message read receipt:", data);
      
      // Find the message in current chat and mark it as read
      const messageIndex = this.messages.findIndex(m => m.id === data.message_id);
      if (messageIndex !== -1) {
        this.messages[messageIndex].is_read = true;
        console.log("✅ Message marked as read in UI");
      }
      
      // Also refresh conversations to update unread counts
      this.fetchConversations();
    },

    joinChatRoom(seniorId) {
      if (this.socket && this.isConnected) {
        console.log(`🏠 Joining chat room with senior ${seniorId}`);
        this.socket.emit('join_chat', { other_user_id: seniorId });
      }
    },

    leaveChatRoom(seniorId) {
      if (this.socket && this.isConnected) {
        console.log(`🚪 Leaving chat room with senior ${seniorId}`);
        this.socket.emit('leave_chat', { other_user_id: seniorId });
      }
    },

    sendMessageViaSocket() {
      if (!this.selectedConversation || !this.newMessage.trim() || !this.socket) return;

      const messageContent = this.newMessage.trim();
      console.log("📤 Sending message via Socket.IO...");
      
      // Optimistic update - add message to UI immediately
      const optimisticMessage = {
        id: `temp_${Date.now()}`, // Temporary ID
        sender_id: this.userProfile.id,
        receiver_id: this.selectedConversation.other_user_id,
        content: messageContent,
        timestamp: new Date().toISOString(),
        sender_name: this.userProfile.username,
        is_read: false,
        pending: true // Mark as pending
      };
      
      this.messages.push(optimisticMessage);
      this.scrollToBottom();

      // Send via Socket.IO
      this.socket.emit('send_message', {
        receiver_id: this.selectedConversation.other_user_id,
        content: messageContent
      });

      this.newMessage = "";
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

    autoResizeTextarea() {
      this.$nextTick(() => {
        const textarea = this.$refs.messageInput;
        if (textarea) {
          textarea.style.height = 'auto';
          textarea.style.height = Math.min(textarea.scrollHeight, 120) + 'px';
        }
      });
    },

    focusMessageInput() {
      this.$nextTick(() => {
        const textarea = this.$refs.messageInput;
        if (textarea) {
          textarea.focus();
        }
      });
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
                    <p>No connected caregivers or seniors</p>
                    <small>Invite caregivers and seniors to start chatting</small>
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

              <!-- Chat Content -->
              <div class="card-body d-flex flex-column" style="height: 600px;">
                <div v-if="!selectedConversation" class="d-flex align-items-center justify-content-center flex-grow-1">
                  <div class="text-center text-muted">
                    <i class="fas fa-comments fa-4x mb-3"></i>
                    <h5>Select a conversation to start messaging</h5>
                  </div>
                </div>

                <div v-else-if="loading" class="d-flex align-items-center justify-content-center flex-grow-1">
                  <div class="text-center">
                    <div class="spinner-border text-success mb-2"></div>
                    <p class="text-muted">Loading messages...</p>
                  </div>
                </div>

                <div v-else class="messages-container flex-grow-1 mb-3" style="overflow-y: auto; padding-right: 10px;">
                  <div v-if="messages.length === 0" class="text-center py-4 text-muted">
                    <i class="fas fa-comment fa-3x mb-3"></i>
                    <p>No messages yet. Start the conversation!</p>
                  </div>
                  
                  <div v-for="message in messages" :key="message.id" class="mb-3">
                    <div class="d-flex" :class="{ 'justify-content-end': isMyMessage(message) }">
                      <div 
                        class="message-bubble p-3 rounded-3 max-width-70 position-relative"
                        :class="{
                          'bg-success text-white': isMyMessage(message) && !message.pending,
                          'bg-secondary text-white opacity-75': isMyMessage(message) && message.pending,
                          'bg-light text-dark border': !isMyMessage(message)
                        }"
                        style="max-width: 70%; word-wrap: break-word; transition: all 0.3s ease;"
                      >
                        <p class="mb-1">{{ message.content }}</p>
                        <div class="d-flex align-items-center justify-content-between">
                          <small 
                            :class="{
                              'text-white-50': isMyMessage(message),
                              'text-muted': !isMyMessage(message)
                            }"
                          >
                            {{ formatMessageTime(message.timestamp) }}
                          </small>
                          <!-- Pending indicator -->
                          <small v-if="message.pending && isMyMessage(message)" class="text-white-50 ms-2">
                            <i class="fas fa-clock fa-spin"></i>
                          </small>
                          <!-- Read indicator (double check) -->
                          <small v-else-if="isMyMessage(message) && message.is_read" class="text-white-50 ms-2">
                            <i class="fas fa-check-double" title="Read"></i>
                          </small>
                          <!-- Delivered indicator (single check) -->
                          <small v-else-if="isMyMessage(message)" class="text-white-50 ms-2">
                            <i class="fas fa-check" title="Delivered"></i>
                          </small>
                        </div>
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
  style: `
    .senior-item:hover {
      background-color: rgba(40, 167, 69, 0.1) !important;
    }
    
    .senior-item.active {
      background-color: rgba(40, 167, 69, 0.15) !important;
      border-left: 4px solid #28a745;
    }
    
    .messages-container {
      scrollbar-width: thin;
      scrollbar-color: #28a745 #f1f3f4;
    }
    
    .messages-container::-webkit-scrollbar {
      width: 6px;
    }
    
    .messages-container::-webkit-scrollbar-track {
      background: #f1f3f4;
      border-radius: 10px;
    }
    
    .messages-container::-webkit-scrollbar-thumb {
      background: #28a745;
      border-radius: 10px;
    }
    
    .messages-container::-webkit-scrollbar-thumb:hover {
      background: #1e7e34;
    }
    
    .message-bubble {
      animation: fadeIn 0.3s ease-in;
    }
    
    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(10px); }
      to { opacity: 1; transform: translateY(0); }
    }
  `
});
