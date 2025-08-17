Vue.component("family-dashboard", {
  data() {
    return {
      user: { username: "", email: "", profile_pic: "" }, // User profile details
      passwordFields: { old_password: "", new_password: "" }, // Separate password fields
      showEditProfile: false, // Control modal visibility
      profilePictureFile: null, // For profile picture upload
      profilePicturePreview: null, // For profile picture preview
      emergencyNotification: null,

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
      showChatInterface: false, // Chat interface visibility
      showChatInterface: false, // Control chat interface visibility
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
          console.log("Family Dashboard - User profile data received:", data);
          this.user.username = data.username;
          this.user.email = data.email;
          this.user.profile_pic = data.profile_pic;
          console.log("Family Dashboard - Profile pic set to:", this.user.profile_pic);
        })
        .catch(error => console.error("Error fetching profile:", error));
    },
    // Method to fetch seniors connected to the family member
    async fetchConnectedSeniors() {
      try {
        const response = await fetch("/api/v1/relationship/connected", {
          headers: { 
            "Authorization": `Bearer ${sessionStorage.getItem("token")}` 
          }
        });

        if (response.ok) {
          const relationships = await response.json();
          console.log("Connected relationships:", relationships);
          
          // Filter to get only seniors
          const connectedSeniors = relationships.filter(rel => rel.related_user.role === 'senior');
          
          // Transform the data to match the expected format
          this.seniors = connectedSeniors.map(rel => ({
            id: rel.related_user.id,
            name: rel.related_user.username,
            relation: this.getDisplayRelationship(rel),
            email: rel.related_user.email,
            profile_pic: rel.related_user.profile_pic || "/static/profile-placeholder.png",
            health: "Unknown", // We don't have health data yet
            daily_summary: {
              medications: "N/A",
              meals: "N/A", 
              water: "N/A",
              steps: "N/A",
              appointments: "N/A"
            }
          }));

          // Select first senior by default
          if (this.seniors.length > 0) {
            this.selectedSenior = this.seniors[0];
          } else {
            this.selectedSenior = null;
          }

          // Save seniors data to localStorage for other components
          localStorage.setItem('seniors', JSON.stringify(this.seniors));
          console.log('Family - Connected seniors loaded:', this.seniors);

        } else {
          console.error("Failed to load connected seniors:", response.status);
          this.seniors = [];
          this.selectedSenior = null;
        }
      } catch (error) {
        console.error("Error fetching connected seniors:", error);
        this.seniors = [];
        this.selectedSenior = null;
      }
    },

    // Method to get the display relationship (same as in family settings)
    getDisplayRelationship(relationship) {
      const isFromCurrentUser = relationship.is_from_current_user;
      const originalRelation = relationship.specific_relation || 'family member';
      
      // If the relationship was created by the current user, show the original relation
      if (isFromCurrentUser) {
        return originalRelation;
      }
      
      // If the relationship was created by the other user, show the inverse
      const relationshipMap = {
        'father': 'child',
        'mother': 'child',
        'son': 'father',
        'daughter': 'mother',
        'grandfather': 'grandchild',
        'grandmother': 'grandchild',
        'grandson': 'grandparent',
        'granddaughter': 'grandparent',
        'brother': 'sibling',
        'sister': 'sibling',
        'uncle': 'nephew/niece',
        'aunt': 'nephew/niece', 
        'nephew': 'uncle/aunt',
        'niece': 'uncle/aunt',
        'cousin': 'cousin',
        'husband': 'wife',
        'wife': 'husband',
        'parent': 'child',
        'child': 'parent',
        'grandparent': 'grandchild',
        'grandchild': 'grandparent',
        'sibling': 'sibling',
        'other': 'family member'
      };
      
      return relationshipMap[originalRelation] || 'family member';
    },
    // Method to select a senior for viewing their profile
    selectSenior(senior) {
      this.selectedSenior = senior;
    },

    // Method to handle profile update
    updateProfile() {
      console.log("Family Dashboard - Starting profile update");
      console.log("Family Dashboard - Profile picture file:", this.profilePictureFile);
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
          console.log("Family Dashboard - Profile update response:", data);
          if (data.error) {
            alert(`Error: ${data.error}`);
          } else {
            alert("Profile updated successfully!");
            // Update profile picture if returned from server
            if (data.profile_pic) {
              console.log("Family Dashboard - Updating profile pic to:", data.profile_pic);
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
    joinEmergencyCall() {
    window.open(this.emergencyNotification.jitsiUrl, "_blank");
    this.emergencyNotification = null;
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
      // Initialize with default values
      this.emergencyCount = 0;
      this.messageCount = 0;
      this.messageAlerts = [];
      
      // TODO: Replace with real API endpoints when available
      // fetch("/api/v1/user/messages/system", {
      //   headers: { Authorization: `Bearer ${sessionStorage.getItem("token")}` }
      // })
      //   .then(response => response.json())
      //   .then(data => {
      //     this.emergencyCount = data.emergency || 0;
      //     this.messageCount = data.message || 0;
      //     this.messageAlerts = data.messageAlerts || [];
      // })
      // .catch(error => console.error("Error fetching alerts:", error));
    },

    openSettings() {
      this.$router.push("/family/settings");
    },

    // Method to navigate to chat messages page
    goToChatMessages() {
      this.$router.push('/family/messages');
    },

    // Method to handle emergency alerts click
    handleEmergencyAlerts() {
      // For demo purposes, navigate to emergency management with a sample emergency ID
      const demoEmergencyId = 1;
      this.$router.push(`/family/emergency-management/${demoEmergencyId}?senior_id=1`);
    },

    // Method to toggle Message Alerts panel visibility
    toggleMessageAlerts() {
      this.showMessageAlerts = !this.showMessageAlerts;
    },

    // Method to close (clear) a specific message alert
    closeAlert(alertId) {
      this.messageAlerts = this.messageAlerts.filter(alert => alert.id !== alertId);
      this.messageCount = this.messageAlerts.length; // Update count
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

    // Method to refresh message alerts (when using real backend)
    refreshMessageAlerts() {
      // This will fetch latest alerts from the backend
      // For now, it's commented out since we're using demo data
      
      // Uncomment when backend is ready:
      // fetch("/api/family/alerts", {
      //   headers: { Authorization: `Bearer ${sessionStorage.getItem("token")}` }
      // })
      // .then(response => response.json())
      // .then(data => {
      //   this.messageAlerts = data.alerts || [];
      //   this.messageCount = this.messageAlerts.length;
      //   this.emergencyCount = data.emergency || 0;
      //   console.log("Alerts refreshed:", this.messageAlerts.length, "message alerts");
      // })
      // .catch(error => console.error("Error refreshing alerts:", error));
      
      // For demo purposes, just log that refresh happened
      console.log("Auto-refreshing alerts... (using demo data)");
    },

    // NEW FAMILY FEATURES

    // Emergency contact functionality
    callSenior(senior) {
      if (senior.phone) {
        window.open(`tel:${senior.phone}`, '_self');
      } else {
        alert(`No phone number available for ${senior.name}`);
      }
    },

    callEmergencyServices() {
      if (confirm("Call Emergency Services (911)?")) {
        window.open('tel:911', '_self');
      }
    },

    toggleEmergencyContacts() {
      this.showEmergencyContacts = !this.showEmergencyContacts;
    },

    // Quick messaging functionality
    openQuickMessage(senior) {
      this.selectedSeniorForMessage = senior;
      this.quickMessageText = "";
      this.showQuickMessage = true;
    },
joinEmergencyCall() {
    window.open(this.emergencyNotification.jitsiUrl, "_blank");
    this.emergencyNotification = null;
  },
    sendQuickMessage() {
      if (!this.quickMessageText.trim()) {
        alert("Please enter a message");
        return;
      }

      // In real implementation, send to backend
      alert(`Message sent to ${this.selectedSeniorForMessage.name}: "${this.quickMessageText}"`);
      
      this.showQuickMessage = false;
      this.quickMessageText = "";
      this.selectedSeniorForMessage = null;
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
        if (window.socket) {
    window.socket.on("emergency_alert", (data) => {
this.emergencyNotification = {
    seniorName: data.senior_name,
    jitsiUrl: data.jitsi_url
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
  <button @click="emergencyNotification=null">Dismiss</button>
</div>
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
                  <i class="fa fa-edit me-1"></i> Edit Profile
                </button>
                <!-- Proper spacer between buttons -->
                <div class="mx-3"></div>
                <button class="btn btn-sm" 
                        style="background: linear-gradient(45deg, #28a745, #20c997); color: white; border: none; box-shadow: 0 2px 4px rgba(0,0,0,0.2); padding: 10px 20px; min-width: 130px; transition: all 0.3s ease;"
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

      <!-- Alert Buttons -->
      <div class="container mt-4">
        <div class="d-flex justify-content-center gap-5 flex-wrap" style="padding: 0 30px;">
          <button class="btn position-relative mx-3" 
                  style="background: linear-gradient(45deg, #dc3545, #c82333); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); padding: 12px 24px; transition: all 0.3s ease; margin: 12px;"
                  onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                  onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 3px 6px rgba(0,0,0,0.2)'"
                  @click="handleEmergencyAlerts">
            <i class="fa fa-exclamation-triangle me-2"></i> Emergency Alerts
            <span v-if="emergencyCount > 0"
                  class="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-warning">
              {{ emergencyCount }}
            </span>
          </button>
          
          <button class="btn position-relative mx-3" 
                  style="background: linear-gradient(45deg, #007bff, #0056b3); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); padding: 12px 24px; transition: all 0.3s ease; margin: 12px;"
                  onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 12px rgba(0,0,0,0.3)'"
                  onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 3px 6px rgba(0,0,0,0.2)'"
                  @click="goToChatMessages">
            <i class="fa fa-comments me-2"></i> Chat Messages
            <span class="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-info">
              <i class="fas fa-bolt" style="font-size: 8px;"></i>
            </span>
          </button>
          
          <button class="btn position-relative mx-3" 
                  style="background: linear-gradient(45deg, #ffc107, #e0a800); color: white; border: none; box-shadow: 0 3px 6px rgba(0,0,0,0.2); padding: 12px 24px; transition: all 0.3s ease; margin: 12px;"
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

      <!-- Chat Interface Panel -->
      <div v-if="showChatInterface" class="container mt-4">
        <div class="card shadow-sm border" style="background: linear-gradient(135deg, #f8f9fa, #e9ecef); max-height: 600px;">
          <div class="card-header d-flex justify-content-between align-items-center" 
               style="background: linear-gradient(45deg, #28a745, #20c997); color: white; border: none;">
            <h5 class="mb-0">
              <i class="fa fa-comments me-2"></i> Family Chat
            </h5>
            <button class="btn btn-sm btn-outline-light" @click="toggleChatInterface" 
                    style="border: 2px solid white; transition: all 0.3s ease;"
                    onmouseover="this.style.background='rgba(255,255,255,0.2)'"
                    onmouseout="this.style.background='transparent'">
              <i class="fa fa-times"></i>
            </button>
          </div>
          <div class="card-body p-0 d-flex" style="height: 500px;">
            <!-- Left Sidebar - Conversations or Connected Users -->
            <div class="border-end" style="width: 300px; background: #f8f9fa;">
              <!-- Toggle Buttons -->
              <div class="p-3 border-bottom bg-light">
                <div class="btn-group w-100" role="group">
                  <button class="btn btn-sm" 
                          :class="!showingConnectedUsers ? 'btn-primary' : 'btn-outline-primary'"
                          @click="showingConnectedUsers = false; selectedConversation = null">
                    <i class="fa fa-comments me-1"></i> Chats
                  </button>
                  <button class="btn btn-sm" 
                          :class="showingConnectedUsers ? 'btn-success' : 'btn-outline-success'"
                          @click="toggleConnectedUsers">
                    <i class="fa fa-users me-1"></i> Start New Chat
                  </button>
                </div>
              </div>

              <!-- Conversations List -->
              <div v-if="!showingConnectedUsers" class="conversation-list" style="height: 420px; overflow-y: auto;">
                <div v-if="conversations.length === 0" class="text-center text-muted py-4">
                  <i class="fa fa-comments fa-2x mb-2"></i>
                  <p class="mb-0 small">No conversations yet</p>
                </div>
                <div v-for="conversation in conversations" :key="conversation.conversation_id"
                     class="conversation-item p-3 border-bottom cursor-pointer"
                     :class="{ 'bg-primary text-white': selectedConversation && selectedConversation.conversation_id === conversation.conversation_id, 'bg-white': !selectedConversation || selectedConversation.conversation_id !== conversation.conversation_id }"
                     @click="selectConversation(conversation)">
                  <div class="d-flex align-items-center">
                    <img :src="conversation.other_user.profile_pic || '/static/profile-placeholder.png'" 
                         class="rounded-circle me-3" width="40" height="40" alt="Profile">
                    <div class="flex-grow-1">
                      <div class="d-flex justify-content-between align-items-center">
                        <h6 class="mb-0">{{ conversation.other_user.username }}</h6>
                        <small v-if="conversation.last_message" class="text-muted">
                          {{ formatTime(conversation.last_message.timestamp) }}
                        </small>
                      </div>
                      <small class="text-muted">{{ getRoleDisplayName(conversation.other_user.role) }}</small>
                      <p v-if="conversation.last_message" class="mb-0 small text-truncate">
                        {{ conversation.last_message.content }}
                      </p>
                      <span v-if="conversation.unread_count > 0" 
                            class="badge bg-danger rounded-pill small">
                        {{ conversation.unread_count }}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Connected Users List -->
              <div v-if="showingConnectedUsers" class="connected-users-list" style="height: 420px; overflow-y: auto;">
                <div v-if="connectedUsers.length === 0" class="text-center text-muted py-4">
                  <i class="fa fa-users fa-2x mb-2"></i>
                  <p class="mb-0 small">No connected users</p>
                </div>
                <div v-for="user in connectedUsers" :key="user.id"
                     class="user-item p-3 border-bottom cursor-pointer bg-white hover-bg-light"
                     @click="startConversationWithUser(user)">
                  <div class="d-flex align-items-center">
                    <img :src="user.profile_pic || '/static/profile-placeholder.png'" 
                         class="rounded-circle me-3" width="40" height="40" alt="Profile">
                    <div class="flex-grow-1">
                      <h6 class="mb-0">{{ user.username }}</h6>
                      <small class="role-badge" :class="getRoleClass(user.role)">
                        {{ getRoleDisplayName(user.role) }}
                      </small>
                    </div>
                    <i class="fa fa-plus-circle text-success"></i>
                  </div>
                </div>
              </div>
            </div>

            <!-- Right Side - Chat Messages -->
            <div class="flex-grow-1 d-flex flex-column">
              <!-- Chat Header -->
              <div v-if="selectedConversation" class="chat-header p-3 border-bottom bg-light">
                <div class="d-flex align-items-center">
                  <img :src="selectedConversation.other_user.profile_pic || '/static/profile-placeholder.png'" 
                       class="rounded-circle me-3" width="40" height="40" alt="Profile">
                  <div>
                    <h6 class="mb-0">{{ selectedConversation.other_user.username }}</h6>
                    <small class="text-muted">{{ getRoleDisplayName(selectedConversation.other_user.role) }}</small>
                  </div>
                </div>
              </div>

              <!-- Messages Container -->
              <div class="messages-container flex-grow-1 p-3" 
                   ref="messagesContainer"
                   style="overflow-y: auto; max-height: 350px; background: #f8f9fa;">
                <div v-if="!selectedConversation" class="text-center text-muted py-5">
                  <i class="fa fa-comments fa-3x mb-3"></i>
                  <p class="mb-0">Select a conversation or start a new chat</p>
                </div>
                <div v-else-if="messages.length === 0" class="text-center text-muted py-5">
                  <i class="fa fa-comment fa-3x mb-3"></i>
                  <p class="mb-0">No messages yet. Start the conversation!</p>
                </div>
                <div v-for="message in messages" :key="message.id" class="message-bubble mb-3">
                  <div class="d-flex" :class="message.sender_id === currentUser.id ? 'justify-content-end' : 'justify-content-start'">
                    <div class="message-content" 
                         :class="message.sender_id === currentUser.id ? 'bg-primary text-white' : 'bg-white border'"
                         style="max-width: 70%; padding: 10px 15px; border-radius: 18px; word-wrap: break-word;">
                      <p class="mb-1">{{ message.content }}</p>
                      <small class="message-time" 
                             :class="message.sender_id === currentUser.id ? 'text-light' : 'text-muted'">
                        {{ formatTime(message.timestamp) }}
                      </small>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Message Input -->
              <div v-if="selectedConversation" class="message-input p-3 border-top bg-white">
                <div class="input-group">
                  <input type="text" 
                         v-model="newMessage" 
                         @keyup.enter="sendMessage"
                         class="form-control" 
                         placeholder="Type your message...">
                  <button class="btn btn-primary" @click="sendMessage" :disabled="!newMessage.trim()">
                    <i class="fa fa-paper-plane"></i>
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
      </div>>      
    </div>
  `,
});  