  Vue.component("caregiver-dashboard", {
    data() {
    return {
      user: { username: "", email: "" }, // User profile details
      passwordFields: { old_password: "", new_password: "" }, // Separate password fields
      showEditProfile: false, // Control modal visibility
      profilePictureFile: null, // For profile picture upload
      profilePicturePreview: null, // For profile picture preview
      emergencyNotification: null,
      seniors: [], // List of seniors assigned to the caregiver
      selectedSenior: null, // Currently selected senior for viewing a senior's profile

      emergencyCount: 0, // Count of emergency alerts
      messageCount: 0, // Count of message alerts
      
      showMessageAlerts: false, // Control Message Alerts panel visibility
      messageAlerts: [], // List of message alerts for seniors

      // Invitation system
      pendingInvitationsCount: 0, // Count of pending invitations
      showInvitationsModal: false, // Control invitations modal visibility
      invitations: [], // List of pending invitations
      loadingInvitations: false, // Loading state for invitations
    };
  },
  methods: {
    extractLink(message) {
      const urlRegex = /(https?:\/\/[^\s]+)/g;
      const match = message.match(urlRegex);
      return match ? match[0] : null;
    },
    // Method to fetch user profile details
    fetchUserProfile() {
      fetch("/api/v1/user/me", {
        headers: { Authorization: `Bearer ${sessionStorage.getItem("token")}` }
      })
        .then(response => response.json())
        .then(data => {
          this.user.username = data.username;
          this.user.email = data.email;
          this.user.profile_pic = data.profile_pic;
        })
        .catch(error => console.error("Error fetching profile:", error));
    },
    // Method to fetch seniors assigned to the caregiver
    fetchSeniors() {
      fetch("/api/v1/user/caregiver-dashboard", {
        headers: { Authorization: `Bearer ${sessionStorage.getItem("token")}` }
      })
        .then(response => response.json())
        .then(data => {
          this.seniors = data.assigned_seniors || [];
          this.pendingInvitationsCount = data.pending_invitations_count || 0;
          if (this.seniors.length > 0) {
            this.selectedSenior = this.seniors[0]; // Select the first senior by default
          } else {
            this.selectedSenior = null; // No seniors assigned
          }
        })
        .catch(error => console.error("Error fetching seniors:", error));
    },
    // Method to select a senior for viewing their profile
    selectSenior(senior) {
      this.selectedSenior = senior;
    },

    // Method to handle profile update
    updateProfile() {
      const formData = new FormData();
      formData.append("username", this.user.username);
      formData.append("email", this.user.email);

      // If passwords are provided, include them in the request
      if (this.passwordFields.old_password && this.passwordFields.new_password) {
        formData.append("old_password", this.passwordFields.old_password);
        formData.append("new_password", this.passwordFields.new_password);
      }

      // Include profile picture if selected
      if (this.profilePictureFile) {
        formData.append("profile_picture", this.profilePictureFile);
      }

      fetch("/api/v1/user/update", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${sessionStorage.getItem("token")}`
          // Don't set Content-Type, let the browser set it for FormData
        },
        body: formData
      })
        .then(response => response.json())
        .then(data => {
          if (data.error) {
            alert(`Error: ${data.error}`);
          } else {
            alert("Profile updated successfully!");
            // Update profile picture if returned from server
            if (data.profile_pic) {
              this.user.profile_pic = data.profile_pic;
            }
            this.showEditProfile = false;
            this.fetchUserProfile();
            this.passwordFields = { old_password: "", new_password: "" }; // Clear password fields
            this.profilePictureFile = null; // Clear file
            this.profilePicturePreview = null; // Clear preview
          }
        })
        .catch(error => console.error("Error updating profile:", error));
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
    viewSeniorProfile(senior) {
      this.selectedSenior = senior;
    },
    closeSeniorProfile() {
      this.selectedSenior = null;
    },


    // Method to fetch alert counts (emergency and message alerts)
    fetchAlertCounts() {
      // Fetch emergency alerts count
      fetch("/api/v1/user/messages/counts", {
        headers: { Authorization: `Bearer ${sessionStorage.getItem("token")}` }
      })
        .then(response => response.json())
        .then(data => {
          this.emergencyCount = data.emergency || 0;
          console.log("Emergency alerts count:", this.emergencyCount);
      })
      .catch(error => console.error("Error fetching emergency alert counts:", error));

      // Fetch missed reminder alerts count  
      fetch("/api/v1/message-alerts/alert-statistics", {
        headers: { Authorization: `Bearer ${sessionStorage.getItem("token")}` }
      })
        .then(response => response.json())
        .then(data => {
          this.messageCount = data.unread_alerts || 0;
          console.log("Message alerts count:", this.messageCount);
      })
      .catch(error => console.error("Error fetching message alert counts:", error));
    },

    openSettings() {
      this.$router.push("/caregiver/settings");
    },

    // Method to handle emergency alerts click
    handleEmergencyAlerts() {
      // For demo purposes, navigate to emergency management with a sample emergency ID
      const demoEmergencyId = 1;
      this.$router.push(`/caregiver/emergency-management/${demoEmergencyId}?senior_id=1`);
    },

    // Method to navigate to Message Alerts page
    toggleMessageAlerts() {
      this.$router.push('/caregiver/message-alerts');
    },

    // Method to close (clear) a specific message alert
    closeAlert(alertId) {
      // Mark message as read in backend
      fetch(`/api/v1/user/messages/${alertId}/read`, {
        method: 'PUT',
        headers: { 
          'Authorization': `Bearer ${sessionStorage.getItem("token")}`,
          'Content-Type': 'application/json'
        }
      })
      .then(response => response.json())
      .then(data => {
        if (data.success) {
          // Remove from local array and update count
          this.messageAlerts = this.messageAlerts.filter(alert => alert.id !== alertId);
          this.messageCount = this.messageAlerts.filter(alert => !alert.isRead).length;
          console.log("Message marked as read:", alertId);
        } else {
          console.error("Failed to mark message as read:", data.error);
        }
      })
      .catch(error => {
        console.error("Error marking message as read:", error);
        // Still remove from UI even if API call fails
        this.messageAlerts = this.messageAlerts.filter(alert => alert.id !== alertId);
        this.messageCount = this.messageAlerts.filter(alert => !alert.isRead).length;
      });
    },

    // Method to navigate to a senior's profile from an alert
    goToSeniorProfile(seniorName) {
      // Find the senior by name
      const senior = this.seniors.find(s => s.name === seniorName);
      if (senior) {
        // Navigate to the senior's profile page
        this.$router.push(`/senior/${senior.id}`);
      } else {
        console.error(`Senior ${seniorName} not found`);
      }
    },

    // Method to send a quick message to a senior
    async sendQuickMessage(senior) {
      const message = prompt(`Send a message to ${senior.name}:`);
      if (!message || !message.trim()) return;

      try {
        const response = await fetch("/api/v1/messages/chat/send", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${sessionStorage.getItem("token")}`,
          },
          body: JSON.stringify({
            receiver_id: senior.id,
            content: message.trim(),
          }),
        });

        if (response.ok) {
          alert(`Message sent to ${senior.name} successfully!`);
        } else {
          alert("Error sending message.");
        }
      } catch (error) {
        console.error("Error sending message:", error);
        alert("Error sending message.");
      }
    },

    // Method to navigate to chat messages page
    goToChatMessages() {
      this.$router.push('/caregiver/messages');
    },

    // Method to refresh message alerts (when using real backend)
    refreshMessageAlerts() {
      // Fetch latest missed reminder alerts from the new API
      fetch("/api/v1/message-alerts/missed-reminders", {
        headers: { Authorization: `Bearer ${sessionStorage.getItem("token")}` }
      })
      .then(response => response.json())
      .then(data => {
        // Transform backend alert data to match frontend alert structure
        this.messageAlerts = (data.alerts || []).map(alert => ({
          id: alert.id,
          type: 'missed_reminder',
          title: 'Missed Reminder Alert',
          message: alert.content,
          seniorName: alert.senior_name,
          senior: alert.senior_name, // Keep for backward compatibility
          timestamp: new Date(alert.timestamp),
          isRead: alert.is_read
        }));
        
        // Update count with only unread alerts
        this.messageCount = this.messageAlerts.filter(alert => !alert.isRead).length;
        console.log("Message alerts refreshed:", this.messageAlerts.length, "total alerts,", this.messageCount, "unread");
      })
      .catch(error => {
        console.error("Error refreshing message alerts:", error);
        // Fallback to old system messages API
        fetch("/api/v1/user/messages/system", {
          headers: { Authorization: `Bearer ${sessionStorage.getItem("token")}` }
        })
        .then(response => response.json())
        .then(data => {
          this.messageAlerts = (data.messages || []).map(msg => ({
            id: msg.id,
            type: 'system',
            title: 'System Alert',
            message: msg.content,
            senior: 'Senior',
            timestamp: new Date(msg.timestamp),
            isRead: msg.is_read
          }));
          this.messageCount = this.messageAlerts.filter(alert => !alert.isRead).length;
        })
        .catch(err => console.error("Fallback API also failed:", err));
      });
    },

    // Invitation management methods
    async openInvitationsModal() {
      this.showInvitationsModal = true;
      await this.fetchInvitations();
    },

    async fetchInvitations() {
      this.loadingInvitations = true;
      try {
        const response = await fetch("/api/v1/relationship/invitations", {
          headers: {
            "Authorization": `Bearer ${sessionStorage.getItem("token")}`
          }
        });
        if (response.ok) {
          this.invitations = await response.json();
          // Update the pending invitations count
          this.pendingInvitationsCount = this.invitations.length;
        } else {
          console.error("Error fetching invitations:", response.statusText);
        }
      } catch (error) {
        console.error("Error fetching invitations:", error);
      } finally {
        this.loadingInvitations = false;
      }
    },

    // Method to refresh invitation count without opening modal
    async refreshInvitationCount() {
      try {
        const response = await fetch("/api/v1/relationship/invitations", {
          headers: {
            "Authorization": `Bearer ${sessionStorage.getItem("token")}`
          }
        });
        if (response.ok) {
          const invitations = await response.json();
          this.pendingInvitationsCount = invitations.length;
        }
      } catch (error) {
        console.error("Error refreshing invitation count:", error);
      }
    },

    async respondToInvitation(invitationId, action) {
      try {
        const response = await fetch(`/api/v1/relationship/respond/${invitationId}`, {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${sessionStorage.getItem("token")}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ action: action })
        });

        if (response.ok) {
          // Remove the invitation from the list
          this.invitations = this.invitations.filter(inv => inv.id !== invitationId);
          this.pendingInvitationsCount = Math.max(0, this.pendingInvitationsCount - 1);
          
          // If accepted, refresh seniors list
          if (action === 'accept') {
            this.fetchSeniors();
          }
          
          // Show success message
          const actionText = action === 'accept' ? 'accepted' : 'declined';
          alert(`Invitation ${actionText} successfully!`);
        } else {
          const errorData = await response.json();
          alert(`Error: ${errorData.error || 'Failed to respond to invitation'}`);
        }
      } catch (error) {
        console.error("Error responding to invitation:", error);
        alert("An error occurred while responding to the invitation.");
      }
    },
    joinEmergencyCall() {
    window.open(this.emergencyNotification.jitsiUrl, "_blank");
    this.emergencyNotification = null;
  },
    closeInvitationsModal() {
      this.showInvitationsModal = false;
    },

  },
  mounted() {
    // Add custom CSS animations for the modal and pulse effect
    const style = document.createElement('style');
    style.textContent = `
      @keyframes modalSlideIn {
        from {
          opacity: 0;
          transform: translateY(-50px) scale(0.9);
        }
        to {
          opacity: 1;
          transform: translateY(0) scale(1);
        }
      }
      @keyframes pulse {
        0% {
          transform: scale(1);
          opacity: 1;
        }
        50% {
          transform: scale(1.2);
          opacity: 0.8;
        }
        100% {
          transform: scale(1);
          opacity: 1;
        }
      }
      .pulse-animation {
        animation: pulse 2s infinite;
      }
    `;
    document.head.appendChild(style);

    this.fetchUserProfile();
    this.fetchSeniors(); // Fetch seniors assigned to the caregiver
    this.fetchAlertCounts(); // Fetch alert counts
    this.refreshMessageAlerts(); // Fetch initial message alerts

    // Auto-refresh invitation count every 30 seconds
    setInterval(() => {
      this.refreshInvitationCount();
    }, 30000); // 30 seconds

    // Auto-refresh message alerts every 10 seconds
    setInterval(() => {
      this.refreshMessageAlerts();
    }, 10000); // 10 seconds = 10000 milliseconds
    if (window.socket) {
    window.socket.on("emergency_alert", (data) => {
this.emergencyNotification = {
    seniorName: data.senior_name,
    jitsiUrl: data.jitsi_url,
    mapsUrl: data.location ? data.location.maps_url : null
  };
  });
  }
  },
  template: `
    <div style="min-height: 100vh; width: 100%; background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%);">
      <!-- Welcome Message -->
      <div v-if="emergencyNotification" class="alert alert-danger">
  Emergency from {{ emergencyNotification.seniorName }}!
  <button @click="joinEmergencyCall">Join Emergency Call</button>
  <a v-if="emergencyNotification.mapsUrl" :href="emergencyNotification.mapsUrl" target="_blank" rel="noopener" class="btn btn-sm btn-light ml-2">See location on map</a>
  <button @click="emergencyNotification=null">Dismiss</button>
</div>
      <div class="container mt-4">
        <div class="bg-light p-4 rounded shadow-sm border" style="min-height: 120px; background: linear-gradient(120deg,rgb(237, 180, 240) 0%,rgb(115, 155, 211) 100%);">
          <div class="d-flex">
            <!-- Profile Image on the Left (Enlarged) -->
            <div class="me-4">
              <img :src="user.profile_pic || '/static/profile-placeholder.png'" class="rounded-circle border border-3 border-white shadow" width="100" height="100" alt="Profile">
            </div>
            <!-- Welcome Message and Buttons Centered -->
            <div class="flex-grow-1 d-flex flex-column justify-content-center align-items-center text-center">
              <h3 class="font-weight-bold text-dark mb-3">Welcome, {{ user.username ? user.username : '...' }}!</h3>
              <div class="d-flex justify-content-center align-items-center">
                <button class="btn btn-sm" 
                        style="background: linear-gradient(45deg, #6c757d, #495057); color: white; border: none; box-shadow: 0 2px 4px rgba(0,0,0,0.2); padding: 10px 20px; min-width: 130px; transition: all 0.3s ease;"
                        onmouseover="this.style.transform='scale(1.1)'; this.style.boxShadow='0 4px 8px rgba(0,0,0,0.3)'"
                        onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 2px 4px rgba(0,0,0,0.2)'"
                        @click="showEditProfile = true">
                  <i class="fa fa-edit me-1"></i> Edit Profile
                </button>
                <!-- Proper spacer between buttons -->
                <div class="mx-3"></div>
                <button class="btn btn-sm" 
                        style="background: linear-gradient(45deg, #17a2b8, #138496); color: white; border: none; box-shadow: 0 2px 4px rgba(0,0,0,0.2); padding: 10px 20px; min-width: 130px; transition: all 0.3s ease;"
                        onmouseover="this.style.transform='scale(1.1)'; this.style.boxShadow='0 4px 8px rgba(0,0,0,0.3)'"
                        onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 2px 4px rgba(0,0,0,0.2)'"
                        @click="openSettings">
                  <i class="fa fa-cog me-1"></i> Settings
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Health-risk overview of connected seniors -->
      <health-risk-panel></health-risk-panel>

      <!-- Alert Buttons -->
      
      <div class="container mt-4">
        <div class="d-flex justify-content-center gap-5 flex-wrap" style="padding: 0 20px;">
          <button class="btn position-relative mx-2" 
                  style="background: linear-gradient(45deg, red, red); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); padding: 12px 24px; transition: all 0.3s ease; margin: 8px;"
                  onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                  onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 3px 6px rgba(0,0,0,0.2)'"
                  @click="handleEmergencyAlerts">
            <i class="fa fa-exclamation-triangle me-2"></i> Emergency Alerts
            <span v-if="emergencyCount > 0"
                  class="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-warning">
              {{ emergencyCount }}
            </span>
          </button>
          
          <button class="btn position-relative mx-2" 
                  style="background: linear-gradient(45deg, #007bff, #0056b3); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); padding: 12px 24px; transition: all 0.3s ease; margin: 8px;"
                  onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                  onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 3px 6px rgba(0,0,0,0.2)'"
                  @click="goToChatMessages">
            <i class="fa fa-comments me-2"></i> Chat Messages
            <span class="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-success">
              <i class="fas fa-bolt" style="font-size: 8px;"></i>
            </span>
          </button>
          
          <button class="btn position-relative mx-2" 
                  style="background: linear-gradient(45deg, #e0a800, #e0a800); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); padding: 12px 24px; transition: all 0.3s ease; margin: 8px;"
                  onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                  onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 3px 6px rgba(0,0,0,0.2)'"
                  @click="toggleMessageAlerts">
            <i class="fa fa-envelope me-2"></i> Message Alerts
            <span v-if="messageCount > 0"
                  class="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger">
              {{ messageCount }}
            </span>
          </button>
          
          <button class="btn position-relative mx-2" 
                  style="background: linear-gradient(45deg, #28a745, #20c997); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); padding: 12px 24px; transition: all 0.3s ease; margin: 8px;"
                  onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                  onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 3px 6px rgba(0,0,0,0.2)'"
                  @click="openInvitationsModal">
            <i class="fa fa-user-plus me-2"></i> Invitations
            <span v-if="pendingInvitationsCount > 0"
                  class="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger pulse-animation"
                  style="font-size: 0.75rem; min-width: 20px; animation: pulse 2s infinite;">
              {{ pendingInvitationsCount }}
            </span>
          </button>
        </div>
      </div>

      <!-- Message Alerts Panel -->
      <div v-if="showMessageAlerts" class="container mt-4">
        <div class="card shadow-sm border border-warning" style="background: linear-gradient(135deg, #fff3cd, #ffeaa7);">
          <div class="card-header d-flex justify-content-between align-items-center" 
               style="background: linear-gradient(45deg, #ffc107, #e0a800); color: white; border: none;">
            <h5 class="mb-0">
              <i class="fa fa-envelope me-2"></i> Message Alerts
            </h5>
            <button class="btn btn-sm btn-outline-light" @click="toggleMessageAlerts" 
                    style="border: 2px solid white; transition: all 0.3s ease;"
                    onmouseover="this.style.background='rgba(255,255,255,0.2)'"
                    onmouseout="this.style.background='transparent'">
              <i class="fa fa-times"></i>
            </button>
          </div>
          <div class="card-body" style="max-height: 400px; overflow-y: auto;">
            <div v-if="messageAlerts.length === 0" class="text-center text-muted py-4">
              <i class="fa fa-check-circle fa-2x mb-2" style="color: #28a745;"></i>
              <p class="mb-0">No pending message alerts!</p>
            </div>
            <div v-else>
              <div v-for="alert in messageAlerts" :key="alert.id" 
                   class="alert alert-light border-start border-warning border-3 mb-3 d-flex justify-content-between align-items-center"
                   style="background: rgba(255,255,255,0.8); transition: all 0.3s ease;"
                   onmouseover="this.style.background='rgba(255,255,255,1)'; this.style.transform='scale(1.02)'"
                   onmouseout="this.style.background='rgba(255,255,255,0.8)'; this.style.transform='scale(1)'">
                <div class="flex-grow-1">
                  <div class="d-flex align-items-center mb-2">
                    <strong class="text-warning">
                      <i class="fa fa-user-circle me-2"></i>{{ alert.seniorName }}
                    </strong>
                    <small class="text-muted ms-2">{{ alert.timestamp }}</small>
                  </div>
                  // <p class="mb-0 text-dark">{{ alert.message }}</p>
                  <p class="mb-0 text-dark">
                    {{ alert.message.replace(extractLink(alert.message), '') }}
                  </p>
                  <p>
                    <a v-if="extractLink(alert.message)" :href="extractLink(alert.message)" target="_blank">
                      Join Emergency Call
                    </a>
                  </p>
                  
                </div>
                <div class="d-flex flex-column gap-2 ms-3">
                  <button class="btn btn-sm btn-outline-info" 
                          @click="goToSeniorProfile(alert.seniorName)"
                          style="min-width: 100px; transition: all 0.3s ease;"
                          onmouseover="this.style.background='#17a2b8'; this.style.color='white'"
                          onmouseout="this.style.background='transparent'; this.style.color='#17a2b8'">
                    <i class="fa fa-user me-1"></i> View Profile
                  </button>
                  <button class="btn btn-sm btn-outline-danger" 
                          @click="closeAlert(alert.id)"
                          style="min-width: 100px; transition: all 0.3s ease;"
                          onmouseover="this.style.background='#dc3545'; this.style.color='white'"
                          onmouseout="this.style.background='transparent'; this.style.color='#dc3545'">
                    <i class="fa fa-times me-1"></i> Clear
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Seniors Grid -->
      <div class="container mt-4" >
        <h5 class="mb-3">Seniors you are managing:</h5>
        <div class="row justify-content-center">
          <div v-for="senior in seniors" :key="senior.id" class="col-6 col-md-3 mb-4" >
            <div class="card p-3 align-items-center" style="background: linear-gradient(120deg,rgb(237, 180, 240) 0%,rgb(115, 155, 211) 100%);">
              <img :src="senior.profile_pic || '/static/profile-placeholder.png'" class="rounded-circle mb-2" width="80" height="80" :alt="senior.username">
              <router-link :to="'/senior/' + senior.id" class="fw-semibold text-decoration-none text-dark mb-2">{{ senior.username }}</router-link>
            </div>
          </div>
        </div>
      </div>


      <!-- Edit Profile Modal (Themed like Senior Dashboard) -->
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
              
              <form @submit.prevent="updateProfile">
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
                      <label class="form-label fw-semibold text-white" style="text-shadow: 1px 1px 2px rgba(0,0,0,0.5);">Username</label>
                      <input type="text" v-model="user.username" class="form-control" required
                             style="background: rgba(255,255,255,0.9); border: 2px solid rgba(255,255,255,0.3); border-radius: 12px; padding: 12px;">
                    </div>
                  </div>
                  <div class="col-md-6">
                    <div class="mb-3">
                      <label class="form-label fw-semibold text-white" style="text-shadow: 1px 1px 2px rgba(0,0,0,0.5);">Email</label>
                      <input type="email" v-model="user.email" class="form-control" required
                             style="background: rgba(255,255,255,0.9); border: 2px solid rgba(255,255,255,0.3); border-radius: 12px; padding: 12px;">
                    </div>
                  </div>
                </div>

                <hr style="border-color: rgba(255,255,255,0.3); margin: 2rem 0;">
                
                <h6 class="mt-4 mb-3 fw-semibold text-white text-center" style="text-shadow: 1px 1px 2px rgba(0,0,0,0.5); font-size: 1.2rem;">Change Password (Optional)</h6>
                
                <div class="row">
                  <div class="col-md-6">
                    <div class="mb-3">
                      <label class="form-label fw-semibold text-white" style="text-shadow: 1px 1px 2px rgba(0,0,0,0.5);">Old Password</label>
                      <input type="password" v-model="passwordFields.old_password" class="form-control"
                             style="background: rgba(255,255,255,0.9); border: 2px solid rgba(255,255,255,0.3); border-radius: 12px; padding: 12px;">
                    </div>
                  </div>
                  <div class="col-md-6">
                    <div class="mb-3">
                      <label class="form-label fw-semibold text-white" style="text-shadow: 1px 1px 2px rgba(0,0,0,0.5);">New Password</label>
                      <input type="password" v-model="passwordFields.new_password" class="form-control"
                             style="background: rgba(255,255,255,0.9); border: 2px solid rgba(255,255,255,0.3); border-radius: 12px; padding: 12px;">
                    </div>
                  </div>
                </div>

                <div class="d-flex justify-content-end gap-3" style="padding: 1.5rem 2rem; background: rgba(255,255,255,0.1); margin: -2rem -2rem 0; border-radius: 0 0 15px 15px; flex-shrink: 0;">
                  <button type="submit" class="btn btn-success"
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
                    <i class="fa fa-save me-2"></i> Save Profile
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

      <!-- Invitations Modal -->
      <div v-if="showInvitationsModal" class="modal fade show d-block" tabindex="-1" 
           style="background: linear-gradient(135deg, rgba(0,0,0,0.7), rgba(0,0,0,0.4)); backdrop-filter: blur(8px);">
        <div class="modal-dialog modal-lg modal-dialog-centered" 
             style="animation: modalSlideIn 0.3s ease-out;">
          <div class="modal-content" 
               style="border: none; border-radius: 20px; box-shadow: 0 20px 60px rgba(0,0,0,0.3); overflow: hidden;">
            <!-- Modal Header with Gradient -->
            <div class="modal-header" 
                 style="background: linear-gradient(135deg, #28a745 0%, #20c997 100%); color: white; border: none; padding: 2rem;">
              <div class="d-flex align-items-center">
                <div class="me-3" 
                     style="background: rgba(255,255,255,0.2); padding: 12px; border-radius: 50%; backdrop-filter: blur(10px);">
                  <i class="fas fa-user-plus fa-lg"></i>
                </div>
                <div>
                  <h4 class="modal-title mb-0" style="font-weight: 600; font-size: 1.5rem;">
                    Care Invitations
                  </h4>
                  <small style="opacity: 0.9;">Seniors requesting your care services</small>
                </div>
              </div>
              <button type="button" class="btn-close btn-close-white" 
                      @click="closeInvitationsModal"
                      style="background: rgba(255,255,255,0.2); border-radius: 50%; padding: 10px;"></button>
            </div>
            
            <!-- Modal Body -->
            <div class="modal-body" style="padding: 2rem; background: #f8f9fa; max-height: 400px; overflow-y: auto;">
              <!-- Loading State -->
              <div v-if="loadingInvitations" class="text-center py-5">
                <div class="mb-4">
                  <div class="spinner-grow text-success" role="status" style="width: 3rem; height: 3rem;">
                    <span class="visually-hidden">Loading...</span>
                  </div>
                </div>
                <h5 class="text-success mb-2">Loading invitations...</h5>
                <p class="text-muted">Please wait while we fetch your pending invitations</p>
              </div>
              
              <!-- Invitations List -->
              <div v-else-if="invitations.length > 0">
                <div class="mb-4 text-center">
                  <div class="badge bg-light text-dark px-3 py-2" 
                       style="font-size: 0.9rem; border-radius: 20px; border: 2px solid #e9ecef;">
                    <i class="fas fa-envelope me-2"></i>
                    {{ invitations.length }} pending invitation{{ invitations.length > 1 ? 's' : '' }}
                  </div>
                </div>
                
                <div class="row g-3">
                  <div v-for="invitation in invitations" :key="invitation.id" class="col-12">
                    <div class="card" 
                         style="border-radius: 16px; border: 2px solid #e9ecef; transition: all 0.3s ease; overflow: hidden;">
                      <div class="card-body p-4">
                        <div class="d-flex align-items-center justify-content-between">
                          <div class="d-flex align-items-center">
                            <!-- Profile Picture -->
                            <div class="me-3">
                              <div class="bg-success text-white rounded-circle d-flex align-items-center justify-content-center"
                                   style="width: 60px; height: 60px; font-size: 1.5rem;">
                                <i class="fas fa-user"></i>
                              </div>
                            </div>
                            
                            <!-- Invitation Details -->
                            <div>
                              <h6 class="mb-1 fw-bold" style="color: #2c3e50;">{{ invitation.from_user.username }}</h6>
                              <p class="text-muted mb-2 small">
                                <i class="fas fa-envelope me-1"></i>
                                {{ invitation.from_user.email }}
                              </p>
                              <div class="d-flex align-items-center">
                                <span class="badge bg-success px-3 py-2" 
                                      style="border-radius: 20px; font-size: 0.75rem; text-transform: capitalize;">
                                  <i class="fas fa-heart-pulse me-1"></i>
                                  {{ invitation.relation_type }} Care Request
                                </span>
                                <small class="text-muted ms-3">
                                  <i class="fas fa-clock me-1"></i>
                                  {{ new Date(invitation.created_at).toLocaleDateString() }}
                                </small>
                              </div>
                            </div>
                          </div>
                          
                          <!-- Action Buttons -->
                          <div class="d-flex flex-column gap-2">
                            <button class="btn btn-success btn-sm px-4" 
                                    @click="respondToInvitation(invitation.id, 'accept')"
                                    style="border-radius: 10px; font-weight: 500; min-width: 100px;">
                              <i class="fas fa-check me-1"></i>
                              Accept
                            </button>
                            <button class="btn btn-outline-danger btn-sm px-4" 
                                    @click="respondToInvitation(invitation.id, 'reject')"
                                    style="border-radius: 10px; font-weight: 500; min-width: 100px;">
                              <i class="fas fa-times me-1"></i>
                              Decline
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              
              <!-- No Invitations -->
              <div v-else class="text-center py-5">
                <div class="mb-4">
                  <div class="bg-light rounded-circle d-inline-flex align-items-center justify-content-center"
                       style="width: 100px; height: 100px;">
                    <i class="fas fa-inbox fa-2x text-muted"></i>
                  </div>
                </div>
                <h5 class="mb-3" style="color: #6c757d;">No Pending Invitations</h5>
                <p class="text-muted mb-4" style="max-width: 400px; margin: 0 auto; line-height: 1.6;">
                  You don't have any pending care invitations at the moment. 
                  Seniors will be able to find and invite you to join their care team.
                </p>
                <div class="alert alert-info" role="alert" style="border-radius: 12px; border: none;">
                  <i class="fas fa-lightbulb me-2"></i>
                  <strong>Tip:</strong> Keep your profile updated to attract more care opportunities!
                </div>
              </div>
            </div>
            
            <!-- Modal Footer -->
            <div class="modal-footer" 
                 style="background: white; border: none; padding: 1.5rem 2rem; border-top: 1px solid #e9ecef;">
              <button type="button" class="btn btn-light px-4 py-2" 
                      @click="closeInvitationsModal"
                      style="border-radius: 10px; font-weight: 500; border: 2px solid #e9ecef;">
                <i class="fas fa-times me-2"></i>
                Close
              </button>
            </div>
          </div>
        </div>
      </div>      
    </div>
  `,
  });
