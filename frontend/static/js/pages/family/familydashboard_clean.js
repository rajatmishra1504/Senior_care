Vue.component("family-dashboard", {
  data() {
    return {
      user: { username: "", email: "" }, // User profile details
      passwordFields: { old_password: "", new_password: "" }, // Separate password fields
      showEditProfile: false, // Control modal visibility

      seniors: [], // List of seniors assigned to the family member
      selectedSenior: null, // Currently selected senior for viewing a senior's profile

      emergencyCount: 0, // Count of emergency alerts
      messageCount: 0, // Count of message alerts
      
      showMessageAlerts: false, // Control Message Alerts panel visibility
      messageAlerts: [], // List of message alerts for seniors
      
      // New features for family members
      showEmergencyContacts: false, // Emergency contacts panel
      showQuickMessage: false, // Quick message modal
      quickMessageText: "", // Quick message content
      selectedSeniorForMessage: null, // Senior selected for quick message
    };
  },
  methods: {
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
    // Method to fetch seniors connected to the family member
    fetchConnectedSeniors() {
      fetch("/api/v1/user/family-dashboard", {
        headers: { Authorization: `Bearer ${sessionStorage.getItem("token")}` }
      })
        .then(response => response.json())
        .then(data => {
          this.seniors = data.connected_seniors || [];
        })
        .catch(error => console.error("Error fetching connected seniors:", error));
    },

    // Method to fetch alert counts
    fetchAlertCounts() {
      fetch("/api/v1/relationship/connected", {
        headers: { Authorization: `Bearer ${sessionStorage.getItem("token")}` }
      })
        .then(response => response.json())
        .then(data => {
          // Count emergency alerts and message alerts from connected seniors
          this.emergencyCount = data.filter(senior => senior.has_emergency_alerts).length;
          this.messageCount = data.filter(senior => senior.unread_message_count > 0).length;
          
          // Populate message alerts
          this.messageAlerts = data
            .filter(senior => senior.unread_message_count > 0)
            .map(senior => ({
              id: senior.id,
              seniorName: senior.username,
              message: `You have ${senior.unread_message_count} unread message(s) from ${senior.username}`,
              timestamp: "Just now" // In a real app, this would be the actual timestamp
            }));
        })
        .catch(error => console.error("Error fetching alert counts:", error));
    },

    // Method to update user profile
    updateProfile() {
      const updateData = {
        username: this.user.username,
        email: this.user.email
      };

      // Only include password fields if they are filled
      if (this.passwordFields.old_password && this.passwordFields.new_password) {
        updateData.old_password = this.passwordFields.old_password;
        updateData.new_password = this.passwordFields.new_password;
      }

      fetch("/api/v1/user/me", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${sessionStorage.getItem("token")}`
        },
        body: JSON.stringify(updateData)
      })
        .then(response => response.json())
        .then(data => {
          if (data.message) {
            alert(data.message);
            this.showEditProfile = false;
            this.passwordFields = { old_password: "", new_password: "" }; // Clear password fields
          }
        })
        .catch(error => console.error("Error updating profile:", error));
    },

    // Method to go to senior profile page
    goToSeniorProfile(seniorName) {
      // Find the senior by name to get their ID
      const senior = this.seniors.find(s => s.name === seniorName);
      if (senior) {
        window.location.href = `/senior/${senior.id}`;
      }
    },

    // Handle emergency alert actions
    handleEmergencyAlerts() {
      alert("Emergency alert management would be implemented here!");
    },

    // Toggle message alerts panel
    toggleMessageAlerts() {
      this.showMessageAlerts = !this.showMessageAlerts;
    },

    // Close specific alert
    closeAlert(alertId) {
      this.messageAlerts = this.messageAlerts.filter(alert => alert.id !== alertId);
      this.messageCount = this.messageAlerts.length;
    },

    // Method to go to chat messages page
    goToChatMessages() {
      window.location.href = "/family/messages";
    },

    // Method to show a senior's profile in detail
    showSeniorDetails(senior) {
      this.selectedSenior = senior;
      this.showSeniorModal = true;
    },

    // Quick message functionality
    showQuickMessageModal(senior) {
      this.selectedSeniorForMessage = senior;
      this.showQuickMessage = true;
    },

    sendQuickMessage() {
      if (this.quickMessageText.trim()) {
        // Here you would send the message via API
        console.log(`Sending message to ${this.selectedSeniorForMessage.name}: ${this.quickMessageText}`);
        alert(`Quick message sent to ${this.selectedSeniorForMessage.name}!`);
        this.quickMessageText = "";
        this.showQuickMessage = false;
        this.selectedSeniorForMessage = null;
      }
    },

    // Daily check-in status
    getCheckInStatus(senior) {
      // Mock data - in real app, this would come from backend
      const mockStatuses = {
        1: { checkedIn: true, time: "8:30 AM" },
        2: { checkedIn: false, time: null },
        3: { checkedIn: true, time: "9:15 AM" }
      };
      return mockStatuses[senior.id] || { checkedIn: false, time: null };
    },
  },
  mounted() {
    this.fetchUserProfile();
    this.fetchConnectedSeniors(); // Fetch seniors connected to the family member
    this.fetchAlertCounts(); // Fetch alert counts
  },
  template: `
    <div style="min-height: 100vh; width: 100%; background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%);">
      <!-- Welcome Message -->
      <div class="container mt-4">
        <div class="bg-light p-4 rounded shadow-sm border" style="min-height: 120px; background: linear-gradient(120deg,rgb(180, 237, 205) 0%,rgb(155, 211, 115) 100%);">
          <div class="d-flex">
            <!-- Profile Image on the Left (Enlarged) -->
            <div class="me-4">
              <img :src="user.profile_pic || '/static/profile-placeholder.png'" class="rounded-circle border border-3 border-white shadow" width="100" height="100" alt="Profile">
            </div>
            <!-- Welcome Message and Buttons Centered -->
            <div class="flex-grow-1 d-flex flex-column justify-content-center align-items-center text-center">
              <h3 class="font-weight-bold text-dark mb-3">Welcome Family Member, {{ user.username ? user.username : '...' }}!</h3>
              <div class="d-flex justify-content-center align-items-center">
                <button class="btn btn-sm" 
                        style="background: linear-gradient(45deg, #6c757d, #495057); color: white; border: none; box-shadow: 0 2px 4px rgba(0,0,0,0.2); padding: 10px 20px; min-width: 130px; transition: all 0.3s ease;"
                        onmouseover="this.style.transform='scale(1.1)'; this.style.boxShadow='0 4px 8px rgba(0,0,0,0.3)'"
                        onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 2px 4px rgba(0,0,0,0.2)'"
                        @click="showEditProfile = true">
                  <i class="fa fa-cog me-1"></i> Settings
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Alert Buttons -->
      <div class="container mt-4">
        <div class="d-flex justify-content-center gap-3 flex-wrap">
          <button class="btn position-relative" 
                  style="background: linear-gradient(45deg, #dc3545, #c82333); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); padding: 12px 24px; transition: all 0.3s ease;"
                  onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                  onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 3px 6px rgba(0,0,0,0.2)'"
                  @click="handleEmergencyAlerts">
            <i class="fa fa-exclamation-triangle me-2"></i> Emergency Alerts
            <span v-if="emergencyCount > 0"
                  class="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-warning">
              {{ emergencyCount }}
            </span>
          </button>
          
          <button class="btn position-relative" 
                  style="background: linear-gradient(45deg, #28a745, #20c997); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); padding: 12px 24px; transition: all 0.3s ease;"
                  onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                  onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 3px 6px rgba(0,0,0,0.2)'"
                  @click="goToChatMessages">
            <i class="fa fa-comments me-2"></i> Family Chat
            <span class="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-info">
              <i class="fas fa-bolt" style="font-size: 8px;"></i>
            </span>
          </button>
          
          <button class="btn position-relative" 
                  style="background: linear-gradient(45deg, #ffc107, #e0a800); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); padding: 12px 24px; transition: all 0.3s ease;"
                  onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                  onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 3px 6px rgba(0,0,0,0.2)'"
                  @click="toggleMessageAlerts">
            <i class="fa fa-envelope me-2"></i> Message Alerts
            <span v-if="messageCount > 0"
                  class="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger">
              {{ messageCount }}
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
                  <p class="mb-0 text-dark">{{ alert.message }}</p>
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
        <h5 class="mb-3">Seniors you are connected to:</h5>
        <div class="row justify-content-center">
          <div v-if="seniors.length === 0" class="col-12 text-center py-5">
            <img src="/static/nothing_here.jpeg" class="mb-3" width="200" height="150" alt="No connections">
            <p class="text-muted">You are not connected to any seniors yet.</p>
          </div>
          <div v-for="senior in seniors" :key="senior.id" class="col-6 col-md-3 mb-4" >
            <div class="card p-3 align-items-center text-center" style="background: linear-gradient(120deg,rgb(180, 237, 205) 0%,rgb(155, 211, 115) 100%); min-height: 140px;">
              <img :src="senior.profile_pic || '/static/profile-placeholder.png'" class="rounded-circle mb-2" width="70" height="70" :alt="senior.name">
              <router-link :to="'/senior/' + senior.id" class="fw-semibold text-decoration-none text-dark">{{ senior.name }}</router-link>
              <small class="text-muted mt-1" style="font-style: italic;">{{ senior.relation }}</small>
            </div>
          </div>
        </div>
      </div>

      <!-- Edit Profile Modal -->
      <div v-if="showEditProfile" class="modal fade show d-block" tabindex="-1" style="background: rgba(248, 248, 248, 1); backdrop-filter: blur(6px);">
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content" style="background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%); border-radius: 16px; border: none; box-shadow: 0 10px 30px rgba(0,0,0,0.2);">
            <div class="modal-header border-0">
              <h5 class="modal-title text-dark fw-bold">Edit Profile</h5>
            </div>

            <div class="modal-body">
              <form @submit.prevent="updateProfile">
                <div class="mb-3">
                  <label class="form-label fw-semibold text-dark">Username</label>
                  <input type="text" v-model="user.username" class="form-control" required>
                </div>

                <div class="mb-3">
                  <label class="form-label fw-semibold text-dark">Email</label>
                  <input type="email" v-model="user.email" class="form-control" required>
                </div>

                <h6 class="mt-4 fw-semibold text-dark">Change Password (Optional)</h6>

                <div class="mb-3">
                  <label class="form-label fw-semibold text-dark">Old Password</label>
                  <input type="password" v-model="passwordFields.old_password" class="form-control">
                </div>

                <div class="mb-3">
                  <label class="form-label fw-semibold text-dark">New Password</label>
                  <input type="password" v-model="passwordFields.new_password" class="form-control">
                </div>

                <div class="d-flex justify-content-end">
                  <button type="submit" class="btn me-2"
                          style="background: linear-gradient(45deg, #28a745, #20c997); color: white; border: none; border-radius: 12px; box-shadow: 0 2px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;"
                          onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                          onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 2px 6px rgba(0,0,0,0.2)'">
                    <i class="fa fa-save me-1"></i> Save
                  </button>
                  <button type="button" class="btn"
                          style="background: linear-gradient(45deg, #6c757d, #5a6268); color: white; border: none; border-radius: 12px; box-shadow: 0 2px 6px rgba(0,0,0,0.2); transition: all 0.3s ease;"
                          onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                          onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 2px 6px rgba(0,0,0,0.2)'"
                          @click="showEditProfile = false">
                    <i class="fa fa-times me-1"></i> Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>      
    </div>
  `,
});
