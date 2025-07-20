Vue.component("messages-page", {
  data() {
    return {
      messages: [],
      otherUserId: null,
      newMessage: "",
    };
  },
  mounted() {
    this.fetchMessages();
  },
  methods: {
    fetchMessages() {
      fetch("/api/v1/user/messages/system", {
        headers: {
          Authorization: "Bearer " + sessionStorage.getItem("token"),
        },
      })
        .then((res) => res.json())
        .then((data) => {
          this.messages = data.messages || [];
        })
        .catch((err) => console.error("Error fetching messages:", err));
    },
    sendMessage() {
      if (!this.otherUserId || !this.newMessage) return;
      fetch("/api/v1/messages/user", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + sessionStorage.getItem("token"),
        },
        body: JSON.stringify({
          receiver_id: this.otherUserId,
          content: this.newMessage,
        }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data.message) {
            this.newMessage = "";
            this.fetchMessages();
          } else {
            alert("Error sending message.");
          }
        })
        .catch((err) => console.error("Error sending message:", err));
    },
  },
  template: `
    <div style="min-height: 100vh; width: 100%; background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%); padding: 40px 0;">
      <div class="container">
        <h3 class="text-dark mb-4">Messages</h3>
        <div class="mb-3">
          <input v-model="otherUserId" type="number" class="form-control w-25" placeholder="Enter recipient ID">
          <textarea v-model="newMessage" class="form-control mt-2" placeholder="Type your message"></textarea>
          <button class="btn btn-primary mt-2" @click="sendMessage">Send</button>
        </div>
        <div v-for="msg in messages" :key="msg.id" class="card mb-2">
          <div class="card-body">
            <p>{{ msg.content }}</p>
            <small>{{ msg.timestamp }}</small>
          </div>
        </div>
      </div>
    </div>
  `,
});