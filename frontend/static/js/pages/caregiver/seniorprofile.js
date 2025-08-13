 
Vue.component("senior-profile", {
  props: ["id"],
  data() {
    return {
      loading: true,
      error: null,
      senior: {
        id: null,
        name: '',
        email: '',
        health: '',
        profile_pic: '/static/profile-placeholder.png',
        daily_summary: {
          medications: '',
          meals: '',
          water: '',
          steps: '',
          appointments: ''
        }
      },
      seniorAlerts: [],
      messageHistory: [],
      upcomingMeetings: [],
      reminders: [],
      showMessageForm: false,
      showSidebar: false,
      showMeetingsModal: false,
      messageForm: {
        type: 'general',
        priority: 'medium',
        subject: '',
        message: ''
      }
    };
  },
  
  watch: {
    '$route'(to, from) {
      // Refresh meetings when route changes (e.g., returning from call scheduler)
      if (to.params.id) {
        this.loadUpcomingMeetings();
      }
    }
  },
  
  mounted() {
    this.loadSeniorData();
    this.loadMessageHistory();
    this.loadUpcomingMeetings();
    this.loadReminders();
    // Listen for storage changes to refresh meetings
    window.addEventListener('storage', (e) => {
      if (e.key === 'scheduledCalls') {
        this.loadUpcomingMeetings();
      }
    });
  },
  
  methods: {
    // Removed initializeDemoData and demo data
    async loadSeniorData() {
      this.loading = true;
      console.log('Loading senior data for ID:', this.id, 'Type:', typeof this.id);
      const token = sessionStorage.getItem('token');
      if (!token) {
        this.error = 'No authentication token found. Please log in again.';
        this.loading = false;
        return;
      }
      console.log('Token found:', token);
      try {
        // Use full backend URL to avoid frontend-backend proxy issues
        const response = await fetch(`http://localhost:5000/api/v1/user/seniors/${this.id}`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        const responseText = await response.text();
        if (!response.ok) {
          // Try to get error message from backend JSON, else fallback
          let errorMsg = 'Failed to fetch senior from backend';
          try {
            const errData = JSON.parse(responseText);
            if (errData && errData.error) errorMsg = errData.error;
          } catch (jsonErr) {
            // Not JSON, likely HTML error page
            errorMsg = `Backend error: ${response.status} ${response.statusText}\nResponse body: ${responseText}`;
          }
          throw new Error(errorMsg);
        }
        let data;
        try {
          data = JSON.parse(responseText);
        } catch (jsonErr) {
          // Backend did not return valid JSON, show fallback and log raw response
          console.error('Backend returned non-JSON:', responseText);
          this.senior = {
            id: this.id,
            name: 'Unknown',
            email: '',
            health: 'Unknown',
            profile_pic: '/static/profile-placeholder.png',
            daily_summary: {
              medications: 'Not tracked',
              meals: 'Not tracked',
              water: 'Not tracked',
              steps: 'Not tracked',
              appointments: 'None today'
            }
          };
          this.error = 'No valid senior data returned from backend. Raw response: ' + responseText;
          this.loading = false;
          return;
        }
        // If backend returns but missing required fields, fallback
        if (!data || !data.id || !data.name) {
          console.error('Backend returned incomplete data:', data);
          this.senior = {
            id: this.id,
            name: 'Unknown',
            email: '',
            health: 'Unknown',
            profile_pic: '/static/profile-placeholder.png',
            daily_summary: {
              medications: 'Not tracked',
              meals: 'Not tracked',
              water: 'Not tracked',
              steps: 'Not tracked',
              appointments: 'None today'
            }
          };
          this.error = 'No valid senior data returned from backend. Data: ' + JSON.stringify(data);
          this.loading = false;
          return;
        }
        this.senior = {
          id: data.id,
          name: data.name,
          email: data.email,
          health: data.health || 'Good',
          profile_pic: data.profile_pic || '/static/profile-placeholder.png',
          daily_summary: data.daily_summary || {
            medications: 'Not tracked',
            meals: 'Not tracked',
            water: 'Not tracked',
            steps: 'Not tracked',
            appointments: 'None today'
          }
        };
        this.loading = false;
        console.log('Senior data loaded from backend:', this.senior);
      } catch (error) {
        console.error('Error loading senior data:', error);
        this.error = error.message || 'Failed to load senior data';
        this.loading = false;
      }
    },
    
    loadMessageHistory() {
      try {
        const messages = JSON.parse(localStorage.getItem('messages') || '[]');
        this.messageHistory = messages.filter(msg => msg.recipient_id == this.id);
      } catch (error) {
        console.error('Failed to load message history:', error);
      }
    },
    
    loadUpcomingMeetings() {
      try {
        const storedCalls = JSON.parse(localStorage.getItem('scheduledCalls') || '[]');
        console.log('All stored calls:', storedCalls);
        console.log('Current senior ID:', this.id);
        
        this.upcomingMeetings = storedCalls.filter(call => {
          console.log('Checking call:', call);
          console.log('Call seniorId:', call.seniorId, 'Current ID:', this.id);
          
          const isSameSenior = call.seniorId == this.id;
          const callDateTime = new Date(call.date + ' ' + call.time);
          const isFuture = callDateTime > new Date();
          
          console.log('Is same senior:', isSameSenior, 'Is future:', isFuture);
          
          return isSameSenior && isFuture;
        });
        
        console.log('Filtered upcoming meetings:', this.upcomingMeetings);
      } catch (error) {
        console.error('Failed to load upcoming meetings:', error);
      }
    },
    
    toggleMessageForm() {
      this.showMessageForm = !this.showMessageForm;
    },
    
    cancelMessage() {
      this.showMessageForm = false;
      this.messageForm = {
        type: 'general',
        priority: 'medium',
        subject: '',
        message: ''
      };
    },
    
    sendMessage() {
      if (!this.messageForm.subject || !this.messageForm.message) {
        alert('Please fill in all required fields');
        return;
      }

      if (!this.senior || !this.senior.id) {
        alert('Senior data not loaded yet. Please wait and try again.');
        return;
      }
      
      const messageData = {
        id: Date.now(),
        recipient_id: this.senior.id,
        sender_name: 'Caregiver',
        subject: this.messageForm.subject,
        message: this.messageForm.message,
        type: this.messageForm.type,
        priority: this.messageForm.priority,
        timestamp: new Date().toISOString(),
        status: 'sent'
      };
      
      try {
        const messages = JSON.parse(localStorage.getItem('messages') || '[]');
        messages.push(messageData);
        localStorage.setItem('messages', JSON.stringify(messages));
        
        this.messageHistory.push(messageData);
        this.showMessageForm = false;
        this.messageForm = {
          type: 'general',
          priority: 'medium',
          subject: '',
          message: ''
        };
        
        alert('Message sent successfully!');
      } catch (error) {
        alert('Failed to send message');
      }
    },
    
    goToCallScheduler() {
      this.$router.push(`/caregiver/call-scheduler/${this.id}`);
    },
    
    goToMedicineManager() {
      this.$router.push(`/caregiver/medicine-manager/${this.id}`);
    },
    
    goToScheduleReminder() {
      this.$router.push(`/caregiver/schedule-reminder/${this.id}`);
    },

    async loadReminders() {
      try {
        if (!this.id) return;
        
        const response = await fetch(`/api/v1/reminders/senior/${this.id}`, {
          headers: {
            'Authorization': 'Bearer ' + sessionStorage.getItem('token')
          }
        });
        
        if (response.ok) {
          const data = await response.json();
          this.reminders = (data.reminders || []).map(reminder => ({
            ...reminder,
            created_by_display: reminder.created_by_caregiver || 'Unknown Caregiver'
          }));
        } else {
          console.error('Error loading reminders');
        }
      } catch (error) {
        console.error('Error loading reminders:', error);
      }
    },
    
    toggleSideContainer() {
      this.showSidebar = !this.showSidebar;
    },
    
    closeSideContainer() {
      this.showSidebar = false;
    },
    
    showUserInfo() {
      if (!this.senior || !this.senior.name) {
        alert('Senior data not loaded yet.');
        return;
      }
      alert(`User: ${this.senior.name}\nEmail: ${this.senior.email}\nHealth: ${this.senior.health}`);
    },
    
    showMessages() {
      if (this.messageHistory.length === 0) {
        alert('No messages found for this senior.');
      } else {
        const messageList = this.messageHistory.map(msg => 
          `${msg.subject} (${msg.priority} priority) - ${new Date(msg.timestamp).toLocaleDateString()}`
        ).join('\n');
        alert(`Messages for ${this.senior.name || 'Senior'}:\n\n${messageList}`);
      }
    },
    
    showUpcomingMeets() {
      this.showMeetingsModal = true;
    },
    
    showMore() {
      alert('More options coming soon!');
    },
    
    closeMeetingsModal() {
      this.showMeetingsModal = false;
    },
    
    cancelMeeting(meeting) {
      if (confirm(`Are you sure you want to cancel the meeting scheduled for ${meeting.date} at ${meeting.time}?`)) {
        try {
          let storedCalls = JSON.parse(localStorage.getItem('scheduledCalls') || '[]');
          storedCalls = storedCalls.filter(call => call.id !== meeting.id);
          localStorage.setItem('scheduledCalls', JSON.stringify(storedCalls));
          
          this.loadUpcomingMeetings();
          alert('Meeting cancelled successfully!');
        } catch (error) {
          alert('Failed to cancel meeting');
        }
      }
    }
  },
  template: `
    <div style="background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%);">
    <div class="container mt-4" >
      <div v-if="loading" class="text-center py-5">
        <div class="spinner-border text-primary" role="status">
          <span class="sr-only"> Loading...</span>
        </div>
        <p class="mt-2"> Loading senior profile...</p>
      </div>
      <div v-else-if="error" class="alert alert-danger">
        {{ error }}
        <br>
        <small>Senior ID: {{ id }}</small>
      </div>
      <div v-else-if="!senior || !senior.name" class="alert alert-warning">
        No senior data found for ID: {{ id }}
        <br>
        <button @click="loadSeniorData" class="btn btn-sm btn-primary mt-2">Retry Loading</button>
      </div>
      <div v-else>
        <!-- Header with Back Button -->
        <div class="d-flex justify-content-between align-items-center mb-4" style="position: relative;">

          <!-- Side Container Toggle Button -->
          <button @click="toggleSideContainer" class="btn btn-primary">
            <i class="fas fa-bars"></i>
          </button>
        
          <h2 class="text-primary mb-0 mx-auto">
            <i class="fa fa-user me-2"></i> Senior Profile
          </h2>
          
          <!-- Empty div for spacing balance -->
          <div style="width: 40px;"></div>
          
        </div>

        <!-- Senior Profile Header -->
        <div v-if="senior && senior.id" class="card mb-4 shadow-sm">
          <div class="card-body">
            <div class="d-flex align-items-center">
              <img :src="(senior && senior.profile_pic) || '/static/profile-placeholder.png'" 
                   width="120" height="120" 
                   class="rounded-circle me-4 border border-3 border-primary shadow" />
              <div class="flex-grow-1">
                <h3 class="mb-2">{{ senior && senior.name || 'Loading...' }}</h3>
                <p class="mb-1 text-muted">
                  <i class="fa fa-envelope me-3"></i>{{ senior && senior.email || '' }}
                </p>
                <span class="badge bg-success fs-6">
                  <i class="fa fa-heart me-1"></i>Health: {{ senior && senior.health || 'Unknown' }}
                </span>
              </div>
              <div class="d-flex flex-column gap-2">
                <button @click="toggleMessageForm" 
                        class="btn btn-primary"
                        style="min-width: 150px;">
                  <i class="fa fa-paper-plane me-2"></i> Send Message
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Action Buttons -->
        <div class="row mb-4">
          <div class="col-md-4 mb-2">
            <button class="btn btn-info w-100" @click="goToCallScheduler">
              <i class="fa fa-phone me-2"></i> Call Scheduler
            </button>
          </div>
          <div class="col-md-4 mb-2">
            <button class="btn btn-success w-100" @click="goToMedicineManager">
              <i class="fa fa-pills me-2"></i> Medication Manager
            </button>
          </div>
          <div class="col-md-4 mb-2">
            <button class="btn btn-warning w-100" @click="goToScheduleReminder" style="color: white;">
              <i class="fa fa-calendar-check me-2"></i> Schedule Reminder
            </button>
          </div>
        </div>

        <!-- Active Reminders Section -->
        <div class="card mb-4">
          <div class="card-header">
            <h5 class="mb-0">
              <i class="fa fa-bell me-2"></i> Active Reminders
            </h5>
          </div>
          <div class="card-body">
            <div v-if="reminders.length === 0" class="text-center text-muted py-3">
              <i class="fa fa-calendar-times fa-2x mb-2"></i>
              <p class="mb-0">No active reminders for this senior</p>
            </div>
            <div v-else>
              <div v-for="reminder in reminders" :key="reminder.id" 
                   class="border-bottom pb-3 mb-3 last:border-bottom-0">
                <div class="d-flex justify-content-between align-items-start">
                  <div class="flex-grow-1">
                    <h6 class="mb-1">
                      <i class="fa fa-clock me-2 text-primary"></i>
                      {{ reminder.title }}
                    </h6>
                    <p class="mb-1 text-muted">{{ reminder.message }}</p>
                    <div class="small text-muted">
                      <i class="fa fa-calendar me-1"></i> {{ reminder.date }} at {{ reminder.time }}
                      <span class="mx-2">•</span>
                      <i class="fa fa-repeat me-1"></i> {{ reminder.frequency }}
                      <br>
                      <i class="fa fa-user me-1"></i> Created by: <strong>{{ reminder.created_by_display }}</strong>
                    </div>
                  </div>
                  <span :class="['badge', reminder.is_done ? 'bg-success' : 'bg-warning']">
                    {{ reminder.is_done ? 'Completed' : 'Pending' }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>


        <!-- Current Alerts for This Senior -->
        <div v-if="seniorAlerts.length > 0" class="card mb-4 border-warning">
          <div class="card-header bg-warning text-dark">
            <h5 class="mb-0">
              <i class="fa fa-exclamation-triangle me-2"></i>
              Current Alerts for {{ senior.name || 'Senior' }}
            </h5>
          </div>
          <div class="card-body">
            <div v-for="alert in seniorAlerts" :key="alert.id" 
                 class="alert alert-light border-start border-warning border-3 mb-2">
              <div class="d-flex justify-content-between align-items-center">
                <div>
                  <strong class="text-warning">
                    <i class="fa fa-bell me-2"></i>  {{ alert.type.toUpperCase() }} ALERT
                  </strong>
                  <p class="mb-0 mt-1">{{ alert.message }}</p>
                </div>
                <button @click="toggleMessageForm" class="btn btn-sm btn-outline-primary">
                  <i class="fa fa-reply me-1"></i> Respond
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Message Form -->
        <div v-if="showMessageForm" class="card mb-4 border-primary">
          <div class="card-header bg-primary text-white">
            <h5 class="mb-0">
              <i class="fa fa-paper-plane me-2"></i> Send Message to {{ senior.name || 'Senior' }}
            </h5>
          </div>
          <div class="card-body">
            <form @submit.prevent="sendMessage">
              <div class="row">
                <div class="col-md-6 mb-3">
                  <label class="form-label"> Message Type</label>
                  <select v-model="messageForm.type" class="form-select">
                    <option value="medication"> Medication Reminder</option>
                    <option value="reminder"> General Reminder</option>
                    <option value="appointment"> Appointment</option>
                    <option value="general"> General Message</option>
                  </select>
                </div>
                <div class="col-md-6 mb-3">
                  <label class="form-label"> Priority</label>
                  <select v-model="messageForm.priority" class="form-select">
                    <option value="low"> Low</option>
                    <option value="medium"> Medium</option>
                    <option value="high"> High</option>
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
                  <i class="fa fa-paper-plane me-2"></i> Send Message
                </button>
                <p style="width: 40px;"></p>
                <button type="button" @click="cancelMessage" class="btn btn-outline-secondary ms-auto">
                  <i class="fa fa-times me-2"></i> Cancel
                </button>
              </div>
            </form>
          </div>
        </div>

        <!-- Daily Activity Summary -->
        <div class="card mb-4">
          <div class="card-header">
            <h5 class="mb-0">
              <i class="fa fa-chart-line me-2"></i> Daily Activity Summary
            </h5>
          </div>
          <div class="card-body">
            <div class="row">
              <div class="col-md-6">
                <p class="mb-2">
                  <strong><i class="fa fa-pills me-5 text-primary"></i> Medications:</strong> 
                  {{ senior.daily_summary && senior.daily_summary.medications || 'Not tracked' }}
                </p>
                <p class="mb-2">
                  <strong><i class="fa fa-utensils me-5 text-success"></i> Meals:</strong> 
                  {{ senior.daily_summary && senior.daily_summary.meals || 'Not tracked' }}
                </p>
                <p class="mb-2">
                  <strong><i class="fa fa-tint me-5 text-info"></i> Water Intake:</strong> 
                  {{ senior.daily_summary && senior.daily_summary.water || 'Not tracked' }}
                </p>
              </div>
              <div class="col-md-6">
                <p class="mb-2">
                  <strong><i class="fa fa-walking me-5 text-warning"></i> Steps Walked:</strong> 
                  {{ senior.daily_summary && senior.daily_summary.steps || 'Not tracked' }}
                </p>
                <p class="mb-2">
                  <strong><i class="fa fa-calendar me-5 text-danger"></i> Appointments:</strong> 
                  {{ senior.daily_summary && senior.daily_summary.appointments || 'None today' }}
                </p>
              </div>
            </div>
          </div>
        </div>

        <!-- Message History -->
        <div class="card mb-4">
          <div class="card-header">
            <h5 class="mb-0">
              <i class="fa fa-history me-2"></i> Recent Messages
            </h5>
          </div>
          <div class="card-body">
            <div v-if="messageHistory.length === 0" class="text-center text-muted py-3">
              <i class="fa fa-inbox fa-2x mb-2"></i>
              <p class="mb-0"> No messages sent yet </p>
            </div>
            <div v-else>
              <div v-for="msg in messageHistory" :key="msg.id" 
                   class="border-bottom pb-3 mb-3">
                <div class="d-flex justify-content-between align-items-start">
                  <div>
                    <h6 class="mb-1"> {{ msg.subject }}</h6>
                    <p class="mb-2 text-muted"> {{ msg.message }}</p>
                    <small class="text-muted">
                      <i class="fa fa-clock me-1"></i> {{ msg.timestamp }}
                    </small>
                  </div>
                  <span class="badge bg-success"> {{ msg.status }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>
      
      <!-- Upcoming Meetings Modal -->
      <div v-if="showMeetingsModal" class="modal-overlay position-fixed w-100 h-100" 
           style="top: 0; left: 0; background: rgba(0,0,0,0.5); z-index: 1055;"
           @click="closeMeetingsModal">
        <div class="modal-content position-absolute bg-white rounded border" 
             style="top: 50%; left: 50%; transform: translate(-50%, -50%); width: 90%; max-width: 500px; max-height: 70vh; overflow-y: auto;"
             @click.stop>
          
          <!-- Modal Header -->
          <div class="p-3 border-bottom">
            <div class="d-flex justify-content-between align-items-center">
              <h6 class="mb-0">Upcoming Meetings - {{ senior.name || 'Senior' }}</h6>
              <button @click="closeMeetingsModal" class="btn btn-sm btn-outline-secondary">
                <i class="fas fa-times"></i>
              </button>
            </div>
          </div>
          
          <!-- Modal Body -->
          <div class="p-3">
            <div v-if="upcomingMeetings.length === 0" class="text-center py-4">
              <img src="/static/nothing_here.jpeg" alt="No meetings" style="width: 100%; height: 300px; object-fit: cover;" class="mb-3">
              <p class="text-muted">No upcoming meetings scheduled</p>
            </div>
            
            <div v-else>
              <div v-for="meeting in upcomingMeetings" :key="meeting.id" 
                   class="border rounded p-3 mb-3">
                <div class="d-flex justify-content-between align-items-start">
                  <div>
                    <h6 class="mb-1">{{ meeting.purpose || meeting.title || 'Meeting' }}</h6>
                    <p class="mb-1 text-muted">{{ meeting.date }} at {{ meeting.time }}</p>
                    <p v-if="meeting.callType" class="mb-1 small text-muted">Type: {{ meeting.callType }}</p>
                    <small class="text-info">{{ meeting.scheduleType || 'Scheduled Call' }}</small>
                  </div>
                  <button @click="cancelMeeting(meeting)" 
                          class="btn btn-sm btn-outline-danger">
                    Cancel
                  </button>
                </div>
              </div>
              
              <div class="text-center">
                <button @click="goToCallScheduler" class="btn btn-outline-primary btn-sm">
                  Schedule Another Meeting
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      <!-- Basic Side Container -->
      <div v-if="showSidebar" 
           class="basic-side-container position-fixed bg-white border shadow"
           style="top: 80px; left: 20px; width: 200px; z-index: 1050; border-radius: 8px;">
        
        <!-- Header -->
        <div class="p-3 border-bottom bg-light">
          <div class="d-flex justify-content-between align-items-center">
            <h6 class="mb-0 text-primary">Quick Actions</h6>
            <button @click="closeSideContainer" class="btn btn-sm btn-outline-secondary">
              <i class="fas fa-times"></i>
            </button>
          </div>
        </div>
        
        <!-- Menu Items -->
        <div class="p-2">
          <!-- User Info -->
          <button @click="showUserInfo" class="btn btn-light w-100 text-start mb-2 p-2" style="text-align: left !important;">
            <i class="fas fa-user-circle text-primary me-2"></i>
            User Info
          </button>
          
          <!-- Messages -->
          <button @click="showMessages" class="btn btn-light w-100 text-start mb-2 p-2" style="text-align: left !important;">
            <i class="fas fa-envelope text-success me-2"></i>
            Messages
            <span v-if="messageHistory.length > 0" class="badge bg-success ms-auto">{{ messageHistory.length }}</span>
          </button>
          
          <!-- Upcoming Meets -->
          <button @click="showUpcomingMeets" class="btn btn-light w-100 text-start mb-2 p-2" style="text-align: left !important;">
            <i class="fas fa-calendar-alt text-warning me-2"></i>
            Upcoming Meets
            <span class="badge bg-warning text-dark ms-auto">{{ upcomingMeetings.length }}</span>
          </button>
          
          <!-- More Options -->
          <button @click="showMore" class="btn btn-light w-100 text-start mb-2 p-2" style="text-align: left !important;">
            <i class="fas fa-ellipsis-h text-secondary me-2"></i>
            More Options
          </button>
        </div>
      </div>
    </div>
    </div>
  `
});