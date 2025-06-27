Vue.component("senior-profile", {
  props: ["id"],
  data() {
    return {
      senior: null,
      loading: true,
      error: null,
      
      // Messaging functionality
      showMessageForm: false,
      messageForm: {
        subject: "",
        message: "",
        priority: "medium", // low, medium, high
        type: "reminder" // reminder, medication, appointment, general
      },
      
      // Alerts related to this senior
      seniorAlerts: [],
      
      // Message history
      messageHistory: []
    };
  },
  created() {
    // Get the senior ID from route params
    const seniorId = this.$route.params.id || this.id;
    
    // Dummy data for demo - in real app, fetch based on seniorId
    this.senior = {
      id: seniorId,
      name: seniorId == "1" ? "Michael" : seniorId == "2" ? "Sarah" : "John",
      email: "demo.senior@email.com",
      profile_pic: seniorId == "1" ? "/static/senior1.jpeg" : seniorId == "2" ? "/static/senior2.jpeg" : "/static/profile-placeholder.png",
      health: "Good",
      daily_summary: {
        medications: "Morning, Afternoon",
        meals: "Breakfast, Lunch, Dinner",
        water: "5 glasses",
        steps: "3,200",
        appointments: "Dentist at 3:00 PM"
      }
    };

    // Demo alerts related to this specific senior
    this.seniorAlerts = this.getSeniorAlertsDemo(seniorId);
    
    // Demo message history
    this.messageHistory = [
      {
        id: 1,
        subject: "Medication Reminder",
        message: "Please remember to take your evening medication.",
        timestamp: "2025-06-27 10:30 AM",
        status: "sent"
      }
    ];
    
    this.loading = false;
  },
  methods: {
    // Get alerts specific to this senior
    getSeniorAlertsDemo(seniorId) {
      const allAlerts = [
        { id: 1, seniorId: "1", seniorName: "Michael", message: "Michael missed today's breakfast", type: "meal" },
        { id: 2, seniorId: "2", seniorName: "Sarah", message: "Sarah hasn't taken her evening medication", type: "medication" },
        { id: 3, seniorId: "3", seniorName: "John", message: "John's blood pressure reading is unusually high", type: "health" }
      ];
      return allAlerts.filter(alert => alert.seniorId === seniorId);
    },

    // Toggle message form visibility
    toggleMessageForm() {
      this.showMessageForm = !this.showMessageForm;
      if (this.showMessageForm) {
        // Pre-fill form based on alerts
        this.prefillMessageForm();
      }
    },

    // Pre-fill message form based on current alerts
    prefillMessageForm() {
      if (this.seniorAlerts.length > 0) {
        const alert = this.seniorAlerts[0];
        
        if (alert.type === "medication") {
          this.messageForm.subject = "Medication Reminder";
          this.messageForm.message = `Hi ${this.senior.name}, this is a friendly reminder to take your medication. Please ensure you follow your prescribed schedule.`;
          this.messageForm.type = "medication";
          this.messageForm.priority = "high";
        } else if (alert.type === "meal") {
          this.messageForm.subject = "Meal Reminder";
          this.messageForm.message = `Hi ${this.senior.name}, I noticed you missed a meal today. Please make sure to eat regularly for your health.`;
          this.messageForm.type = "reminder";
          this.messageForm.priority = "medium";
        } else if (alert.type === "health") {
          this.messageForm.subject = "Health Check Required";
          this.messageForm.message = `Hi ${this.senior.name}, I noticed some concerning health readings. Please check with your doctor or contact me immediately.`;
          this.messageForm.type = "reminder";
          this.messageForm.priority = "high";
        } else {
          this.messageForm.subject = "General Reminder";
          this.messageForm.message = `Hi ${this.senior.name}, `;
          this.messageForm.type = "general";
          this.messageForm.priority = "medium";
        }
      }
    },

    // Send message to senior
    sendMessage() {
      if (!this.messageForm.subject.trim() || !this.messageForm.message.trim()) {
        alert("Please fill in both subject and message fields.");
        return;
      }

      // In real app, this would send to backend
      // For demo, just add to message history
      const newMessage = {
        id: this.messageHistory.length + 1,
        subject: this.messageForm.subject,
        message: this.messageForm.message,
        timestamp: new Date().toLocaleString(),
        status: "sent",
        priority: this.messageForm.priority,
        type: this.messageForm.type
      };

      this.messageHistory.unshift(newMessage);

      // Show success message
      alert(`Message sent to ${this.senior.name} successfully!`);

      // Reset form
      this.messageForm = {
        subject: "",
        message: "",
        priority: "medium",
        type: "reminder"
      };

      this.showMessageForm = false;
    },

    // Cancel message form
    cancelMessage() {
      this.messageForm = {
        subject: "",
        message: "",
        priority: "medium",
        type: "reminder"
      };
      this.showMessageForm = false;
    },

    // Go back to caregiver dashboard
    goBack() {
      this.$router.push("/caregiver/dashboard");
    },

    // Navigate to Medicine Manager
    goToMedicineManager() {
      this.$router.push(`/senior/${this.senior.id}/medicine`);
    }
  },
  template: `
    <div class="container mt-4">
      <div v-if="loading" class="text-center py-5">
        <div class="spinner-border text-primary" role="status">
          <span class="sr-only">Loading...</span>
        </div>
        <p class="mt-2">Loading senior profile...</p>
      </div>
      <div v-else-if="error" class="alert alert-danger">{{ error }}</div>
      <div v-else>
        <!-- Header with Back Button -->
        <div class="d-flex justify-content-between align-items-center mb-4">
          <button @click="goBack" class="btn btn-outline-secondary">
            <i class="fa fa-arrow-left me-2"></i> Back to Dashboard
          </button>
          <h2 class="text-primary mb-0">
            <i class="fa fa-user me-2"></i>Senior Profile
          </h2>
        </div>

        <!-- Senior Profile Header -->
        <div class="card mb-4 shadow-sm">
          <div class="card-body">
            <div class="d-flex align-items-center">
              <img :src="senior.profile_pic || '/static/profile-placeholder.png'" 
                   width="120" height="120" 
                   class="rounded-circle me-4 border border-3 border-primary shadow" />
              <div class="flex-grow-1">
                <h3 class="mb-2">{{ senior.name }}</h3>
                <p class="mb-1 text-muted">
                  <i class="fa fa-envelope me-2"></i>{{ senior.email }}
                </p>
                <span class="badge bg-success fs-6">
                  <i class="fa fa-heart me-1"></i>Health: {{ senior.health }}
                </span>
              </div>
              <div class="d-flex flex-column gap-2">
                <button @click="toggleMessageForm" 
                        class="btn btn-primary"
                        style="min-width: 150px;">
                  <i class="fa fa-paper-plane me-2"></i>Send Message
                </button>
                <button class="btn btn-outline-danger">
                  <i class="fa fa-exclamation-triangle me-2"></i>Emergency Alert
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Current Alerts for This Senior -->
        <div v-if="seniorAlerts.length > 0" class="card mb-4 border-warning">
          <div class="card-header bg-warning text-dark">
            <h5 class="mb-0">
              <i class="fa fa-exclamation-triangle me-2"></i>
              Current Alerts for {{ senior.name }}
            </h5>
          </div>
          <div class="card-body">
            <div v-for="alert in seniorAlerts" :key="alert.id" 
                 class="alert alert-light border-start border-warning border-3 mb-2">
              <div class="d-flex justify-content-between align-items-center">
                <div>
                  <strong class="text-warning">
                    <i class="fa fa-bell me-2"></i>{{ alert.type.toUpperCase() }} ALERT
                  </strong>
                  <p class="mb-0 mt-1">{{ alert.message }}</p>
                </div>
                <button @click="toggleMessageForm" class="btn btn-sm btn-outline-primary">
                  <i class="fa fa-reply me-1"></i>Respond
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Message Form -->
        <div v-if="showMessageForm" class="card mb-4 border-primary">
          <div class="card-header bg-primary text-white">
            <h5 class="mb-0">
              <i class="fa fa-paper-plane me-2"></i>Send Message to {{ senior.name }}
            </h5>
          </div>
          <div class="card-body">
            <form @submit.prevent="sendMessage">
              <div class="row">
                <div class="col-md-6 mb-3">
                  <label class="form-label">Message Type</label>
                  <select v-model="messageForm.type" class="form-select">
                    <option value="medication">Medication Reminder</option>
                    <option value="reminder">General Reminder</option>
                    <option value="appointment">Appointment</option>
                    <option value="general">General Message</option>
                  </select>
                </div>
                <div class="col-md-6 mb-3">
                  <label class="form-label">Priority</label>
                  <select v-model="messageForm.priority" class="form-select">
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
              </div>
              <div class="mb-3">
                <label class="form-label">Subject</label>
                <input type="text" v-model="messageForm.subject" 
                       class="form-control" 
                       placeholder="Enter message subject..."
                       required>
              </div>
              <div class="mb-3">
                <label class="form-label">Message</label>
                <textarea v-model="messageForm.message" 
                          class="form-control" 
                          rows="5" 
                          placeholder="Type your message here..."
                          required></textarea>
              </div>
              <div class="d-flex gap-2">
                <button type="submit" class="btn btn-success">
                  <i class="fa fa-paper-plane me-2"></i>Send Message
                </button>
                <button type="button" @click="cancelMessage" class="btn btn-outline-secondary">
                  <i class="fa fa-times me-2"></i>Cancel
                </button>
              </div>
            </form>
          </div>
        </div>

        <!-- Daily Activity Summary -->
        <div class="card mb-4">
          <div class="card-header">
            <h5 class="mb-0">
              <i class="fa fa-chart-line me-2"></i>Daily Activity Summary
            </h5>
          </div>
          <div class="card-body">
            <div class="row">
              <div class="col-md-6">
                <p class="mb-2">
                  <strong><i class="fa fa-pills me-2 text-primary"></i>Medications:</strong> 
                  {{ senior.daily_summary.medications }}
                </p>
                <p class="mb-2">
                  <strong><i class="fa fa-utensils me-2 text-success"></i>Meals:</strong> 
                  {{ senior.daily_summary.meals }}
                </p>
                <p class="mb-2">
                  <strong><i class="fa fa-tint me-2 text-info"></i>Water Intake:</strong> 
                  {{ senior.daily_summary.water }}
                </p>
              </div>
              <div class="col-md-6">
                <p class="mb-2">
                  <strong><i class="fa fa-walking me-2 text-warning"></i>Steps Walked:</strong> 
                  {{ senior.daily_summary.steps }}
                </p>
                <p class="mb-2">
                  <strong><i class="fa fa-calendar me-2 text-danger"></i>Appointments:</strong> 
                  {{ senior.daily_summary.appointments }}
                </p>
              </div>
            </div>
          </div>
        </div>

        <!-- Message History -->
        <div class="card mb-4">
          <div class="card-header">
            <h5 class="mb-0">
              <i class="fa fa-history me-2"></i>Recent Messages
            </h5>
          </div>
          <div class="card-body">
            <div v-if="messageHistory.length === 0" class="text-center text-muted py-3">
              <i class="fa fa-inbox fa-2x mb-2"></i>
              <p class="mb-0">No messages sent yet</p>
            </div>
            <div v-else>
              <div v-for="msg in messageHistory" :key="msg.id" 
                   class="border-bottom pb-3 mb-3">
                <div class="d-flex justify-content-between align-items-start">
                  <div>
                    <h6 class="mb-1">{{ msg.subject }}</h6>
                    <p class="mb-2 text-muted">{{ msg.message }}</p>
                    <small class="text-muted">
                      <i class="fa fa-clock me-1"></i>{{ msg.timestamp }}
                    </small>
                  </div>
                  <span class="badge bg-success">{{ msg.status }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Action Buttons -->
        <div class="row mb-4">
          <div class="col-md-4 mb-2">
            <button class="btn btn-info w-100">
              <i class="fa fa-phone me-2"></i>Call Scheduler
            </button>
          </div>
          <div class="col-md-4 mb-2">
            <button class="btn btn-success w-100" @click="goToMedicineManager">
              <i class="fa fa-pills me-2"></i>Medication Manager
            </button>
          </div>
          <div class="col-md-4 mb-2">
            <button class="btn btn-primary w-100">
              <i class="fa fa-clock me-2"></i>Schedule Reminder
            </button>
          </div>
        </div>
      </div>
    </div>
  `
});