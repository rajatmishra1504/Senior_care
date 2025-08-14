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
    loadEmergencyMessages() {
      // Simple demo emergency messages
      this.emergencyMessages = [
        {
          id: 1,
          seniorName: 'Pradhan Ji',
          message: 'Pradhan Ji contacted you - he is experiencing chest pain and needs immediate assistance',
          time: '10:30 AM',
          priority: 'High'
        },
        {
          id: 2,
          seniorName: 'sharma uncle',
          message: 'Sharma uncle\'s daughter contacted you - her father has fallen in the bathroom and cannot get up',
          time: '9:15 AM',
          priority: 'High'
        },
        {
          id: 3,
          seniorName: 'Banrakash',
          message: 'System Alert: Mr. Banrakash has shown no movement activity for 6 hours - inactivity detected',
          time: '8:45 AM',
          priority: 'Medium'
        },
        {
          id: 4,
          seniorName: 'Gupta Uncle',
          message: 'Gupta Uncle contacted you - he feels dizzy and confused after missing his breakfast',
          time: '8:00 AM',
          priority: 'Low'
        }
      ];
      
      this.loading = false;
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
      
      <!-- Simple Emergency List -->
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
