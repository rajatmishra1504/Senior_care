/**
 * Shared chat layout for the senior, family and caregiver messages pages.
 * All three components use the same data and method names:
 *   conversations, selectedConversation, messages, newMessage, loading,
 *   isConnected, connectedUsers, showingConnectedUsers,
 *   availableUsersForNewChat, selectConversation, startConversationWithUser,
 *   toggleConnectedUsersView, sendMessage, isMyMessage, formatTime,
 *   formatMessageTime.
 * Styles: .s-chat* in saathi.css. Keep the .messages-container and .message
 * class names: the components' scroll code looks for them.
 */
window.SAATHI_CHAT_TEMPLATE = `
  <div class="s-chat" :class="{ 's-chat-open': !!selectedConversation }">
    <!-- Conversation list -->
    <aside class="s-chat-list">
      <div class="s-chat-list-head">
        <h1 class="h3 mb-0">{{ showingConnectedUsers ? 'New message' : 'Messages' }}</h1>
        <span class="s-chat-live" :class="{ on: isConnected }" :title="isConnected ? 'Live' : 'Connecting'">
          <span></span>{{ isConnected ? 'Live' : 'Offline' }}
        </span>
      </div>

      <div class="px-3 pb-2">
        <button v-if="!showingConnectedUsers" class="btn btn-primary btn-block" @click="toggleConnectedUsersView">
          <i class="fas fa-pen-to-square"></i>New message
        </button>
        <button v-else class="btn btn-outline-secondary btn-block" @click="showingConnectedUsers = false">
          <i class="fas fa-arrow-left"></i>Back to conversations
        </button>
      </div>

      <div class="s-chat-items">
        <template v-if="!showingConnectedUsers">
          <div v-if="conversations.length === 0" class="s-chat-empty">
            <i class="fas fa-comments"></i>
            <strong>No messages yet</strong>
            <span>Tap "New message" to write to your family or caregiver.</span>
          </div>
          <button v-for="conversation in conversations" :key="conversation.other_user_id" class="s-chat-item"
                  :class="{ active: selectedConversation && selectedConversation.other_user_id === conversation.other_user_id }"
                  @click="selectConversation(conversation)">
            <span class="s-chat-avatar">{{ (conversation.other_username || '?').charAt(0).toUpperCase() }}</span>
            <span class="s-chat-item-main">
              <span class="d-flex justify-content-between" style="gap: 8px;">
                <strong class="text-truncate">{{ conversation.other_username }}</strong>
                <small v-if="conversation.last_message" class="text-muted text-nowrap">{{ formatTime(conversation.last_message.timestamp) }}</small>
              </span>
              <span class="d-flex justify-content-between align-items-center" style="gap: 8px;">
                <span class="s-chat-preview">{{ conversation.last_message ? conversation.last_message.content : 'Say hello' }}</span>
                <span v-if="conversation.unread_count > 0" class="s-chat-unread">{{ conversation.unread_count }}</span>
              </span>
            </span>
          </button>
        </template>

        <template v-else>
          <div v-if="connectedUsers.length === 0" class="s-chat-empty">
            <i class="fas fa-user-plus"></i>
            <strong>No one to message yet</strong>
            <span>Connect with family or a caregiver from Settings first.</span>
          </div>
          <div v-else-if="availableUsersForNewChat.length === 0" class="s-chat-empty">
            <i class="fas fa-check"></i>
            <strong>You already have a chat with everyone</strong>
          </div>
          <button v-for="user in availableUsersForNewChat" :key="user.id" class="s-chat-item" @click="startConversationWithUser(user)">
            <span class="s-chat-avatar">{{ (user.username || '?').charAt(0).toUpperCase() }}</span>
            <span class="s-chat-item-main">
              <strong>{{ user.username }}</strong>
              <span class="s-chat-preview text-capitalize">{{ user.role }}</span>
            </span>
            <i class="fas fa-chevron-right text-muted"></i>
          </button>
        </template>
      </div>
    </aside>

    <!-- Thread -->
    <section class="s-chat-thread">
      <div v-if="!selectedConversation" class="s-chat-empty h-100">
        <i class="fas fa-comment-dots"></i>
        <strong>Choose a conversation</strong>
        <span>Your messages with family and caregivers appear here.</span>
      </div>

      <template v-else>
        <header class="s-chat-thread-head">
          <button class="s-icon-btn s-chat-back" @click="selectedConversation = null" aria-label="Back to conversations">
            <i class="fas fa-arrow-left"></i>
          </button>
          <span class="s-chat-avatar">{{ (selectedConversation.other_username || '?').charAt(0).toUpperCase() }}</span>
          <div style="min-width: 0;">
            <strong class="d-block text-truncate">{{ selectedConversation.other_username }}</strong>
            <small class="text-muted">{{ isConnected ? 'Messages arrive instantly' : 'Reconnecting...' }}</small>
          </div>
        </header>

        <div class="messages-container s-chat-messages">
          <div v-if="loading" class="text-center text-muted py-4"><i class="fas fa-spinner fa-spin mr-2"></i>Loading...</div>
          <div v-else-if="messages.length === 0" class="s-chat-empty">
            <i class="fas fa-hand"></i>
            <strong>Start the conversation</strong>
            <span>Say hello to {{ selectedConversation.other_username }}.</span>
          </div>
          <div v-for="message in messages" :key="message.id || message.timestamp" class="message s-msg"
               :class="isMyMessage(message) ? 's-msg-me' : 's-msg-them'">
            <div class="s-msg-bubble">
              <span class="s-msg-text">{{ message.content }}</span>
              <span class="s-msg-meta">
                {{ formatMessageTime(message.timestamp) }}
                <i v-if="isMyMessage(message) && message.pending" class="far fa-clock" title="Sending"></i>
                <i v-else-if="isMyMessage(message) && message.is_read" class="fas fa-check-double" title="Read"></i>
                <i v-else-if="isMyMessage(message)" class="fas fa-check" title="Sent"></i>
              </span>
            </div>
          </div>
        </div>

        <form class="s-chat-compose" @submit.prevent="sendMessage">
          <label for="chat-input" class="sr-only">Message</label>
          <textarea id="chat-input" ref="messageInput" v-model="newMessage" rows="1" class="form-control" placeholder="Write a message"
                    @keydown.enter.exact.prevent="sendMessage"
                    @input="$event.target.style.height = 'auto'; $event.target.style.height = Math.min($event.target.scrollHeight, 140) + 'px'"></textarea>
          <button type="submit" class="btn btn-primary s-chat-send" :disabled="!newMessage || !newMessage.trim()" aria-label="Send">
            <i class="fas fa-paper-plane"></i>
          </button>
        </form>
      </template>
    </section>
  </div>
`;
