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
      
      this.socket = io(window.location.origin, {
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
  template: window.SAATHI_CHAT_TEMPLATE,
});
