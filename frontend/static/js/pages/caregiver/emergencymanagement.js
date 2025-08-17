Vue.component("emergency-management", {
  data() {
    return {
      loading: true,
      emergencyMessages: []
    };
  },

  mounted() {
    this.loadEmergencyMessages();
  },

  methods: {
    // Fetch missed emergency activities from backend
    loadEmergencyMessages() {
      this.loading = true;
      fetch("/api/v1/alerts/caregiver/missed", {
        method: "GET",
        headers: {
          "Authorization": "Bearer " + sessionStorage.getItem("token"),
          "Content-Type": "application/json"
        }
      })
      .then(res => {
        if (!res.ok) throw new Error("Unable to load emergency alerts");
        return res.json();
      })
      .then(data => {
        // The API returns an array of missed activities (reminders/appointments/events)
        // Transform the API data into your frontend format if needed
        this.emergencyMessages = (data || []).map(item => ({
          id: item.id,
          seniorName: item.senior_name,
          message: `${item.title} - ${item.description || ""}`.replace(/ - $/, ""),
          time: this.formatTime(item.scheduled_time),
          priority: item.missed_count > 0 ? "High" : "Medium" // or adjust this logic
        }));
        this.loading = false;
      })
      .catch(err => {
        console.error("Failed to load emergency messages:", err);
        this.loading = false;
        this.emergencyMessages = [];
      });
    },

    // Format ISO date/time string to HH:MM AM/PM
    formatTime(isoString) {
      if (!isoString) return "";
      const d = new Date(isoString);
      let hours = d.getHours();
      const minutes = d.getMinutes().toString().padStart(2, '0');
      const ampm = hours >= 12 ? "PM" : "AM";
      hours = hours % 12;
      if (hours === 0) hours = 12;
      return `${hours}:${minutes} ${ampm}`;
    },

    contactSenior(emergency) {
      const response = confirm(`Contact ${emergency.seniorName} about: ${emergency.message}?`);
      if (response) {
        alert(`Contacting ${emergency.seniorName}...`);
      }
    },

    dismissAlert(emergencyId) {
      const response = confirm('Dismiss this emergency alert?');
      if (response) {
        this.emergencyMessages = this.emergencyMessages.filter(e => e.id !== emergencyId);
        alert('Emergency alert dismissed');
      }
    },

    goBack() {
      // Check if we have a senior_id in query params to go back to senior profile
      const seniorId = this.$route.query.senior_id;
      if (seniorId) {
        this.$router.push(`/senior/${seniorId}`);
      } else {
        this.$router.push('/caregiver/dashboard');
      }
    }
  },

  template: `
    <div style="min-height: 100vh; width: 100%; background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%);">
    <div class="container mt-4">
      <!-- Simple Header -->
      <div class="d-flex justify-content-between align-items-center mb-4">
        <button @click="goBack" class="btn btn-secondary">
          ← Back
        </button>
        <h3 class="text-danger">Emergency Alerts</h3>
        <div></div>
      </div>
      
      <!-- Loading -->
      <div v-if="loading" class="text-center py-5">
        <p>Loading emergency messages...</p>
      </div>
      
      <!-- Emergency List -->
      <div v-else>
        <div v-if="emergencyMessages.length === 0" class="alert alert-info">
          No emergency alerts at this time.
        </div>
        
        <div v-else>
          <div v-for="emergency in emergencyMessages" :key="emergency.id" 
               class="rounded-3 border shadow-sm mb-3 p-3 bg-white">
            <div class="row align-items-center">
              <div class="col-md-8">
                <h6 class="mb-1 fw-bold">{{ emergency.seniorName }}</h6>
                <p class="mb-1">{{ emergency.message }}</p>
                <small class="text-muted">{{ emergency.time }} - 
                  <span :class="{'text-danger': emergency.priority === 'High', 'text-warning': emergency.priority === 'Medium', 'text-info': emergency.priority === 'Low'}">
                    {{ emergency.priority }} Priority
                  </span>
                </small>
              </div>
              <div class="col-md-4 text-end">
                <button @click="contactSenior(emergency)" 
                        class="btn btn-primary btn-sm me-2 rounded-pill">
                  Contact
                </button>
                <button @click="dismissAlert(emergency.id)" 
                        class="btn btn-outline-secondary btn-sm rounded-pill">
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
    </div>
  `
});
