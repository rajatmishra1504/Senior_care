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
      showCallingModal: false,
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
      
      // Calling feature data
      connectedContacts: [],
      loadingContacts: false,
      contactsLoadError: '',
      checkInBusy: false,
      checkInMessage: '',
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
    greeting() {
      const h = new Date().getHours();
      return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
    },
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
    formatTime12(hhmm) {
      if (!hhmm) return "";
      const [h, m] = String(hhmm).split(":").map(Number);
      return ((h % 12) || 12) + ":" + String(m).padStart(2, "0") + (h < 12 ? " AM" : " PM");
    },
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

    startVoiceAssist() {
      // Same window, like moving between screens in an app (new tabs confuse
      // seniors and don't exist inside the Android app)
      window.location.href = "/voice-assistant";
    },

    getMedicationGradient(index) {
      const gradients = [
        'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
        'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
        'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
        'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
        'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)',
        'linear-gradient(135deg, #ff9a56 0%, #ffad56 100%)',
        'linear-gradient(135deg, #cd84f1 0%, #c471ed 100%)',
        'linear-gradient(135deg, #48c6ef 0%, #6f86d6 100%)',
        'linear-gradient(135deg, #feada6 0%, #f5efef 100%)'
      ];
      return gradients[index % gradients.length];
    },

    getMedicationColor(index) {
      const colors = ['#667eea', '#f093fb', '#4facfe', '#43e97b', '#fa709a', '#a8edea', '#ff9a56', '#cd84f1', '#48c6ef', '#feada6'];
      return colors[index % colors.length];
    },

    getMedicationIcon(purpose) {
      const iconMap = {
        'pain': 'fa-first-aid',
        'fever': 'fa-thermometer-half',
        'heart': 'fa-heartbeat',
        'blood pressure': 'fa-tint',
        'diabetes': 'fa-syringe',
        'infection': 'fa-shield-alt',
        'vitamin': 'fa-seedling',
        'supplement': 'fa-plus-circle',
        'allergy': 'fa-exclamation-triangle',
        'cold': 'fa-snowflake',
        'default': 'fa-pills'
      };
      
      const purposeLower = (purpose || '').toLowerCase();
      for (const [key, icon] of Object.entries(iconMap)) {
        if (purposeLower.includes(key)) {
          return icon;
        }
      }
      return iconMap.default;
    },

    getDosageInfo(medication) {
      // Extract dosage information from description
      const desc = medication.description || '';
      const dosagePattern = /(\d+\s*(?:mg|ml|tablet|capsule|pill))/i;
      const timingPattern = /(daily|twice|thrice|morning|evening|night|before|after|with|meal)/gi;
      
      const dosageMatch = desc.match(dosagePattern);
      const timingMatches = desc.match(timingPattern);
      
      return {
        dosage: dosageMatch ? dosageMatch[0] : 'As prescribed',
        timing: timingMatches ? timingMatches.join(', ') : 'Follow instructions'
      };
    },

    getMedicationStatus(medication) {
      // Determine medication status based on remaining days
      const remainingDays = medication.no_of_days || 0;
      if (remainingDays <= 0) return { status: 'completed', color: '#28a745', text: 'Done' };
      if (remainingDays <= 3) return { status: 'ending', color: '#ffc107', text: `${remainingDays}d left` };
      return { status: 'active', color: '#007bff', text: `${remainingDays}d left` };
    },

    checkMedicationInteractions(medication) {
      // Basic medication interaction checking
      const interactions = [];
      const medName = medication.name.toLowerCase();
      
      // Check against other medications for potential interactions
      this.medications.forEach(otherMed => {
        if (otherMed.id !== medication.id) {
          const otherName = otherMed.name.toLowerCase();
          
          // Basic interaction patterns (this would be more sophisticated in a real system)
          if ((medName.includes('warfarin') && otherName.includes('aspirin')) ||
              (medName.includes('metformin') && otherName.includes('alcohol')) ||
              (medName.includes('digoxin') && otherName.includes('quinidine'))) {
            interactions.push({
              medication: otherMed.name,
              severity: 'moderate',
              description: 'Potential interaction detected'
            });
          }
        }
      });
      
      return interactions;
    },

    getMedicationPriority(medication) {
      // Determine medication priority based on purpose and timing
      const purpose = (medication.purpose || '').toLowerCase();
      const urgentKeywords = ['heart', 'blood pressure', 'diabetes', 'emergency'];
      const isUrgent = urgentKeywords.some(keyword => purpose.includes(keyword));
      
      if (isUrgent) return { priority: 'high', color: '#dc3545', text: 'High Priority' };
      if (purpose.includes('pain') || purpose.includes('fever')) return { priority: 'medium', color: '#ffc107', text: 'Medium Priority' };
      return { priority: 'normal', color: '#6c757d', text: 'Normal' };
    },

    formatMedicationSchedule(medication) {
      // Extract schedule information from description
      const desc = medication.description || '';
      const schedulePatterns = {
        'morning': '🌅 Morning',
        'afternoon': '☀️ Afternoon', 
        'evening': '🌅 Evening',
        'night': '🌙 Night',
        'before meal': '🍽️ Before meals',
        'after meal': '🍽️ After meals',
        'with food': '🍽️ With food',
        'empty stomach': '⭕ Empty stomach',
        'twice daily': '2️⃣ Twice daily',
        'thrice daily': '3️⃣ Three times daily',
        'once daily': '1️⃣ Once daily'
      };
      
      for (const [pattern, display] of Object.entries(schedulePatterns)) {
        if (desc.toLowerCase().includes(pattern)) {
          return display;
        }
      }
      
      return '📋 Follow instructions';
    },

    makeCall() {
      this.showCallingModal = true;
      this.loadConnectedContacts();
    },

    async loadConnectedContacts() {
      this.loadingContacts = true;
      this.contactsLoadError = '';
      this.connectedContacts = [];
      try {
        const response = await fetch('/api/v1/emergency/contacts', {
          headers: { Authorization: 'Bearer ' + sessionStorage.getItem('token') }
        });
        if (!response.ok) throw new Error('Contacts request failed (HTTP ' + response.status + ')');
        const data = await response.json();
        if (!Array.isArray(data.contacts)) throw new Error('Unexpected contacts response');
        this.connectedContacts = data.contacts;
      } catch (error) {
        console.error('Error loading contacts:', error);
        this.contactsLoadError = 'Could not load your care team. Check your connection and try again.';
      } finally {
        this.loadingContacts = false;
      }
    },

    callContact(contact, type = 'video') {
      // Generate a unique room for this call
      const timestamp = Date.now();
      const roomName = `call-${contact.id}-${timestamp}`;
      const jitsiUrl = `https://meet.jit.si/${roomName}`;
      
      // Show success message
      this.showAlert(`Initiating ${type} call with ${contact.name}...`, 'info');
      
      // Open the call in a new window
      window.open(jitsiUrl, '_blank');
      
      // Close the modal
      this.showCallingModal = false;
    },

    initiateCallWith(contact) {
      this.callContact(contact, 'video');
    },

    openCallScheduler() {
      this.showCallingModal = false;
      this.$router.push('/senior/call-scheduler');
    },

    openDemoCall() {
      this.showCallingModal = false;
      window.open('/calling-demo', '_blank');
    },

    async sendWellnessCheckIn(status) {
      if (this.checkInBusy || !window.confirm("Share this check-in with your connected caregivers and family?")) return;
      this.checkInBusy = true;
      this.checkInMessage = "";
      try {
        const res = await fetch("/api/v1/wellness/check-in", {
          method: "POST",
          headers: { Authorization: "Bearer " + sessionStorage.getItem("token"), "Content-Type": "application/json" },
          body: JSON.stringify({ status: status, share: true })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Check-in could not be saved.");
        this.checkInMessage = "Check-in saved for " + data.alerts_saved + " care team member(s). Receipt is not confirmed.";
      } catch (e) {
        this.checkInMessage = e.message || "Could not send check-in. Try again.";
      } finally { this.checkInBusy = false; }
    },

    async triggerEmergency() {
      if (!window.confirm("Send an in-app emergency alert? If you need urgent help, call local emergency services directly.")) return;
      try {
        // Share location with family if the phone allows it (waits at most ~5s)
        const shareLocation = window.confirm("Include your current location with this alert?");
        const location = shareLocation && window.saathiGetLocation ? await window.saathiGetLocation(5000) : null;
        const response = await fetch("/api/v1/emergency/", {
          method: "POST",
          headers: {
            Authorization: "Bearer " + sessionStorage.getItem("token"),
            "Content-Type": "application/json",
          },
          body: JSON.stringify(location ? { location: location } : {}),
        });
        const data = await response.json();
        
        if (response.ok && data.jitsi_url) {
          window.open(data.jitsi_url, "_blank");
          const count = data.related_users_notified || 0;
          this.showAlert(count ? count + " in-app alerts saved. Receipt is not confirmed. Call local emergency services if urgent." : "No care team recipients. Call local emergency services if urgent.", count ? "info" : "error");
        } else {
          this.showAlert("Could not send emergency alert. Call local emergency services if urgent.", "error");
        }
      } catch (error) {
        console.error("Error triggering emergency:", error);
        this.showAlert("Could not send emergency alert. Call local emergency services if urgent.", "error");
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
      this.$router.push('/events');
    },

    goToMedications() {
      this.showMedicationsModal = true;
    },

    goToCalling() {
      this.showCallingModal = true;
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
      <div class="app-bg s-page">
        <div>
          
          <!-- Greeting -->
          <section class="d-flex align-items-center justify-content-between flex-wrap" style="gap: 12px;">
            <div class="s-hello">
              <img :src="user.profile_pic || '/static/profile-placeholder.png'" class="s-avatar" alt="">
              <div>
                <div class="small text-muted">{{ greeting }}</div>
                <h1>{{ user.username || '...' }}</h1>
                <p class="small text-muted" v-if="caregivers.length || familyMembers.length">
                  <i class="fas fa-user-group mr-1"></i>
                  <span v-if="familyMembers.length">{{ familyMembers.length }} family</span>
                  <span v-if="caregivers.length && familyMembers.length"> · </span>
                  <span v-if="caregivers.length">{{ caregivers.length }} caregiver{{ caregivers.length > 1 ? 's' : '' }}</span>
                </p>
              </div>
            </div>
            <div class="d-flex" style="gap: 8px;">
              <button class="s-icon-btn position-relative" @click="$router.push('/senior/alerts')" aria-label="Alerts" title="Alerts">
                <i class="fas fa-bell"></i>
                <span v-if="hasUrgentAlerts" class="position-absolute" style="top:8px;right:9px;width:9px;height:9px;border-radius:50%;background:var(--s-danger);"></span>
              </button>
              <button class="s-icon-btn" @click="showEditProfile = true" :disabled="loadingStates.profile" aria-label="Edit profile" title="Edit profile">
                <i class="fas fa-user-pen"></i>
              </button>
              <button class="s-icon-btn position-relative" @click="openSettings" aria-label="Settings" title="Settings">
                <i class="fas fa-gear"></i>
                <span v-if="pendingInvitations.length > 0" class="badge badge-danger position-absolute" style="top:-6px;right:-6px;">{{ pendingInvitations.length }}</span>
              </button>
            </div>
          </section>

          <!-- Urgent caregiver alert -->
          <div v-if="hasUrgentAlerts" class="alert alert-danger d-flex align-items-center mt-4 mb-0" role="alert" style="gap: 12px;">
            <i class="fas fa-triangle-exclamation fa-lg"></i>
            <div class="flex-grow-1">
              <strong>Your caregiver needs your attention</strong>
              <div class="small">{{ highPriorityCaregiverAlerts.length }} urgent alert{{ highPriorityCaregiverAlerts.length > 1 ? 's' : '' }}</div>
            </div>
            <button class="btn btn-danger btn-sm" @click="$router.push('/alerts')">View</button>
          </div>

          <!-- Emergency -->
          <button class="s-sos mt-4" @click="triggerEmergency" aria-label="Emergency: alert my family now">
            <span class="s-sos-icon"><i class="fas fa-phone-volume"></i></span>
            <div class="flex-grow-1">
              <strong>Emergency</strong>
              <span>Requests help from your care team; optional location sharing</span>
            </div>
            <i class="fas fa-chevron-right"></i>
          </button>

          <section class="s-card mt-4 p-3" aria-labelledby="wellness-check-in-heading">
            <h2 id="wellness-check-in-heading" class="h4">Daily check-in</h2>
            <p>Let your family and caregivers know how you are doing. This is not an emergency alert or monitored health service.</p>
            <button @click="sendWellnessCheckIn('well')" :disabled="checkInBusy" class="btn btn-outline-primary btn-lg btn-block mb-2">I'm doing well</button>
            <button @click="sendWellnessCheckIn('call')" :disabled="checkInBusy" class="btn btn-outline-secondary btn-lg btn-block">Please call me</button>
            <p v-if="checkInMessage" role="status" class="mt-3 mb-0">{{ checkInMessage }}</p>
          </section>

          <!-- Today -->
          <h2 class="s-section-title"><i class="fas fa-sun text-muted"></i>Coming up today</h2>
          <div class="s-card" style="padding: 8px;">
            <div v-if="!reminders.length" class="d-flex align-items-center p-3" style="gap: 12px;">
              <span class="s-tile-icon s-tone-green"><i class="fas fa-check"></i></span>
              <div><strong>All done for now</strong><div class="small text-muted">No more reminders today.</div></div>
            </div>
            <div v-for="r in reminders.slice(0, 4)" :key="r.id" class="d-flex align-items-center p-2" style="gap: 12px; border-bottom: 1px solid var(--s-border);">
              <span class="s-tile-icon s-tone-teal"><i class="fas fa-clock"></i></span>
              <div class="flex-grow-1" style="min-width: 0;">
                <strong class="d-block text-truncate">{{ r.title }}</strong>
                <div class="small text-muted">{{ formatTime12(r.time) }}</div>
              </div>
              <button class="btn btn-outline-primary btn-sm" @click="markReminderDone(r.id)">
                <i class="fas fa-check"></i>Done
              </button>
            </div>
            <button v-if="reminders.length > 4" class="btn btn-link btn-block" @click="goToDailyActivities">See all {{ reminders.length }}</button>
          </div>

          <!-- Actions -->
          <h2 class="s-section-title">Everything else</h2>
          <div class="s-grid s-grid-4">
            <button class="s-tile" @click="startVoiceAssist" :disabled="loadingStates.voice">
              <span class="s-tile-icon s-tone-teal"><i class="fas fa-microphone"></i></span>
              Talk to Saathi
              <span class="s-tile-sub">Ask or set a reminder</span>
            </button>
            <button class="s-tile" @click="goToMedications">
              <span class="s-tile-icon s-tone-blue"><i class="fas fa-pills"></i></span>
              Medicines
              <span class="s-tile-sub" v-if="medications.length">{{ medications.filter(m => getMedicationStatus(m).status === 'active').length }} active</span>
              <span class="s-tile-sub" v-else>None yet</span>
            </button>
            <button class="s-tile" @click="goToDailyActivities">
              <span class="s-tile-icon s-tone-green"><i class="fas fa-person-walking"></i></span>
              Daily activities
              <span class="s-tile-sub">{{ reminders.length }} left today</span>
            </button>
            <button class="s-tile" @click="makeCall">
              <span class="s-tile-icon s-tone-blue"><i class="fas fa-video"></i></span>
              Call family
              <span class="s-tile-sub">Video call</span>
            </button>
            <button class="s-tile" @click="$router.push('/messages')">
              <span class="s-tile-icon s-tone-amber"><i class="fas fa-comment-dots"></i></span>
              Messages
              <span class="s-tile-sub" v-if="otherSystemMessages.length">{{ otherSystemMessages.length }} new</span>
              <span class="s-tile-sub" v-else>Family &amp; caregivers</span>
            </button>
            <button class="s-tile" @click="viewEvents">
              <span class="s-tile-icon s-tone-red"><i class="fas fa-calendar-days"></i></span>
              Events
              <span class="s-tile-sub" v-if="events.length || acceptedEvents.length">{{ events.length + acceptedEvents.length }} upcoming</span>
              <span class="s-tile-sub" v-else>Nearby events</span>
            </button>
            <router-link to="/senior/prescriptions" class="s-tile">
              <span class="s-tile-icon s-tone-blue"><i class="fas fa-file-medical"></i></span>
              Prescription notes
              <span class="s-tile-sub">Scan and review text</span>
            </router-link>
            <router-link to="/senior/health-journal" class="s-tile">
              <span class="s-tile-icon s-tone-teal"><i class="fas fa-heartbeat"></i></span>
              My health journal
              <span class="s-tile-sub">Record and review readings</span>
            </router-link>
            <router-link to="/nearby-help" class="s-tile">
              <span class="s-tile-icon s-tone-red"><i class="fas fa-hospital"></i></span>
              Nearby help
              <span class="s-tile-sub">Hospitals, doctors</span>
            </router-link>
            <button class="s-tile" @click="goToExplore">
              <span class="s-tile-icon s-tone-gray"><i class="fas fa-compass"></i></span>
              Explore
              <span class="s-tile-sub">News, weather, tips</span>
            </button>
          </div>

          <!-- Search -->
          <form class="d-flex mt-4" style="gap: 8px;" @submit.prevent="performSearch">
            <label for="dash-search" class="sr-only">Search</label>
            <div class="s-input-icon flex-grow-1">
              <i class="fas fa-magnifying-glass"></i>
              <input id="dash-search" type="search" class="form-control" placeholder="Search medicines, events, appointments" v-model="searchQuery">
            </div>
            <button class="btn btn-outline-secondary" type="submit">Search</button>
          </form>
          <button class="btn btn-link mt-2" @click="goToTutorial"><i class="fas fa-graduation-cap"></i>How to use Saathi</button>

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

          <!-- Enhanced Medications Modal -->
          <div v-if="showMedicationsModal" class="modal fade show d-block" tabindex="-1" 
               style="background: linear-gradient(45deg, rgba(161,196,253,0.4), rgba(194,233,251,0.4), rgba(255,193,203,0.4)); 
                      backdrop-filter: blur(15px); 
                      animation: backgroundShift 10s ease-in-out infinite;"
               @click.self="showMedicationsModal = false">
            <div class="modal-dialog modal-dialog-centered modal-xl" style="max-height: 95vh; margin: 1rem auto; max-width: 1200px; width: 95vw;">
              <div class="modal-content" 
                   style="background: linear-gradient(135deg, #667eea 0%, #764ba2 50%, #f093fb 100%); 
                          border-radius: 25px; 
                          border: 3px solid rgba(255,255,255,0.3); 
                          box-shadow: 0 25px 50px rgba(0,0,0,0.4), 0 0 30px rgba(255,255,255,0.1); 
                          max-height: 90vh; 
                          display: flex; 
                          flex-direction: column;
                          backdrop-filter: blur(20px);
                          overflow: hidden;"
                   @click.stop>
                <!-- Enhanced Header -->
                <div class="modal-header border-0" style="flex-shrink: 0; background: linear-gradient(135deg, rgba(255,255,255,0.2), rgba(255,255,255,0.1)); border-radius: 25px 25px 0 0; padding: 1.5rem 2rem;">
                  <div class="d-flex align-items-center">
                    <div class="me-3" style="background: rgba(255,255,255,0.3); padding: 12px; border-radius: 15px; backdrop-filter: blur(10px);">
                      <i class="fas fa-pills" style="font-size: 1.8rem; color: white; text-shadow: 2px 2px 4px rgba(0,0,0,0.3);"></i>
                    </div>
                    <div>
                      <h4 class="modal-title text-white fw-bold mb-1" style="text-shadow: 2px 2px 4px rgba(0,0,0,0.4); font-size: 1.8rem;">
                        My Medications
                      </h4>
                      <p class="text-white-50 mb-0" style="font-size: 0.95rem; text-shadow: 1px 1px 2px rgba(0,0,0,0.3);">
                        <i class="fas fa-info-circle me-1"></i>
                        Track your prescribed medications and dosages
                      </p>
                    </div>
                  </div>
                  <button type="button" class="btn-close btn-close-white" @click="showMedicationsModal = false" aria-label="Close"
                          style="filter: drop-shadow(2px 2px 4px rgba(0,0,0,0.3)); transform: scale(1.2);"></button>
                </div>
                
                <!-- Enhanced Body -->
                <div class="modal-body" style="flex: 1; overflow-y: auto; padding: 0; background: rgba(255,255,255,0.05);">
                  <!-- Loading State -->
                  <div v-if="loadingStates.medications" class="text-center py-5" style="padding: 3rem;">
                    <div class="spinner-border text-white" style="width: 3rem; height: 3rem; border-width: 4px;"></div>
                    <p class="text-white mt-3 fw-bold" style="font-size: 1.1rem; text-shadow: 1px 1px 2px rgba(0,0,0,0.3);">
                      Loading your medications...
                    </p>
                  </div>
                  
                  <!-- Medications Grid -->
                  <div v-else-if="medications.length" style="padding: 2rem;">
                    <!-- Summary Stats -->
                    <div class="row mb-4">
                      <div class="col-md-4 mb-3">
                        <div class="card border-0" style="background: linear-gradient(135deg, rgba(255,255,255,0.2), rgba(255,255,255,0.1)); backdrop-filter: blur(10px); border-radius: 20px;">
                          <div class="card-body text-center text-white py-3">
                            <i class="fas fa-capsules fa-2x mb-2" style="color: #4facfe;"></i>
                            <h5 class="fw-bold mb-1">{{ medications.length }}</h5>
                            <small style="text-shadow: 1px 1px 2px rgba(0,0,0,0.3);">Total Medications</small>
                          </div>
                        </div>
                      </div>
                      <div class="col-md-4 mb-3">
                        <div class="card border-0" style="background: linear-gradient(135deg, rgba(255,255,255,0.2), rgba(255,255,255,0.1)); backdrop-filter: blur(10px); border-radius: 20px;">
                          <div class="card-body text-center text-white py-3">
                            <i class="fas fa-check-circle fa-2x mb-2" style="color: #43e97b;"></i>
                            <h5 class="fw-bold mb-1">{{ medications.filter(m => getMedicationStatus(m).status === 'active').length }}</h5>
                            <small style="text-shadow: 1px 1px 2px rgba(0,0,0,0.3);">Active Medications</small>
                          </div>
                        </div>
                      </div>
                      <div class="col-md-4 mb-3">
                        <div class="card border-0" style="background: linear-gradient(135deg, rgba(255,255,255,0.2), rgba(255,255,255,0.1)); backdrop-filter: blur(10px); border-radius: 20px;">
                          <div class="card-body text-center text-white py-3">
                            <i class="fas fa-exclamation-triangle fa-2x mb-2" style="color: #ffc107;"></i>
                            <h5 class="fw-bold mb-1">{{ medications.filter(m => getMedicationStatus(m).status === 'ending').length }}</h5>
                            <small style="text-shadow: 1px 1px 2px rgba(0,0,0,0.3);">Ending Soon</small>
                          </div>
                        </div>
                      </div>
                    </div>

                    <!-- Medications Cards -->
                    <div class="row">
                      <div v-for="(med, index) in medications" :key="med.id" class="col-xl-4 col-lg-6 col-md-6 mb-4 medication-card">
                        <div class="card h-100 border-0 position-relative card-hover-effect" 
                             :style="{
                               background: getMedicationGradient(index),
                               borderRadius: '25px',
                               transform: 'translateY(0)',
                               transition: 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
                               boxShadow: '0 10px 30px rgba(0,0,0,0.2), 0 0 20px rgba(255,255,255,0.1)',
                               overflow: 'hidden'
                             }">>
                          
                          <!-- Status Badge - Fixed positioning to avoid overlap -->
                          <div class="position-absolute top-0 end-0 m-2" style="z-index: 10;">
                            <span class="badge rounded-pill px-2 py-1 status-indicator" 
                                  :style="{backgroundColor: getMedicationStatus(med).color, 
                                          boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
                                          fontSize: '0.7rem',
                                          fontWeight: '600',
                                          textShadow: '1px 1px 2px rgba(0,0,0,0.3)',
                                          maxWidth: '80px',
                                          textAlign: 'center'}">
                              {{ getMedicationStatus(med).text }}
                            </span>
                          </div>

                          <!-- Medication Icon - Moved to avoid overlap -->
                          <div class="position-absolute top-0 start-0 m-2 float-animation" style="z-index: 5;">
                            <div style="background: rgba(255,255,255,0.2); padding: 10px; border-radius: 50%; backdrop-filter: blur(10px);">
                              <i :class="'fas ' + getMedicationIcon(med.purpose)" 
                                 style="color: white; font-size: 1rem; text-shadow: 2px 2px 4px rgba(0,0,0,0.3);"></i>
                            </div>
                          </div>

                          <div class="card-body text-white" style="padding: 2rem 1.5rem;">
                            <!-- Medication Name -->
                            <h5 class="card-title fw-bold mb-3" style="margin-top: 3rem; font-size: 1.3rem; text-shadow: 2px 2px 4px rgba(0,0,0,0.4);">
                              {{ med.name }}
                            </h5>
                            
                            <!-- Description -->
                            <p class="card-text" style="font-size: 0.95rem; line-height: 1.4; text-shadow: 1px 1px 2px rgba(0,0,0,0.3); margin-bottom: 1.5rem;">
                              {{ med.description || 'No description available' }}
                            </p>
                            
                            <!-- Enhanced Dosage Information -->
                            <div class="mb-3">
                              <div class="d-flex align-items-center mb-2">
                                <i class="fas fa-tablets me-2" style="color: rgba(255,255,255,0.8);"></i>
                                <small class="fw-semibold" style="text-shadow: 1px 1px 2px rgba(0,0,0,0.3);">
                                  <strong>Dosage:</strong> {{ getDosageInfo(med).dosage }}
                                </small>
                              </div>
                              <div class="d-flex align-items-center mb-2">
                                <i class="fas fa-clock me-2" style="color: rgba(255,255,255,0.8);"></i>
                                <small class="fw-semibold" style="text-shadow: 1px 1px 2px rgba(0,0,0,0.3);">
                                  <strong>Schedule:</strong> {{ formatMedicationSchedule(med) }}
                                </small>
                              </div>
                              <div class="d-flex align-items-center mb-2">
                                <i class="fas fa-exclamation-circle me-2" style="color: rgba(255,255,255,0.8);"></i>
                                <small class="fw-semibold" style="text-shadow: 1px 1px 2px rgba(0,0,0,0.3);">
                                  <strong>Priority:</strong> 
                                  <span :style="{color: getMedicationPriority(med).color}">
                                    {{ getMedicationPriority(med).text }}
                                  </span>
                                </small>
                              </div>
                            </div>
                            
                            <!-- Medication Details -->
                            <div class="row g-2 mb-3">
                              <div class="col-6">
                                <div style="background: rgba(255,255,255,0.1); padding: 8px 12px; border-radius: 12px; backdrop-filter: blur(5px);">
                                  <small class="d-block text-white-50" style="font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.5px;">Purpose</small>
                                  <strong style="font-size: 0.85rem; text-shadow: 1px 1px 2px rgba(0,0,0,0.3);">{{ med.purpose || 'General' }}</strong>
                                </div>
                              </div>
                              <div class="col-6">
                                <div style="background: rgba(255,255,255,0.1); padding: 8px 12px; border-radius: 12px; backdrop-filter: blur(5px);">
                                  <small class="d-block text-white-50" style="font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.5px;">Duration</small>
                                  <strong style="font-size: 0.85rem; text-shadow: 1px 1px 2px rgba(0,0,0,0.3);">{{ med.no_of_days }} days</strong>
                                </div>
                              </div>
                            </div>
                            
                            <!-- Prescribed By -->
                            <div v-if="med.caregiver" class="mt-auto">
                              <div style="background: rgba(255,255,255,0.1); padding: 10px 12px; border-radius: 12px; backdrop-filter: blur(5px);">
                                <small class="d-block text-white-50 mb-1" style="font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.5px;">
                                  <i class="fas fa-user-md me-1"></i>Prescribed by
                                </small>
                                <strong style="font-size: 0.9rem; text-shadow: 1px 1px 2px rgba(0,0,0,0.3);">{{ med.caregiver.username }}</strong>
                              </div>
                            </div>
                          </div>

                          <!-- Progress Bar for Duration -->
                          <div class="position-absolute bottom-0 start-0 w-100" style="height: 4px; background: rgba(255,255,255,0.2);">
                            <div style="height: 100%; background: rgba(255,255,255,0.6); width: 75%; transition: width 0.3s ease;"></div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  <!-- Empty State -->
                  <div v-else class="text-center py-5" style="padding: 4rem 2rem;">
                    <div style="background: rgba(255,255,255,0.1); padding: 3rem; border-radius: 25px; backdrop-filter: blur(10px); border: 2px dashed rgba(255,255,255,0.3);">
                      <i class="fas fa-pills fa-4x text-white mb-4" style="opacity: 0.6; text-shadow: 2px 2px 4px rgba(0,0,0,0.3);"></i>
                      <h4 class="text-white fw-bold mb-3" style="text-shadow: 2px 2px 4px rgba(0,0,0,0.3);">No Medications Found</h4>
                      <p class="text-white-50 mb-4" style="font-size: 1.1rem; text-shadow: 1px 1px 2px rgba(0,0,0,0.3);">
                        Your caregiver can add medications for you through their dashboard.
                      </p>
                      <div class="d-flex justify-content-center gap-3">
                        <div class="text-center">
                          <i class="fas fa-user-md fa-2x text-white mb-2" style="opacity: 0.7;"></i>
                          <p class="small text-white-50 mb-0">Contact your caregiver</p>
                        </div>
                        <div class="text-center">
                          <i class="fas fa-plus-circle fa-2x text-white mb-2" style="opacity: 0.7;"></i>
                          <p class="small text-white-50 mb-0">Add medications</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Enhanced Footer -->
                <div class="modal-footer border-0" style="background: linear-gradient(135deg, rgba(255,255,255,0.1), rgba(255,255,255,0.05)); padding: 1.5rem 2rem; border-radius: 0 0 25px 25px;">
                  <div class="d-flex justify-content-between align-items-center w-100">
                    <div class="text-white-50" style="font-size: 0.9rem; text-shadow: 1px 1px 2px rgba(0,0,0,0.3);">
                      <i class="fas fa-info-circle me-1"></i>
                      Always follow your caregiver's instructions
                    </div>
                    <button type="button" class="btn btn-lg"
                            style="background: linear-gradient(45deg, rgba(255,255,255,0.2), rgba(255,255,255,0.1)); 
                                   color: white; 
                                   border: 2px solid rgba(255,255,255,0.3); 
                                   border-radius: 15px; 
                                   padding: 12px 30px; 
                                   font-weight: 600; 
                                   text-transform: uppercase; 
                                   letter-spacing: 1px; 
                                   transition: all 0.3s ease;
                                   backdrop-filter: blur(10px);
                                   text-shadow: 1px 1px 2px rgba(0,0,0,0.3);"
                            onmouseover="this.style.background='linear-gradient(45deg, rgba(255,255,255,0.3), rgba(255,255,255,0.2))'; this.style.transform='translateY(-2px) scale(1.05)'"
                            onmouseout="this.style.background='linear-gradient(45deg, rgba(255,255,255,0.2), rgba(255,255,255,0.1))'; this.style.transform='translateY(0) scale(1)'"
                            @click="showMedicationsModal = false">
                      <i class="fas fa-check me-2"></i> Got it
                    </button>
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

          <!-- Calling Modal -->
          <div v-if="showCallingModal" class="modal fade show d-block" tabindex="-1" style="background: rgba(0, 0, 0, 0.8); z-index: 9999;">
            <div class="modal-dialog modal-xl modal-dialog-centered">
              <div class="modal-content border-0" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); border-radius: 20px; overflow: hidden;">
                
                <!-- Calling Header -->
                <div class="modal-header border-0 text-white text-center py-4">
                  <div class="w-100">
                    <h2 class="mb-0">
                      <i class="fas fa-video me-2"></i>
                      Video Calling Center
                    </h2>
                    <p class="mb-0 mt-2 opacity-75">Connect with your caregivers and family members</p>
                  </div>
                  <button type="button" class="btn-close btn-close-white" @click="showCallingModal = false"></button>
                </div>

                <!-- Calling Body -->
                <div class="modal-body p-4">
                  
                  <!-- Quick Actions -->
                  <div class="row mb-4">
                    <div class="col-md-6 mb-3">
                      <div class="card bg-danger text-white h-100 shadow-lg">
                        <div class="card-body text-center p-4">
                          <i class="fas fa-exclamation-triangle fa-3x mb-3"></i>
                          <h4>Emergency Call</h4>
                          <p class="mb-3">Immediately notify all your caregivers</p>
                          <button @click="triggerEmergency" class="btn btn-light btn-lg">
                            <i class="fas fa-phone me-2"></i>Start Emergency Call
                          </button>
                        </div>
                      </div>
                    </div>
                    
                    <div class="col-md-6 mb-3">
                      <div class="card bg-primary text-white h-100 shadow-lg">
                        <div class="card-body text-center p-4">
                          <i class="fas fa-calendar-plus fa-3x mb-3"></i>
                          <h4>Schedule Call</h4>
                          <p class="mb-3">Plan a video call with your care team</p>
                          <button @click="openCallScheduler" class="btn btn-light btn-lg">
                            <i class="fas fa-calendar me-2"></i>Schedule Call
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <!-- Connected Contacts -->
                  <div class="card bg-white shadow-lg">
                    <div class="card-header bg-success text-white">
                      <h5 class="mb-0">
                        <i class="fas fa-users me-2"></i>
                        Your Care Team ({{ connectedContacts.length }})
                      </h5>
                    </div>
                    <div class="card-body">
                      
                      <!-- Loading State -->
                      <div v-if="loadingContacts" class="text-center py-4">
                        <div class="spinner-border text-primary"></div>
                        <p class="mt-2 text-muted">Loading your care team...</p>
                      </div>
                      
                      <div v-else-if="contactsLoadError" class="alert alert-warning" role="alert">
                        <p class="mb-2">{{ contactsLoadError }}</p>
                        <button class="btn btn-outline-primary btn-sm" @click="loadConnectedContacts">Try again</button>
                      </div>

                      <!-- Contacts Grid -->
                      <div v-else-if="connectedContacts.length" class="row">
                        <div v-for="contact in connectedContacts" :key="contact.id" class="col-md-6 col-lg-4 mb-3">
                          <div class="card border-0 shadow-sm h-100" style="transition: all 0.3s ease; cursor: pointer;" 
                               @click="initiateCallWith(contact)"
                               @mouseenter="$event.target.style.transform = 'translateY(-5px)'"
                               @mouseleave="$event.target.style.transform = 'translateY(0)'">
                            <div class="card-body text-center p-3">
                              <div class="position-relative d-inline-block mb-3">
                                <img :src="contact.profile_pic || '/static/profile-placeholder.svg'" 
                                     width="60" height="60" 
                                     class="rounded-circle border border-2 border-primary shadow-sm">
                                
                              </div>
                              <h6 class="card-title mb-1 text-dark">{{ contact.name }}</h6>
                              <p class="card-text text-muted small mb-2">{{ contact.role }}</p>
                              <div class="mb-2">
                                <small class="text-info">
                                  <i class="fas fa-envelope me-1"></i>{{ contact.email }}
                                </small>
                              </div>
                              <div class="d-flex gap-2 justify-content-center">
                                <button @click.stop="callContact(contact, 'video')" 
                                        class="btn btn-primary btn-sm">
                                  <i class="fas fa-video me-1"></i>Video
                                </button>
                                <button @click.stop="callContact(contact, 'audio')" 
                                        class="btn btn-outline-primary btn-sm">
                                  <i class="fas fa-phone me-1"></i>Audio
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                      
                      <!-- Empty State -->
                      <div v-else class="text-center py-5">
                        <i class="fas fa-user-friends fa-3x text-muted mb-3"></i>
                        <h5 class="text-muted">No Connected Contacts</h5>
                        <p class="text-muted">Ask your caregiver to connect with you through the platform</p>
                      </div>
                      
                    </div>
                  </div>

                  <!-- Demo Call Section -->
                  <div class="card bg-info text-white mt-4">
                    <div class="card-body text-center">
                      <h5><i class="fas fa-play-circle me-2"></i>Try Demo Call</h5>
                      <p class="mb-3">Experience our calling features with a demonstration</p>
                      <button @click="openDemoCall" class="btn btn-light">
                        <i class="fas fa-play me-2"></i>Start Demo Call
                      </button>
                    </div>
                  </div>

                </div>

                <!-- Footer -->
                <div class="modal-footer border-0 bg-dark text-white">
                  <div class="w-100 text-center">
                    <small>
                      <i class="fas fa-shield-alt me-1"></i>
                      All calls are secure and encrypted
                    </small>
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
    
    <!-- Enhanced CSS Animations -->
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

      @keyframes backgroundShift {
        0% {
          background-position: 0% 50%;
        }
        50% {
          background-position: 100% 50%;
        }
        100% {
          background-position: 0% 50%;
        }
      }

      @keyframes float {
        0%, 100% {
          transform: translateY(0);
        }
        50% {
          transform: translateY(-10px);
        }
      }

      @keyframes shimmer {
        0% {
          background-position: -200% center;
        }
        100% {
          background-position: 200% center;
        }
      }

      @keyframes fadeInUp {
        from {
          opacity: 0;
          transform: translateY(30px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }

      .medication-card {
        animation: fadeInUp 0.6s ease-out;
      }

      .medication-card:nth-child(1) { animation-delay: 0.1s; }
      .medication-card:nth-child(2) { animation-delay: 0.2s; }
      .medication-card:nth-child(3) { animation-delay: 0.3s; }
      .medication-card:nth-child(4) { animation-delay: 0.4s; }
      .medication-card:nth-child(5) { animation-delay: 0.5s; }
      .medication-card:nth-child(6) { animation-delay: 0.6s; }

      .shimmer-effect {
        background: linear-gradient(
          90deg,
          transparent 0%,
          rgba(255, 255, 255, 0.4) 50%,
          transparent 100%
        );
        background-size: 200% 100%;
        animation: shimmer 2s infinite;
      }

      .float-animation {
        animation: float 3s ease-in-out infinite;
      }

      .gradient-background {
        background: linear-gradient(-45deg, #667eea, #764ba2, #f093fb, #4facfe);
        background-size: 400% 400%;
        animation: backgroundShift 8s ease infinite;
      }

      .card-hover-effect {
        transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
      }

      .card-hover-effect:hover {
        transform: translateY(-8px) scale(1.02);
        box-shadow: 0 20px 40px rgba(0,0,0,0.3), 0 0 30px rgba(255,255,255,0.2);
      }

      .status-indicator {
        position: relative;
        overflow: hidden;
      }

      .status-indicator::before {
        content: '';
        position: absolute;
        top: 0;
        left: -100%;
        width: 100%;
        height: 100%;
        background: linear-gradient(90deg, transparent, rgba(255,255,255,0.3), transparent);
        transition: left 0.5s;
      }

      .status-indicator:hover::before {
        left: 100%;
      }
    </style>
  `,
});