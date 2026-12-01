Vue.component("caregiver-settings-page", {
  data() {
    return {
      activeCategory: "Profile",
      user: { username: "", email: "", profile_pic: "" },
      passwordFields: { old_password: "", new_password: "", confirm_password: "" },
      showEditProfile: false,
      
      // Invitations - only for viewing/managing received invitations
      invitations: [],
      loadingInvitations: false,
      
      // Settings
      notificationSettings: {
        emergencyAlerts: true,
        medicationReminders: true,
        appointmentReminders: true,
        messageNotifications: true
      },
      
      message: "",
      loading: false
    };
  },
  mounted() {
    this.fetchUserProfile();
    this.loadInvitations();
  },
  methods: {
    setCategory(category) {
      this.activeCategory = category;
      if (category === 'Invitations') {
        this.loadInvitations();
      }
    },
    
    // Profile management
    async fetchUserProfile() {
      try {
        const response = await fetch("/api/v1/user/me", {
          headers: { Authorization: `Bearer ${sessionStorage.getItem("token")}` }
        });
        if (response.ok) {
          const data = await response.json();
          this.user.username = data.username;
          this.user.email = data.email;
          this.user.profile_pic = data.profile_pic;
        }
      } catch (error) {
        console.error("Error fetching profile:", error);
      }
    },
    
    async updateProfile() {
      if (this.passwordFields.new_password && this.passwordFields.new_password !== this.passwordFields.confirm_password) {
        this.message = "New passwords do not match";
        return;
      }
      
      const updatedData = {
        username: this.user.username,
        email: this.user.email,
      };

      // If passwords are provided, include them in the request
      if (this.passwordFields.old_password && this.passwordFields.new_password) {
        updatedData.old_password = this.passwordFields.old_password;
        updatedData.new_password = this.passwordFields.new_password;
      }

      this.loading = true;
      try {
        const response = await fetch("/api/v1/user/update", {
          method: "PUT",
          headers: {
            "Authorization": `Bearer ${sessionStorage.getItem("token")}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify(updatedData)
        });
        
        const data = await response.json();
        if (response.ok) {
          this.message = "Profile updated successfully!";
          this.showEditProfile = false;
          this.fetchUserProfile();
          this.passwordFields = { old_password: "", new_password: "", confirm_password: "" };
        } else {
          this.message = data.error || "Error updating profile";
        }
      } catch (error) {
        this.message = "Error updating profile";
        console.error("Error updating profile:", error);
      } finally {
        this.loading = false;
      }
    },
    
    // Invitation management (read-only for caregivers)
    async loadInvitations() {
      this.loadingInvitations = true;
      try {
        const response = await fetch("/api/v1/relationship/invitations", {
          headers: {
            "Authorization": `Bearer ${sessionStorage.getItem("token")}`
          }
        });
        if (response.ok) {
          this.invitations = await response.json();
        }
      } catch (error) {
        console.error("Error loading invitations:", error);
      } finally {
        this.loadingInvitations = false;
      }
    },
    
    async respondToInvitation(inviteId, action) {
      try {
        const response = await fetch(`/api/v1/relationship/respond/${inviteId}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${sessionStorage.getItem("token")}`
          },
          body: JSON.stringify({ action })
        });
        
        if (response.ok) {
          this.message = `Invitation ${action}ed successfully!`;
          this.loadInvitations();
        } else {
          const error = await response.json();
          this.message = error.error || `Failed to ${action} invitation`;
        }
      } catch (error) {
        this.message = `Error ${action}ing invitation`;
        console.error("Error:", error);
      }
    },
    
    // Navigation
    goBack() {
      this.$router.push('/caregiver/dashboard');
    }
  },
  template: `
    <div style="min-height: 100vh; width: 100%; background: linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%);">
      <!-- Header -->
      <div class="container-fluid bg-white shadow-sm py-3">
        <div class="container">
          <div class="d-flex justify-content-between align-items-center">
            <div class="d-flex align-items-center">
              <button @click="goBack" class="btn btn-outline-primary me-3">
                <i class="fa fa-arrow-left me-2"></i>Back to Dashboard
              </button>
              <h2 class="mb-0">Caregiver Settings</h2>
            </div>
          </div>
        </div>
      </div>

      <div class="container mt-4">
        <!-- Success/Error Messages -->
        <div v-if="message" class="alert" :class="message.includes('Error') || message.includes('Failed') ? 'alert-danger' : 'alert-success'" role="alert">
          {{ message }}
        </div>

        <div class="row">
          <!-- Sidebar -->
          <div class="col-md-3">
            <div class="card shadow-sm">
              <div class="card-body">
                <h5 class="card-title">Settings</h5>
                <div class="list-group list-group-flush">
                  <button @click="setCategory('Profile')" 
                          class="list-group-item list-group-item-action" 
                          :class="{ active: activeCategory === 'Profile' }">
                    <i class="fa fa-user me-2"></i>Profile
                  </button>
                  <button @click="setCategory('Invitations')" 
                          class="list-group-item list-group-item-action" 
                          :class="{ active: activeCategory === 'Invitations' }">
                    <i class="fa fa-envelope me-2"></i>Invitations
                    <span v-if="invitations.length > 0" class="badge bg-primary rounded-pill ms-2">
                      {{ invitations.length }}
                    </span>
                  </button>
                  <button @click="setCategory('Notifications')" 
                          class="list-group-item list-group-item-action" 
                          :class="{ active: activeCategory === 'Notifications' }">
                    <i class="fa fa-bell me-2"></i>Notifications
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- Main Content -->
          <div class="col-md-9">
            <!-- Profile Settings -->
            <div v-if="activeCategory === 'Profile'" class="card shadow-sm">
              <div class="card-header">
                <h5 class="mb-0"><i class="fa fa-user me-2"></i>Profile Settings</h5>
              </div>
              <div class="card-body">
                <div class="row">
                  <div class="col-md-8">
                    <form @submit.prevent="updateProfile">
                      <div class="mb-3">
                        <label class="form-label">Username</label>
                        <input type="text" v-model="user.username" class="form-control" required>
                      </div>
                      <div class="mb-3">
                        <label class="form-label">Email</label>
                        <input type="email" v-model="user.email" class="form-control" required>
                      </div>
                      
                      <hr>
                      <h6>Change Password (Optional)</h6>
                      
                      <div class="mb-3">
                        <label class="form-label">Current Password</label>
                        <input type="password" v-model="passwordFields.old_password" class="form-control">
                      </div>
                      <div class="mb-3">
                        <label class="form-label">New Password</label>
                        <input type="password" v-model="passwordFields.new_password" class="form-control">
                      </div>
                      <div class="mb-3">
                        <label class="form-label">Confirm New Password</label>
                        <input type="password" v-model="passwordFields.confirm_password" class="form-control">
                      </div>
                      
                      <button type="submit" class="btn btn-primary" :disabled="loading">
                        <span v-if="loading" class="spinner-border spinner-border-sm me-2"></span>
                        <i v-else class="fa fa-save me-2"></i>
                        {{ loading ? 'Updating...' : 'Update Profile' }}
                      </button>
                    </form>
                  </div>
                  <div class="col-md-4 text-center">
                    <img :src="user.profile_pic || '/static/profile-placeholder.png'" 
                         class="rounded-circle border border-3 border-primary shadow mb-3" 
                         width="150" height="150" alt="Profile">
                    <p class="text-muted">Profile Picture</p>
                  </div>
                </div>
              </div>
            </div>

            <!-- Invitations -->
            <div v-if="activeCategory === 'Invitations'" class="card shadow-sm">
              <div class="card-header">
                <h5 class="mb-0"><i class="fa fa-envelope me-2"></i>Care Invitations</h5>
              </div>
              <div class="card-body">
                <p class="text-muted mb-4">
                  Manage invitations you've received from seniors who want you to join their care team.
                </p>
                
                <div v-if="loadingInvitations" class="text-center py-4">
                  <div class="spinner-border text-primary" role="status">
                    <span class="visually-hidden">Loading...</span>
                  </div>
                  <p class="mt-2">Loading invitations...</p>
                </div>
                
                <div v-else-if="invitations.length === 0" class="text-center py-5">
                  <i class="fa fa-inbox fa-3x text-muted mb-3"></i>
                  <h5>No Pending Invitations</h5>
                  <p class="text-muted">You don't have any pending care invitations at the moment.</p>
                </div>
                
                <div v-else>
                  <div v-for="invitation in invitations" :key="invitation.id" class="card mb-3 border-start border-primary border-3">
                    <div class="card-body">
                      <div class="d-flex justify-content-between align-items-start">
                        <div>
                          <h6 class="mb-2">{{ invitation.from_user.username }}</h6>
                          <p class="text-muted mb-2">{{ invitation.from_user.email }}</p>
                          <span class="badge bg-primary">{{ invitation.relation_type }} Care Request</span>
                          <small class="text-muted d-block mt-2">
                            Received: {{ new Date(invitation.created_at).toLocaleDateString() }}
                          </small>
                        </div>
                        <div class="d-flex flex-column gap-2">
                          <button @click="respondToInvitation(invitation.id, 'accept')" 
                                  class="btn btn-success btn-sm">
                            <i class="fa fa-check me-1"></i>Accept
                          </button>
                          <button @click="respondToInvitation(invitation.id, 'reject')" 
                                  class="btn btn-outline-danger btn-sm">
                            <i class="fa fa-times me-1"></i>Decline
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Notification Settings -->
            <div v-if="activeCategory === 'Notifications'" class="card shadow-sm">
              <div class="card-header">
                <h5 class="mb-0"><i class="fa fa-bell me-2"></i>Notification Preferences</h5>
              </div>
              <div class="card-body">
                <p class="text-muted mb-4">Configure how you want to receive notifications.</p>
                
                <div class="form-check form-switch mb-3">
                  <input v-model="notificationSettings.emergencyAlerts" 
                         class="form-check-input" type="checkbox" id="emergencyAlerts">
                  <label class="form-check-label" for="emergencyAlerts">
                    <strong>Emergency Alerts</strong><br>
                    <small class="text-muted">Receive immediate notifications for emergency situations</small>
                  </label>
                </div>
                
                <div class="form-check form-switch mb-3">
                  <input v-model="notificationSettings.medicationReminders" 
                         class="form-check-input" type="checkbox" id="medicationReminders">
                  <label class="form-check-label" for="medicationReminders">
                    <strong>Medication Reminders</strong><br>
                    <small class="text-muted">Get notified about medication schedules and missed doses</small>
                  </label>
                </div>
                
                <div class="form-check form-switch mb-3">
                  <input v-model="notificationSettings.appointmentReminders" 
                         class="form-check-input" type="checkbox" id="appointmentReminders">
                  <label class="form-check-label" for="appointmentReminders">
                    <strong>Appointment Reminders</strong><br>
                    <small class="text-muted">Receive notifications about upcoming appointments</small>
                  </label>
                </div>
                
                <div class="form-check form-switch mb-4">
                  <input v-model="notificationSettings.messageNotifications" 
                         class="form-check-input" type="checkbox" id="messageNotifications">
                  <label class="form-check-label" for="messageNotifications">
                    <strong>Message Notifications</strong><br>
                    <small class="text-muted">Get notified when you receive new messages</small>
                  </label>
                </div>
                
                <button class="btn btn-primary">
                  <i class="fa fa-save me-2"></i>Save Preferences
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
      <delete-account-section></delete-account-section>
    </div>
  `
});
