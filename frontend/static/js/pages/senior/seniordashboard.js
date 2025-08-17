Vue.component("senior-dashboard", {
  data() {
    return {
      user: { id: null, username: "", email: "", profile_pic: "" },
      passwordFields: { old_password: "", new_password: "" },
      showEditProfile: false,
      profilePictureFile: null, // For profile picture upload
      profilePicturePreview: null, // For profile picture preview
      showMedicationsModal: false,
      showEventsModal: false,
      showAppointmentsModal: false,
      showMessagesModal: false,
      showSettingsModal: false,
      searchQuery: "",
      medications: [],
      pendingInvitations: [],
      activities: [],
      messages: [],
      systemMessages: [],
      events: [],
      acceptedEvents: [],
      appointments: [],
      reminders: [],
      caregivers: [],
      familyMembers: [],
      availableCaregivers: [],
      languages: [
        { code: "en", name: "English" },
        { code: "hi", name: "Hindi" },
        { code: "bn", name: "Bengali" },
        { code: "gu", name: "Gujarati" },
        { code: "kn", name: "Kannada" },
        { code: "ml", name: "Malayalam" },
        { code: "mr", name: "Marathi" },
        { code: "pa", name: "Punjabi" },
        { code: "ta", name: "Tamil" },
        { code: "te", name: "Telugu" },
      ],
      loadingStates: {
        profile: false,
        medications: false,
        events: false,
        appointments: false,
        messages: false,
        reminders: false,
        voice: false
      }
    };
  },
  computed: {
    // Filter system messages that contain missed activity alerts
    missedActivityAlerts() {
      return this.systemMessages.filter(msg => 
        msg.content && msg.content.includes('MISSED ACTIVITY ALERT') && !msg.is_read
      );
    },
    
    // Get other system messages (not missed activities)
    otherSystemMessages() {
      return this.systemMessages.filter(msg => 
        !msg.content || !msg.content.includes('MISSED ACTIVITY ALERT')
      );
    },
    
    // Check if there are any high priority caregiver alerts with sound alarms
    hasUrgentAlerts() {
      return this.systemMessages.some(msg => 
        msg.priority === 'High' && 
        msg.message_type === 'caregiver_alert' && 
        !msg.is_read
      );
    },
    
    // Get high priority caregiver alerts for notifications
    highPriorityCaregiverAlerts() {
      return this.systemMessages.filter(msg => 
        msg.priority === 'High' && 
        msg.message_type === 'caregiver_alert' && 
        !msg.is_read
      );
    }
  },
  mounted() {
    this.initializeDashboard();
    // Apply global display settings
    if (window.DisplaySettings) {
      window.DisplaySettings.applySettings();
    }
  },
  methods: {
    async initializeDashboard() {
      try {
        await Promise.all([
          this.fetchUserProfile(),
          this.fetchReminders(),
          this.fetchSystemMessages(),
          this.fetchEventsAndAppointments(),
          this.fetchMedications(),
          this.checkPendingInvitations(),
          this.fetchAvailableCaregivers()
        ]);
        
        // Check for missed activities automatically
        await this.checkMissedActivities();
        
        this.setupWebSocket();
      } catch (error) {
        console.error("Error initializing dashboard:", error);
        this.showAlert("Error loading dashboard data", "error");
      }
    },

    async fetchUserProfile() {
      this.loadingStates.profile = true;
      try {
        const response = await fetch("/api/v1/user/me", {
          headers: {
            Authorization: "Bearer " + sessionStorage.getItem("token"),
          },
        });
        const data = await response.json();
        if (data.id) {
          this.user = {
            id: data.id,
            username: data.username,
            email: data.email,
            profile_pic: data.profile_pic || "/static/profile-placeholder.png"
          };
          
          // Fetch detailed dashboard data including relationships
          await this.fetchDashboardData();
        }
      } catch (error) {
        console.error("Error fetching user profile:", error);
        this.showAlert("Error loading profile", "error");
      } finally {
        this.loadingStates.profile = false;
      }
    },

    async fetchDashboardData() {
      try {
        const response = await fetch("/api/v1/user/senior-dashboard", {
          headers: {
            Authorization: "Bearer " + sessionStorage.getItem("token"),
          },
        });
        const data = await response.json();
        if (data.caregivers) {
          this.caregivers = data.caregivers;
          this.familyMembers = data.family_members || [];
        }
      } catch (error) {
        console.error("Error fetching dashboard data:", error);
      }
    },

    async updateProfile() {
      this.loadingStates.profile = true;
      try {
        const formData = new FormData();
        formData.append("username", this.user.username);
        formData.append("email", this.user.email);
        
        if (this.passwordFields.old_password && this.passwordFields.new_password) {
          formData.append("old_password", this.passwordFields.old_password);
          formData.append("new_password", this.passwordFields.new_password);
        }

        // Include profile picture if selected
        if (this.profilePictureFile) {
          formData.append("profile_picture", this.profilePictureFile);
        }

        const response = await fetch("/api/v1/user/update", {
          method: "POST",
          headers: {
            Authorization: "Bearer " + sessionStorage.getItem("token"),
            // Don't set Content-Type, let the browser set it for FormData
          },
          body: formData,
        });

        const data = await response.json();
        if (response.ok) {
          this.showAlert("Profile updated successfully!", "success");
          // Update profile picture if returned from server
          if (data.profile_pic) {
            this.user.profile_pic = data.profile_pic;
          }
          this.showEditProfile = false;
          this.passwordFields = { old_password: "", new_password: "" };
          this.profilePictureFile = null; // Clear file
          this.profilePicturePreview = null; // Clear preview
        } else {
          this.showAlert("Error updating profile: " + (data.error || "Unknown error"), "error");
        }
      } catch (error) {
        console.error("Error updating profile:", error);
        this.showAlert("Error updating profile", "error");
      } finally {
        this.loadingStates.profile = false;
      }
    },

    // Handle profile picture file selection
    handleProfilePictureUpload(event) {
      const file = event.target.files[0];
      if (file) {
        this.profilePictureFile = file;
        const reader = new FileReader();
        reader.onload = (e) => {
          this.profilePicturePreview = e.target.result;
        };
        reader.readAsDataURL(file);
      }
    },

    async fetchMedications() {
      this.loadingStates.medications = true;
      try {
        const response = await fetch("/api/v1/medicines/", {
          headers: {
            Authorization: "Bearer " + sessionStorage.getItem("token"),
          },
        });
        const data = await response.json();
        this.medications = data.medicines || [];
      } catch (error) {
        console.error("Error fetching medications:", error);
      } finally {
        this.loadingStates.medications = false;
      }
    },

    async fetchReminders() {
      this.loadingStates.reminders = true;
      try {
        const response = await fetch("/api/v1/reminders/", {
          headers: {
            Authorization: "Bearer " + sessionStorage.getItem("token"),
          },
        });
        const data = await response.json();
        this.reminders = data.upcoming_reminders || [];
      } catch (error) {
        console.error("Error fetching reminders:", error);
      } finally {
        this.loadingStates.reminders = false;
      }
    },

    async fetchSystemMessages() {
      this.loadingStates.messages = true;
      try {
        const response = await fetch("/api/v1/user/messages/system", {
          headers: {
            Authorization: "Bearer " + sessionStorage.getItem("token"),
          },
        });
        const data = await response.json();
        this.systemMessages = data.messages || [];
      } catch (error) {
        console.error("Error fetching system messages:", error);
      } finally {
        this.loadingStates.messages = false;
      }
    },

    async fetchEventsAndAppointments() {
      this.loadingStates.events = true;
      this.loadingStates.appointments = true;
      
      try {
        // Fetch available events
        const eventsResponse = await fetch("/api/v1/events/", {
          headers: {
            Authorization: "Bearer " + sessionStorage.getItem("token"),
          },
        });
        const eventsData = await eventsResponse.json();
        this.events = eventsData.events || [];

        // Fetch accepted events
        const acceptedEventsResponse = await fetch("/api/v1/events/accepted", {
          headers: {
            Authorization: "Bearer " + sessionStorage.getItem("token"),
          },
        });
        const acceptedEventsData = await acceptedEventsResponse.json();
        this.acceptedEvents = acceptedEventsData["accepted events"] || [];

        // Fetch appointments
        const appointmentsResponse = await fetch("/api/v1/appointments/", {
          headers: {
            Authorization: "Bearer " + sessionStorage.getItem("token"),
          },
        });
        const appointmentsData = await appointmentsResponse.json();
        this.appointments = appointmentsData.upcoming_appointments || [];
        
      } catch (error) {
        console.error("Error fetching events and appointments:", error);
      } finally {
        this.loadingStates.events = false;
        this.loadingStates.appointments = false;
      }
    },

    async acceptEvent(eventId) {
      try {
        const response = await fetch(`/api/v1/events/accept/${eventId}`, {
          method: "POST",
          headers: {
            Authorization: "Bearer " + sessionStorage.getItem("token"),
          },
        });
        const data = await response.json();
        
        if (response.ok) {
          this.showAlert("Event accepted and reminder set!", "success");
          await this.fetchEventsAndAppointments();
          await this.fetchReminders();
        } else {
          this.showAlert(data.error || "Error accepting event", "error");
        }
      } catch (error) {
        console.error("Error accepting event:", error);
        this.showAlert("Error accepting event", "error");
      }
    },

    async cancelEvent(eventId) {
      try {
        const response = await fetch(`/api/v1/events/cancel/${eventId}`, {
          method: "POST",
          headers: {
            Authorization: "Bearer " + sessionStorage.getItem("token"),
          },
        });
        
        if (response.ok) {
          this.showAlert("Event cancelled", "success");
          await this.fetchEventsAndAppointments();
          await this.fetchReminders();
        }
      } catch (error) {
        console.error("Error cancelling event:", error);
      }
    },

    async markReminderDone(reminderId) {
      try {
        const response = await fetch(`/api/v1/reminders/done/${reminderId}`, {
          method: "POST",
          headers: {
            Authorization: "Bearer " + sessionStorage.getItem("token"),
          },
        });
        
        if (response.ok) {
          this.showAlert("Reminder marked as done", "success");
          await this.fetchReminders();
        }
      } catch (error) {
        console.error("Error marking reminder as done:", error);
      }
    },

    async fetchAvailableCaregivers() {
      try {
        const response = await fetch("/api/v1/user/search-caregivers", {
          headers: {
            Authorization: "Bearer " + sessionStorage.getItem("token"),
          },
        });
        const data = await response.json();
        this.availableCaregivers = data || [];
      } catch (error) {
        console.error("Error fetching available caregivers:", error);
      }
    },

    async sendCaregiverInvitation(caregiverId) {
      try {
        const response = await fetch("/api/v1/relationship/invite", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + sessionStorage.getItem("token"),
          },
          body: JSON.stringify({
            to_user_id: caregiverId,
            relation_type: "caregiver"
          }),
        });

        const data = await response.json();
        if (response.ok) {
          this.showAlert("Invitation sent successfully!", "success");
          await this.fetchAvailableCaregivers(); // Refresh the list
        } else {
          this.showAlert(data.error || "Error sending invitation", "error");
        }
      } catch (error) {
        console.error("Error sending invitation:", error);
        this.showAlert("Error sending invitation", "error");
      }
    },

    async checkPendingInvitations() {
      try {
        const response = await fetch("/api/v1/relationship/invitations", {
          headers: {
            Authorization: `Bearer ${sessionStorage.getItem("token")}`
          }
        });
        if (response.ok) {
          const invitations = await response.json();
          this.pendingInvitations = invitations;
        }
      } catch (error) {
        console.error("Error checking invitations:", error);
      }
    },

    async respondToInvitation(inviteId, action) {
      try {
        const response = await fetch(`/api/v1/relationship/respond/${inviteId}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${sessionStorage.getItem("token")}`
          },
          body: JSON.stringify({ action })
        });

        if (response.ok) {
          this.showAlert(`Invitation ${action}ed successfully!`, "success");
          await this.checkPendingInvitations();
          await this.fetchDashboardData(); // Refresh relationships
        }
      } catch (error) {
        console.error("Error responding to invitation:", error);
      }
    },

    performSearch() {
      if (!this.searchQuery.trim()) return;
      
      // Filter through various data based on search query
      const query = this.searchQuery.toLowerCase();
      const results = {
        medications: this.medications.filter(med => 
          med.name.toLowerCase().includes(query) || 
          med.purpose.toLowerCase().includes(query)
        ),
        events: this.events.filter(event => 
          event.title.toLowerCase().includes(query) || 
          event.description.toLowerCase().includes(query)
        ),
        appointments: this.appointments.filter(appt => 
          appt.title.toLowerCase().includes(query) || 
          appt.description.toLowerCase().includes(query)
        ),
        reminders: this.reminders.filter(reminder => 
          reminder.title.toLowerCase().includes(query) || 
          reminder.message.toLowerCase().includes(query)
        )
      };
      
      console.log("Search results:", results);
      this.showAlert(`Found ${Object.values(results).flat().length} results for "${this.searchQuery}"`, "info");
    },

    goToExplore() {
      this.$router.push("/senior/explore");
    },

    goToTutorial() {
      this.$router.push("/senior/tutorial");
    },

    openSettings() {
      this.$router.push("/senior/settings");
    },

    async startVoiceAssist() {
      // Directly open the full voice assistant interface
      const url = "/voice-assistant";
      
      // Check if the route is accessible before opening
      try {
        const testResponse = await fetch(url, { method: 'HEAD' });
        if (testResponse.ok) {
          window.open(url, "_blank");
        } else {
          this.showAlert("Voice assistant is currently unavailable. Please try again later.", "error");
        }
      } catch (error) {
        console.error("Error checking voice assistant availability:", error);
        this.showAlert("Unable to access voice assistant. Please check your connection.", "error");
      }
    },

    getMedicationGradient(index) {
      const gradients = [
        'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
        'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
        'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
        'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
        'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)'
      ];
      return gradients[index % gradients.length];
    },

    getMedicationColor(index) {
      const colors = ['#667eea', '#f093fb', '#4facfe', '#43e97b', '#fa709a', '#a8edea'];
      return colors[index % colors.length];
    },

    makeCall() {
      this.$router.push("/senior/call-scheduler");
    },

    async triggerEmergency() {
      try {
        const response = await fetch("/api/v1/emergency/", {
          method: "POST",
          headers: {
            Authorization: "Bearer " + sessionStorage.getItem("token"),
          },
        });
        const data = await response.json();
        
        if (data.jitsi_url) {
          window.open(data.jitsi_url, "_blank");
          this.showAlert("Emergency call initiated!", "success");
        } else {
          this.showAlert("Error initiating emergency call", "error");
        }
      } catch (error) {
        console.error("Error triggering emergency:", error);
        this.showAlert("Error initiating emergency call", "error");
      }
    },

    viewMessages() {
      // Navigate to the Messages page instead of showing modal
      this.$router.push('/messages');
    },

    playAlarmSound() {
      // Play alarm sound for high-priority caregiver alerts
      try {
        const audio = new Audio('/static/sounds/alarm.mp3');
        audio.volume = 0.8;
        audio.play().catch(e => {
          console.log('Audio play failed:', e);
          // Fallback: use Web Audio API beep
          this.playBeepSound();
        });
      } catch (error) {
        console.log('Audio creation failed:', error);
        this.playBeepSound();
      }
    },

    playBeepSound() {
      // Fallback beep sound using Web Audio API
      try {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.value = 800;
        oscillator.type = 'sine';
        
        gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 1);
        
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 1);
      } catch (error) {
        console.log('Web Audio API not supported:', error);
      }
    },

    viewEvents() {
      this.showEventsModal = true;
    },

    goToMedications() {
      this.showMedicationsModal = true;
    },

    goToDailyActivities() {
      this.$router.push('/daily-activities');
    },

    setupWebSocket() {
      if (typeof socket !== 'undefined') {
        socket.on("reminder_notification", (data) => {
          this.reminders.push(data);
          this.showAlert(data.message, "info");
        });
        
        socket.on("emergency_alert", (data) => {
          const confirmed = confirm(`Emergency from ${data.senior_name}! Join the call?`);
          if (confirmed && data.jitsi_url) {
            window.open(data.jitsi_url, "_blank");
          }
        });
      }
    },

    async checkMissedActivities() {
      try {
        const response = await fetch("/api/v1/reminders/check-missed", {
          method: "POST",
          headers: {
            Authorization: "Bearer " + sessionStorage.getItem("token"),
          },
        });
        
        if (response.ok) {
          const data = await response.json();
          if (data.missed_count > 0) {
            console.log(`Found ${data.missed_count} missed activities`);
            // Refresh system messages to get the latest missed activity alerts
            await this.fetchSystemMessages();
          }
        }
      } catch (error) {
        console.error("Error checking missed activities:", error);
      }
    },

    async markMessageAsRead(messageId) {
      try {
        const response = await fetch(`/api/v1/user/messages/${messageId}/read`, {
          method: "POST",
          headers: {
            Authorization: "Bearer " + sessionStorage.getItem("token"),
          },
        });
        
        if (response.ok) {
          // Update the message in the local array
          const message = this.systemMessages.find(msg => msg.id === messageId);
          if (message) {
            message.is_read = true;
          }
          this.showAlert("Message marked as read!", "success");
        } else {
          this.showAlert("Error marking message as read", "error");
        }
      } catch (error) {
        console.error("Error marking message as read:", error);
        this.showAlert("Error marking message as read", "error");
      }
    },

    showAlert(message, type = "info") {
      // Simple alert implementation - you can replace with a more sophisticated notification system
      const alertTypes = {
        success: "✅",
        error: "❌", 
        info: "ℹ️",
        warning: "⚠️"
      };
      alert(`${alertTypes[type] || "ℹ️"} ${message}`);
    },

    closeModal(modalName) {
      this[modalName] = false;
    },

    formatDate(dateString) {
      return new Date(dateString).toLocaleDateString();
    },

    formatTime(timeString) {
      return new Date(`2000-01-01T${timeString}`).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
    }
  },
  
  template: `
    <div>
      <div class="app-bg" style="min-height: 100vh; width: 100%; background: linear-gradient(120deg, var(--app-primary-color, #a1c4fd) 0%, var(--app-secondary-color, #c2e9fb) 100%); padding: 40px 0; font-size: var(--app-font-size, 16px); opacity: var(--app-brightness, 1.0);">
        <div class="container text-center" style="background: rgba(255, 255, 255, 0.2); border-radius: 20px; backdrop-filter: blur(15px); border: 1px solid rgba(255, 255, 255, 0.3); box-shadow: 0 10px 30px rgba(0,0,0,0.15); padding: 30px;">
          
          <!-- Profile Header -->
          <div class="bg-light p-4 rounded shadow-sm border">
            <div class="d-flex">
              <div class="me-4">
                <img :src="user.profile_pic || '/static/profile-placeholder.png'" class="rounded-circle border border-3 border-white shadow" width="100" height="100" alt="Profile">
              </div>
              <div class="flex-grow-1 d-flex flex-column justify-content-center align-items-center text-center">
                <h3 class="font-weight-bold text-dark mb-3">Welcome, {{ user.username }}</h3>
                <div class="small text-muted mb-2">
                  <span v-if="caregivers.length">{{ caregivers.length }} Caregiver(s)</span>
                  <span v-if="caregivers.length && familyMembers.length"> • </span>
                  <span v-if="familyMembers.length">{{ familyMembers.length }} Family Member(s)</span>
                </div>
              </div>
            </div>
            
            <!-- Action Buttons + Alerts -->
            <div class="d-flex justify-content-center align-items-center mb-3" style="gap: 18px;">
              <button class="btn btn-sm" :disabled="loadingStates.profile"
                      style="background: linear-gradient(45deg, #6c757d, #495057); color: white; border: none; box-shadow: 0 2px 4px rgba(0,0,0,0.2); padding: 10px 20px; min-width: 130px; transition: all 0.3s ease;"
                      @click="showEditProfile = true">
                <span v-if="loadingStates.profile" class="spinner-border spinner-border-sm me-1"></span>
                <i v-else class="fa fa-edit me-1"></i> 
                {{ loadingStates.profile ? 'Loading...' : 'Edit Profile' }}
              </button>
              <button class="btn btn-sm"
                      style="background: linear-gradient(45deg, #17a2b8, #138496); color: white; border: none; box-shadow: 0 2px 4px rgba(0,0,0,0.2); padding: 10px 20px; min-width: 130px; transition: all 0.3s ease;"
                      @click="openSettings">
                <i class="fa fa-cog me-1"></i> Settings
                <span v-if="pendingInvitations.length > 0" class="badge bg-danger ms-1">{{ pendingInvitations.length }}</span>
              </button>
              <button class="btn btn-sm position-relative" @click="$router.push('/senior/alerts')"
                      style="background: linear-gradient(45deg, #ffc107, #ff9800); color: white; border: none; box-shadow: 0 2px 4px rgba(0,0,0,0.2); padding: 10px 20px; min-width: 130px; transition: all 0.3s ease;">
                <i class="fa fa-bell me-1"></i> Alerts
              </button>
            </div>
            
            <!-- Search Bar -->
            <div class="mt-3 d-flex justify-content-center align-items-center">
              <input type="text" class="form-control w-25 me-2" placeholder="Search medications, events, appointments..." v-model="searchQuery" @keyup.enter="performSearch">
              <button class="btn rounded-pill" @click="performSearch"
                      style="background: linear-gradient(45deg, #007bff, #0056b3); color: white; border: none; padding: 10px 20px; box-shadow: 0 2px 4px rgba(0,0,0,0.2); transition: all 0.3s ease;">
                <i class="fa fa-search me-1"></i> Search
              </button>
            </div>
          </div>

          <!-- High Priority Caregiver Alert Banner (only for urgent caregiver alerts with sound alarms) -->
          <div v-if="hasUrgentAlerts" class="mt-4 mb-4">
            <div class="alert alert-danger border-0 shadow" 
                 style="background: linear-gradient(135deg, #dc3545, #c82333); border-radius: 15px; animation: pulse 2s infinite;">
              <div class="d-flex align-items-center">
                <div class="me-3">
                  <i class="fas fa-exclamation-triangle fa-2x text-white"></i>
                </div>
                <div class="flex-grow-1 text-white">
                  <h5 class="mb-1 fw-bold">
                    <i class="fas fa-bell me-2"></i>🚨 Urgent Caregiver Alert!
                  </h5>
                  <p class="mb-2">You have {{ highPriorityCaregiverAlerts.length }} urgent alert(s) from your caregiver that need immediate attention.</p>
                  <div class="d-flex flex-wrap gap-2">
                    <button class="btn btn-light btn-sm" @click="$router.push('/alerts')">
                      <i class="fas fa-eye me-1"></i>View Alerts
                    </button>
                    <button class="btn btn-outline-light btn-sm" @click="playAlarmSound()">
                      <i class="fas fa-volume-up me-1"></i>Play Sound
                    </button>
                  </div>
                </div>
                <div class="ms-2">
                  <button class="btn btn-sm btn-outline-light" @click="$router.push('/alerts')">
                    <i class="fas fa-arrow-right"></i>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- Main Action Buttons -->
          <div class="row mt-4 gx-3 gy-3 justify-content-center mb-4">
            <div class="col-6 col-md-3">
              <button class="btn w-100 py-4" @click="goToTutorial"
                      style="background: linear-gradient(45deg, #28a745, #20c997); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;">
                <i class="fa fa-graduation-cap d-block mb-2" style="font-size: 1.5em;"></i>
                App Tutorial
              </button>
            </div>
            
            <div class="col-6 col-md-3">
              <button class="btn w-100 py-4" @click="startVoiceAssist" :disabled="loadingStates.voice"
                      style="background: linear-gradient(45deg, #6f42c1, #563d7c); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;">
                <span v-if="loadingStates.voice" class="spinner-border spinner-border-sm d-block mb-2"></span>
                <i v-else class="fa fa-microphone d-block mb-2" style="font-size: 1.5em;"></i>
                AI Assistant
              </button>
            </div>
            
            <div class="col-6 col-md-3">
              <button class="btn w-100 py-4" @click="goToMedications"
                      style="background: linear-gradient(45deg, #fd7e14, #e8560e); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;">
                <i class="fa fa-pills d-block mb-2" style="font-size: 1.5em;"></i>
                Medications
                <span v-if="medications.length" class="badge bg-light text-dark ms-1">{{ medications.length }}</span>
              </button>
            </div>
            
            <div class="col-6 col-md-3">
              <button class="btn w-100 py-4" @click="goToDailyActivities"
                      style="background: linear-gradient(45deg, #20c997, #17a085); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;">
                <i class="fa fa-running d-block mb-2" style="font-size: 1.5em;"></i>
                Daily Activities
                <span v-if="reminders.length" class="badge bg-light text-dark ms-1">{{ reminders.length }}</span>
              </button>
            </div>
          </div>

          <!-- Second Row Buttons -->
          <div class="row gx-3 gy-3 justify-content-center">
            <div class="col-6 col-md-3">
              <button class="btn w-100 py-4" @click="makeCall"
                      style="background: linear-gradient(45deg, #007bff, #0056b3); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;">
                <i class="fa fa-phone d-block mb-2" style="font-size: 1.5em;"></i>
                Call
              </button>
            </div>
            
            <div class="col-6 col-md-3">
              <button class="btn w-100 py-4" @click="viewEvents"
                      style="background: linear-gradient(45deg, #e83e8c, #d21d72); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;">
                <i class="fa fa-calendar d-block mb-2" style="font-size: 1.5em;"></i>
                Events
                <span v-if="events.length || acceptedEvents.length" class="badge bg-light text-dark ms-1">{{ events.length + acceptedEvents.length }}</span>
              </button>
            </div>
            
            <div class="col-6 col-md-3">
              <button class="btn w-100 py-4" @click="$router.push('/messages')"
                      style="background: linear-gradient(45deg, #17a2b8, #138496); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;">
                <i class="fa fa-envelope d-block mb-2" style="font-size: 1.5em;"></i>
                Messages
                <span v-if="otherSystemMessages.length" class="badge bg-light text-dark ms-1">
                  {{ otherSystemMessages.length }}
                </span>
              </button>
            </div>
            
            <div class="col-6 col-md-3">
              <button class="btn w-100 py-4" @click="goToExplore"
                      style="background: linear-gradient(45deg, #6610f2, #520dc2); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;">
                <i class="fa fa-compass d-block mb-2" style="font-size: 1.5em;"></i>
                Explore
              </button>
            </div>
          </div>

          <!-- Emergency Button -->
          <div class="mt-4">
            <button class="btn btn-lg rounded-pill px-5 py-3" @click="triggerEmergency"
                    style="background: linear-gradient(45deg, #dc3545, #c82333); color: white; border: none; box-shadow: 0 4px 8px rgba(0,0,0,0.3); font-weight: bold; transition: all 0.3s ease; animation: pulse 2s infinite;">
              <i class="fa fa-exclamation-triangle me-2" style="font-size: 1.2em;"></i>
              Emergency Button
            </button>
          </div>

          <!-- Edit Profile Modal -->
          <div v-if="showEditProfile" class="modal fade show d-block" tabindex="-1" 
               style="background: linear-gradient(45deg, rgba(161,196,253,0.3), rgba(194,233,251,0.3), rgba(255,193,203,0.3), rgba(255,224,155,0.3)); 
                      backdrop-filter: blur(10px); 
                      animation: backgroundShift 8s ease-in-out infinite;"
               @click.self="showEditProfile = false">
            <div class="modal-dialog modal-dialog-centered modal-xl" style="max-height: 90vh; margin: 1.75rem auto; max-width: 900px; width: 90vw;">
              <div class="modal-content" 
                   style="background: linear-gradient(135deg, #667eea 0%, #764ba2 50%, #f093fb 100%); 
                          border-radius: 20px; 
                          border: 2px solid rgba(255,255,255,0.2); 
                          box-shadow: 0 20px 40px rgba(0,0,0,0.3), 0 0 20px rgba(255,255,255,0.1); 
                          max-height: 85vh; 
                          display: flex; 
                          flex-direction: column;
                          backdrop-filter: blur(20px);"
                   @click.stop>
                <div class="modal-header border-0" style="flex-shrink: 0; background: rgba(255,255,255,0.1); border-radius: 20px 20px 0 0;">
                  <h5 class="modal-title text-white fw-bold" style="text-shadow: 2px 2px 4px rgba(0,0,0,0.3);">
                    <i class="fas fa-user-edit me-2"></i>Edit Profile
                  </h5>
                  <button type="button" class="btn-close btn-close-white" @click="showEditProfile = false" aria-label="Close"
                          style="filter: drop-shadow(2px 2px 4px rgba(0,0,0,0.3));"></button>
                </div>
                <div class="modal-body" style="max-height: 60vh; overflow-y: auto; padding: 2rem; background: rgba(255,255,255,0.1); margin: 0.5rem; border-radius: 15px;">
                  <!-- Scroll hint -->
                  <div class="alert" role="alert" style="background: linear-gradient(45deg, rgba(255,255,255,0.2), rgba(255,255,255,0.1)); border: 2px solid rgba(255,255,255,0.3); color: white; border-radius: 15px;">
                    <i class="fas fa-info-circle me-2" style="color: #ffd700;"></i>
                    <small><strong>Tip:</strong> This form is scrollable. Scroll down to see all fields and the save button.</small>
                  </div>
                  <form id="edit-profile-form" @submit.prevent="updateProfile">
                    <!-- Profile Picture Section -->
                    <div class="mb-4 text-center">
                      <label class="form-label fw-semibold text-white" style="text-shadow: 1px 1px 2px rgba(0,0,0,0.5);">Profile Picture</label>
                      <div class="d-flex flex-column align-items-center">
                        <img :src="profilePicturePreview || user.profile_pic || '/static/profile-placeholder.png'" 
                             class="rounded-circle mb-3 border border-3 border-white shadow-lg" 
                             width="120" height="120" alt="Profile Preview"
                             style="box-shadow: 0 8px 20px rgba(0,0,0,0.3);">
                        <input type="file" @change="handleProfilePictureUpload" 
                               class="form-control" accept="image/*" 
                               style="max-width: 400px; background: rgba(255,255,255,0.9); border: 2px solid rgba(255,255,255,0.3); border-radius: 12px;">
                        <small class="text-white mt-1" style="text-shadow: 1px 1px 2px rgba(0,0,0,0.5);">Upload PNG, JPG, JPEG, or GIF files</small>
                      </div>
                    </div>

                    <!-- Two Column Layout for Form Fields -->
                    <div class="row">
                      <div class="col-md-6">
                        <div class="mb-3">
                          <label for="edit-username" class="form-label fw-semibold text-white" style="text-shadow: 1px 1px 2px rgba(0,0,0,0.5);">Username</label>
                          <input id="edit-username" type="text" v-model="user.username" class="form-control" required
                                 style="background: rgba(255,255,255,0.9); border: 2px solid rgba(255,255,255,0.3); border-radius: 12px; padding: 12px;">
                        </div>
                      </div>
                      <div class="col-md-6">
                        <div class="mb-3">
                          <label for="edit-email" class="form-label fw-semibold text-white" style="text-shadow: 1px 1px 2px rgba(0,0,0,0.5);">Email</label>
                          <input id="edit-email" type="email" v-model="user.email" class="form-control" required
                                 style="background: rgba(255,255,255,0.9); border: 2px solid rgba(255,255,255,0.3); border-radius: 12px; padding: 12px;">
                        </div>
                      </div>
                    </div>

                    <hr style="border-color: rgba(255,255,255,0.3); margin: 2rem 0;">
                    
                    <h6 class="mt-4 mb-3 fw-semibold text-white text-center" style="text-shadow: 1px 1px 2px rgba(0,0,0,0.5); font-size: 1.2rem;">Change Password (Optional)</h6>
                    
                    <div class="row">
                      <div class="col-md-6">
                        <div class="mb-3">
                          <label for="edit-old-password" class="form-label fw-semibold text-white" style="text-shadow: 1px 1px 2px rgba(0,0,0,0.5);">Old Password</label>
                          <input id="edit-old-password" type="password" v-model="passwordFields.old_password" class="form-control"
                                 style="background: rgba(255,255,255,0.9); border: 2px solid rgba(255,255,255,0.3); border-radius: 12px; padding: 12px;">
                        </div>
                      </div>
                      <div class="col-md-6">
                        <div class="mb-3">
                          <label for="edit-new-password" class="form-label fw-semibold text-white" style="text-shadow: 1px 1px 2px rgba(0,0,0,0.5);">New Password</label>
                          <input id="edit-new-password" type="password" v-model="passwordFields.new_password" class="form-control"
                                 style="background: rgba(255,255,255,0.9); border: 2px solid rgba(255,255,255,0.3); border-radius: 12px; padding: 12px;">
                        </div>
                      </div>
                    </div>

                    <div class="d-flex justify-content-end gap-3" style="padding: 1.5rem 2rem; background: rgba(255,255,255,0.1); margin: -2rem -2rem 0; border-radius: 0 0 15px 15px; flex-shrink: 0;">
                      <button type="submit" class="btn btn-success" :disabled="loadingStates.profile"
                              style="background: linear-gradient(45deg, #28a745, #20c997); 
                                     color: white; 
                                     border: 2px solid rgba(255,255,255,0.3); 
                                     border-radius: 15px; 
                                     padding: 12px 24px; 
                                     font-weight: 600; 
                                     text-transform: uppercase; 
                                     letter-spacing: 1px; 
                                     transition: all 0.3s ease;
                                     box-shadow: 0 4px 15px rgba(40,167,69,0.4);"
                              onmouseover="this.style.transform='translateY(-3px) scale(1.05)'; this.style.boxShadow='0 10px 25px rgba(40,167,69,0.6)'"
                              onmouseout="this.style.transform='translateY(0) scale(1)'; this.style.boxShadow='0 4px 15px rgba(40,167,69,0.4)'">
                        <span v-if="loadingStates.profile" class="spinner-border spinner-border-sm me-2"></span>
                        <i v-else class="fa fa-save me-2"></i> 
                        {{ loadingStates.profile ? 'Saving...' : 'Save Profile' }}
                      </button>
                      <button type="button" class="btn btn-secondary"
                              style="background: linear-gradient(45deg, #6c757d, #5a6268); 
                                     color: white; 
                                     border: 2px solid rgba(255,255,255,0.3); 
                                     border-radius: 15px; 
                                     padding: 12px 24px; 
                                     font-weight: 600; 
                                     text-transform: uppercase; 
                                     letter-spacing: 1px; 
                                     transition: all 0.3s ease;
                                     box-shadow: 0 4px 15px rgba(108,117,125,0.4);"
                              onmouseover="this.style.transform='translateY(-3px) scale(1.05)'; this.style.boxShadow='0 10px 25px rgba(108,117,125,0.6)'"
                              onmouseout="this.style.transform='translateY(0) scale(1)'; this.style.boxShadow='0 4px 15px rgba(108,117,125,0.4)'"
                              @click="showEditProfile = false">
                        <i class="fa fa-times me-2"></i> Cancel
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </div>

          <!-- Settings Modal -->
          <div v-if="showSettingsModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(248, 248, 248, 0.8); backdrop-filter: blur(6px);">
            <div class="modal-dialog modal-dialog-centered modal-xl">
              <div class="modal-content" style="background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%); border-radius: 16px; border: none;">
                <div class="modal-header border-0">
                  <h5 class="modal-title text-dark fw-bold">Settings & Invitations</h5>
                  <button type="button" class="btn-close" @click="showSettingsModal = false"></button>
                </div>
                <div class="modal-body">
                  <!-- Invite Management Component -->
                  <senior-invite-management @invitation-sent="fetchDashboardData" @invitation-updated="fetchDashboardData"></senior-invite-management>

                  <!-- Current Relationships -->
                  <div class="mb-4">
                    <h6 class="text-dark fw-bold mb-3">Current Relationships</h6>
                    
                    <!-- Caregivers -->
                    <div v-if="caregivers.length" class="mb-3">
                      <small class="text-muted fw-bold">CAREGIVERS</small>
                      <div v-for="caregiver in caregivers" :key="caregiver.id" class="card mb-1">
                        <div class="card-body p-2 d-flex align-items-center">
                          <img :src="caregiver.profile_pic" class="rounded-circle me-2" width="30" height="30">
                          <span>{{ caregiver.username }}</span>
                        </div>
                      </div>
                    </div>

                    <!-- Family Members -->
                    <div v-if="familyMembers.length" class="mb-3">
                      <small class="text-muted fw-bold">FAMILY MEMBERS</small>
                      <div v-for="family in familyMembers" :key="family.id" class="card mb-1">
                        <div class="card-body p-2 d-flex align-items-center">
                          <img :src="family.profile_pic" class="rounded-circle me-2" width="30" height="30">
                          <span>{{ family.username }}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Medications Modal -->
          <div v-if="showMedicationsModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(248, 248, 248, 0.8); backdrop-filter: blur(6px);">
            <div class="modal-dialog modal-dialog-centered modal-lg">
              <div class="modal-content" style="background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%); border-radius: 16px; border: none;">
                <div class="modal-header border-0">
                  <h5 class="modal-title text-dark fw-bold">My Medications</h5>
                  <button type="button" class="btn-close" @click="showMedicationsModal = false"></button>
                </div>
                <div class="modal-body">
                  <div v-if="loadingStates.medications" class="text-center py-4">
                    <div class="spinner-border text-primary"></div>
                    <p class="text-dark mt-2">Loading medications...</p>
                  </div>
                  
                  <div v-else-if="medications.length" class="row">
                    <div v-for="(med, index) in medications" :key="med.id" class="col-md-6 mb-3">
                      <div class="card h-100" :style="{background: getMedicationGradient(index)}">
                        <div class="card-body text-white">
                          <h6 class="card-title">{{ med.name }}</h6>
                          <p class="card-text small">{{ med.description }}</p>
                          <div class="small">
                            <div><strong>Purpose:</strong> {{ med.purpose }}</div>
                            <div><strong>Duration:</strong> {{ med.no_of_days }} days</div>
                            <div v-if="med.caregiver"><strong>Prescribed by:</strong> {{ med.caregiver.username }}</div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  <div v-else class="text-center py-4">
                    <i class="fa fa-pills fa-3x text-muted mb-3"></i>
                    <p class="text-muted">No medications found. Your caregiver can add medications for you.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Events Modal -->
          <div v-if="showEventsModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(248, 248, 248, 0.8); backdrop-filter: blur(6px);">
            <div class="modal-dialog modal-dialog-centered modal-lg">
              <div class="modal-content" style="background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%); border-radius: 16px; border: none;">
                <div class="modal-header border-0">
                  <h5 class="modal-title text-dark fw-bold">Events</h5>
                  <button type="button" class="btn-close" @click="showEventsModal = false"></button>
                </div>
                <div class="modal-body">
                  <!-- Available Events -->
                  <div v-if="events.length" class="mb-4">
                    <h6 class="text-dark fw-bold mb-3">Available Events</h6>
                    <div v-for="event in events" :key="event.id" class="card mb-2">
                      <div class="card-body">
                        <div class="d-flex justify-content-between align-items-start">
                          <div class="flex-grow-1">
                            <h6 class="card-title">{{ event.title }}</h6>
                            <p class="card-text small text-muted">{{ event.description }}</p>
                            <div class="small">
                              <div><i class="fa fa-calendar me-1"></i> {{ formatDate(event.timestamp) }}</div>
                              <div><i class="fa fa-clock me-1"></i> {{ new Date(event.timestamp).toLocaleTimeString() }}</div>
                              <div v-if="event.location"><i class="fa fa-map-marker me-1"></i> {{ event.location }}</div>
                              <div v-if="event.city"><i class="fa fa-city me-1"></i> {{ event.city }}</div>
                            </div>
                          </div>
                          <button class="btn btn-sm btn-primary" @click="acceptEvent(event.id)">
                            <i class="fa fa-check"></i> Accept
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <!-- Accepted Events -->
                  <div v-if="acceptedEvents.length">
                    <h6 class="text-dark fw-bold mb-3">My Accepted Events</h6>
                    <div v-for="event in acceptedEvents" :key="event.id" class="card mb-2 border-success">
                      <div class="card-body">
                        <div class="d-flex justify-content-between align-items-start">
                          <div class="flex-grow-1">
                            <h6 class="card-title text-success">{{ event.title }}</h6>
                            <p class="card-text small">{{ event.message }}</p>
                            <div class="small">
                              <div><i class="fa fa-calendar me-1"></i> {{ event.date }}</div>
                              <div><i class="fa fa-clock me-1"></i> {{ event.time }}</div>
                            </div>
                          </div>
                          <div>
                            <button class="btn btn-sm btn-success me-1" @click="markReminderDone(event.id)">
                              <i class="fa fa-check"></i> Done
                            </button>
                            <button class="btn btn-sm btn-outline-danger" @click="cancelEvent(event.id)">
                              <i class="fa fa-times"></i> Cancel
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div v-if="!events.length && !acceptedEvents.length" class="text-center py-4">
                    <i class="fa fa-calendar fa-3x text-muted mb-3"></i>
                    <p class="text-muted">No events available at the moment.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Messages Modal -->
          <div v-if="showMessagesModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(248, 248, 248, 0.8); backdrop-filter: blur(6px);">
            <div class="modal-dialog modal-dialog-centered modal-lg">
              <div class="modal-content" style="background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%); border-radius: 16px; border: none;">
                <div class="modal-header border-0">
                  <h5 class="modal-title text-dark fw-bold">System Messages & Alerts</h5>
                  <button type="button" class="btn-close" @click="showMessagesModal = false"></button>
                </div>
                <div class="modal-body">
                  <div v-if="loadingStates.messages" class="text-center py-4">
                    <div class="spinner-border text-primary"></div>
                    <p class="text-dark mt-2">Loading messages...</p>
                  </div>
                  
                  <div v-else style="max-height: 500px; overflow-y: auto;">
                    <!-- Missed Activity Alerts Section -->
                    <div v-if="missedActivityAlerts.length" class="mb-4">
                      <h6 class="text-danger fw-bold mb-3">
                        <i class="fas fa-exclamation-triangle me-2"></i>Missed Activity Alerts ({{ missedActivityAlerts.length }})
                      </h6>
                      <div v-for="alert in missedActivityAlerts" :key="'missed-' + alert.id" class="card mb-3 border-danger">
                        <div class="card-body p-3" style="background: linear-gradient(135deg, #fff5f5, #ffe6e6);">
                          <div class="d-flex justify-content-between align-items-start">
                            <div class="flex-grow-1">
                              <div class="d-flex align-items-center mb-2">
                                <i class="fas fa-exclamation-circle text-danger me-2"></i>
                                <span class="fw-bold text-danger">{{ alert.subject || 'Missed Activity' }}</span>
                                <span class="badge bg-danger ms-2">High Priority</span>
                              </div>
                              <div class="text-muted small mb-2" style="white-space: pre-line;">{{ alert.content }}</div>
                              <small class="text-muted">{{ formatDate(alert.timestamp) }}</small>
                            </div>
                          </div>
                          <div class="mt-3 d-flex gap-2">
                            <button class="btn btn-sm btn-primary" @click="$router.push('/senior/daily-activities')">
                              <i class="fas fa-tasks me-1"></i>View Activities
                            </button>
                            <button class="btn btn-sm btn-outline-secondary" @click="markMessageAsRead(alert.id)">
                              <i class="fas fa-check me-1"></i>Mark as Read
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    <!-- Other System Messages Section -->
                    <div v-if="otherSystemMessages.length">
                      <h6 class="text-primary fw-bold mb-3" v-if="missedActivityAlerts.length">
                        <i class="fas fa-info-circle me-2"></i>Other System Messages
                      </h6>
                      <div v-for="message in otherSystemMessages" :key="'other-' + message.id" class="card mb-2" :class="{'border-warning': !message.is_read}">
                        <div class="card-body p-3">
                          <div class="d-flex justify-content-between align-items-start">
                            <div class="flex-grow-1">
                              <p class="mb-1" style="white-space: pre-line;">{{ message.content }}</p>
                              <small class="text-muted">{{ formatDate(message.timestamp) }}</small>
                            </div>
                            <span v-if="!message.is_read" class="badge bg-warning text-dark">New</span>
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    <!-- No messages state -->
                    <div v-if="!missedActivityAlerts.length && !otherSystemMessages.length" class="text-center py-4">
                      <i class="fa fa-envelope fa-3x text-muted mb-3"></i>
                      <p class="text-muted">No system messages at the moment.</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Daily Summary Cards -->
          <div v-if="reminders.length || medications.length || systemMessages.length" class="row mt-4">
            <div class="col-12">
              <h5 class="text-dark fw-bold mb-3">Today's Summary</h5>
            </div>
            
            <!-- Reminders Card -->
            <div v-if="reminders.length" class="col-md-4 mb-3">
              <div class="card h-100" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);">
                <div class="card-body text-white">
                  <h6 class="card-title"><i class="fa fa-bell me-2"></i>Upcoming Reminders</h6>
                  <div class="small">
                    <div v-for="reminder in reminders.slice(0, 3)" :key="reminder.id" class="mb-1">
                      <strong>{{ reminder.time }}</strong> - {{ reminder.title }}
                    </div>
                    <div v-if="reminders.length > 3" class="text-white-50">
                      +{{ reminders.length - 3 }} more reminders
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Medications Card -->
            <div v-if="medications.length" class="col-md-4 mb-3">
              <div class="card h-100" style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);">
                <div class="card-body text-white">
                  <h6 class="card-title"><i class="fa fa-pills me-2"></i>Active Medications</h6>
                  <div class="small">
                    <div v-for="med in medications.slice(0, 3)" :key="med.id" class="mb-1">
                      {{ med.name }} - {{ med.no_of_days }} days
                    </div>
                    <div v-if="medications.length > 3" class="text-white-50">
                      +{{ medications.length - 3 }} more medications
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Alerts Card -->
            <div v-if="systemMessages.length" class="col-md-4 mb-3">
              <div class="card h-100" style="background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);">
                <div class="card-body text-white">
                  <h6 class="card-title"><i class="fa fa-exclamation-circle me-2"></i>Recent Alerts</h6>
                  <div class="small">
                    <div v-for="msg in systemMessages.slice(0, 2)" :key="msg.id" class="mb-1">
                      {{ msg.content.substring(0, 50) }}{{ msg.content.length > 50 ? '...' : '' }}
                    </div>
                    <div v-if="systemMessages.length > 2" class="text-white-50">
                      +{{ systemMessages.length - 2 }} more alerts
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
    
    <!-- CSS Animations -->
    <style>
      @keyframes pulse {
        0% {
          transform: scale(1);
          opacity: 1;
        }
        50% {
          transform: scale(1.05);
          opacity: 0.7;
        }
        100% {
          transform: scale(1);
          opacity: 1;
        }
      }
    </style>
  `,
});