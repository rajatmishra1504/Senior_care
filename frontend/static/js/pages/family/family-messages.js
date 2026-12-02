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
  template: window.SAATHI_CHAT_TEMPLATE
});
